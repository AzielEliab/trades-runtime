import { describe, expect, it } from "vitest";
import { verifyDecisionLattice } from "../src/domain/decision-lattice.js";
import {
  CHANNEL_BASELINE_PRIORS,
  PRIOR_LEAD_WEIGHT,
  SAMPLE_AD_PERFORMANCE_LOGS,
  SAMPLE_GROWTH_HISTORY,
  SAMPLE_GROWTH_LINES,
  analyzeTopSold,
  buildGrowthBoard,
  calibrateChannels,
  calibrationSourceForLeads,
  capacityPace,
  classifyCampaignHealth,
  evaluateExecuteGate,
  monitorCampaigns,
  parseAdPerformanceLogs,
  shrinkageWeight,
  simulateShadowCampaign,
  suggestSeasonalPromos
} from "../src/domain/growth-engine.js";

const LSA_HISTORY = SAMPLE_GROWTH_HISTORY;

describe("growth engine", () => {
  it("ranks top-sold items and suggests season-aware promos tied to those items", () => {
    const top = analyzeTopSold(SAMPLE_GROWTH_LINES);
    expect(top[0]?.count).toBeGreaterThanOrEqual(top[1]?.count ?? 0);
    expect(top.some((row) => row.sku === "TUNE-AC")).toBe(true);
    const spring = suggestSeasonalPromos(top, "spring");
    expect(spring.some((promo) => /tune-up|capacitor|contactor/i.test(promo.title))).toBe(true);
    const winter = suggestSeasonalPromos(top, "winter");
    expect(winter.some((promo) => /freeze|insulation|panel|backup/i.test(promo.title))).toBe(true);
    expect(spring[0]?.tiedSkus.length).toBeGreaterThan(0);
  });

  it("projects a realistic $450 Google LSA shadow from baseline CPL priors", () => {
    const shadow = simulateShadowCampaign({
      channel: "google_lsa",
      budgetUsd: 450,
      targetZips: ["60614", "60622"],
      season: "winter",
      offer: "Freeze prevention",
      history: LSA_HISTORY
    });
    expect(shadow.mode).toBe("shadow");
    expect(shadow.speculative).toBe(true);
    expect(shadow.executed).toBe(false);
    expect(shadow.cplUsd).toBe(CHANNEL_BASELINE_PRIORS.google_lsa.cplUsd);
    expect(shadow.projectedLeads).toBeGreaterThanOrEqual(5);
    expect(shadow.projectedLeads).toBeLessThanOrEqual(15);
    expect(shadow.projectedLeads).toBe(9);
    expect(shadow.bookedJobs).toBeCloseTo(3.78, 2);
    expect(shadow.costPerBookedJob).not.toBeNull();
    expect(shadow.costPerBookedJob!).toBeGreaterThan(50);
    expect(shadow.costPerBookedJob!).toBeGreaterThanOrEqual(1);
    expect(shadow.costPerBookedJob!).not.toBeLessThan(1);
    expect(shadow.roi).not.toBeNull();
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.5, openBays: 3, bookedOut: false }).pace).toBe("ramp_up");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.75, openBays: 1, bookedOut: false }).pace).toBe("hold");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.75, openBays: 2, bookedOut: false }).pace).toBe("hold");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.86, openBays: 0, bookedOut: false }).pace).toBe("throttle_down");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.95, openBays: 0, bookedOut: true }).pace).toBe("throttle_down");
  });

  it("refuses execute without local approval and spend cap, and never executes as a public worker", () => {
    expect(evaluateExecuteGate({ localOnly: false, publicWorker: true, budgetUsd: 100, approvalValidated: true, maxDailySpendUsd: 500 }).executed).toBe(false);
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100 }).writeBack).toBe("refused");
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100, approvalValidated: false }).executed).toBe(false);
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100, approvalValidated: true, maxDailySpendUsd: 50 }).executed).toBe(false);
    const approved = evaluateExecuteGate({
      localOnly: true,
      publicWorker: false,
      budgetUsd: 100,
      approvalValidated: true,
      maxDailySpendUsd: 200
    });
    expect(approved.executed).toBe(true);
    expect(approved.writeBack).toBe("local-pack-approved");
    const board = buildGrowthBoard();
    expect(board.execute.executed).toBe(false);
    expect(board.shadow.executed).toBe(false);
    expect(board.lattice.entries.length).toBeGreaterThanOrEqual(3);
    expect(board.adMonitor.length).toBeGreaterThan(0);
    expect(board.channelCalibration).toHaveLength(6);
  });

  it("guards non-finite budget and negative targets", () => {
    const shadow = simulateShadowCampaign({
      channel: "meta_local",
      budgetUsd: Number.NaN,
      targetZips: ["60614"],
      season: "summer",
      offer: "IAQ",
      history: { closeRate: Number.POSITIVE_INFINITY, avgTicket: -20, truckUtilization: 0.5, openBays: 1, bookedOut: false }
    });
    expect(shadow.budgetUsd).toBe(0);
    expect(shadow.projectedLeads).toBe(0);
    expect(shadow.bookedJobs).toBe(0);
    expect(shadow.costPerBookedJob).toBeNull();
    expect(Number.isFinite(shadow.projectedRevenue)).toBe(true);

    const infinite = simulateShadowCampaign({
      channel: "google_lsa",
      budgetUsd: Number.POSITIVE_INFINITY,
      targetZips: ["60614"],
      season: "winter",
      offer: "Freeze",
      history: LSA_HISTORY
    });
    expect(infinite.budgetUsd).toBe(0);
    expect(Number.isFinite(infinite.projectedLeads)).toBe(true);

    const negative = simulateShadowCampaign({
      channel: "google_lsa",
      budgetUsd: -450,
      targetZips: ["60614"],
      season: "winter",
      offer: "Freeze",
      history: LSA_HISTORY
    });
    expect(negative.budgetUsd).toBe(0);
    expect(negative.projectedLeads).toBe(0);
  });

  it("self-calibrates prior-only, blended, and shop-observed CPL with shrinkage and drift", () => {
    expect(calibrationSourceForLeads(0)).toBe("prior_only");
    expect(calibrationSourceForLeads(1)).toBe("blended");
    expect(calibrationSourceForLeads(35)).toBe("blended");
    expect(calibrationSourceForLeads(36)).toBe("shop_observed");
    expect(shrinkageWeight(0)).toBe(0);
    expect(shrinkageWeight(12)).toBeCloseTo(0.5, 6);

    const priorOnly = calibrateChannels([], LSA_HISTORY).find((row) => row.channel === "google_lsa")!;
    expect(priorOnly.calibrationSource).toBe("prior_only");
    expect(priorOnly.calibratedCplUsd).toBe(50);
    expect(priorOnly.calibratedCloseRate).toBe(0.42);
    expect(priorOnly.observedCplUsd).toBeNull();
    expect(priorOnly.cplDriftPct).toBe(0);

    const blendedLogs = parseAdPerformanceLogs([
      {
        campaignId: "blend-1",
        name: "Blend LSA",
        channel: "google_lsa",
        spendUsd: 400,
        impressions: 1000,
        leads: 12,
        bookedJobs: 6,
        revenueUsd: 2310,
        periodStartIso: "2026-12-01T00:00:00.000Z",
        periodEndIso: "2026-12-10T00:00:00.000Z",
        active: true
      }
    ]);
    const blended = calibrateChannels(blendedLogs, LSA_HISTORY).find((row) => row.channel === "google_lsa")!;
    const weight = 12 / (12 + PRIOR_LEAD_WEIGHT);
    expect(blended.calibrationSource).toBe("blended");
    expect(blended.observedCplUsd).toBeCloseTo(400 / 12, 4);
    expect(blended.shrinkageWeight).toBeCloseTo(weight, 4);
    expect(blended.calibratedCplUsd).toBeCloseTo((1 - weight) * 50 + weight * (400 / 12), 3);
    expect(blended.calibratedCloseRate).toBeCloseTo((1 - weight) * 0.42 + weight * 0.5, 3);
    expect(blended.cplDriftPct).toBeCloseTo(((blended.calibratedCplUsd - 50) / 50) * 100, 2);

    const observedLogs = parseAdPerformanceLogs([
      {
        campaignId: "obs-1",
        name: "Observed LSA",
        channel: "google_lsa",
        spendUsd: 2160,
        impressions: 20000,
        leads: 36,
        bookedJobs: 18,
        revenueUsd: 6930,
        periodStartIso: "2026-11-01T00:00:00.000Z",
        periodEndIso: "2026-12-15T00:00:00.000Z",
        active: true
      }
    ]);
    const observed = calibrateChannels(observedLogs, LSA_HISTORY).find((row) => row.channel === "google_lsa")!;
    const observedWeight = 36 / (36 + PRIOR_LEAD_WEIGHT);
    expect(observed.calibrationSource).toBe("shop_observed");
    expect(observed.observedCplUsd).toBe(60);
    expect(observed.calibratedCplUsd).toBeCloseTo((1 - observedWeight) * 50 + observedWeight * 60, 3);
    expect(observed.cplDriftPct).toBeGreaterThan(0);

    const calibratedShadow = simulateShadowCampaign({
      channel: "google_lsa",
      budgetUsd: 450,
      targetZips: ["60614"],
      season: "winter",
      offer: "Freeze",
      history: LSA_HISTORY,
      calibration: observed
    });
    expect(calibratedShadow.cplUsd).toBe(observed.calibratedCplUsd);
    expect(calibratedShadow.projectedLeads).toBeCloseTo(450 / observed.calibratedCplUsd, 2);
    expect(calibratedShadow.calibrationSource).toBe("shop_observed");
  });

  it("classifies campaign monitor health and keeps actions advisory", () => {
    expect(classifyCampaignHealth({ leads: 1, spendUsd: 40, actualCplUsd: 40, actualRoas: 2, calibratedCplUsd: 50 })).toEqual({
      status: "insufficient_data",
      recommendedAction: "keep"
    });
    expect(classifyCampaignHealth({ leads: 10, spendUsd: 300, actualCplUsd: 30, actualRoas: 3, calibratedCplUsd: 50 })).toEqual({
      status: "outperforming",
      recommendedAction: "scale_up"
    });
    expect(classifyCampaignHealth({ leads: 10, spendUsd: 500, actualCplUsd: 50, actualRoas: 2, calibratedCplUsd: 50 })).toEqual({
      status: "on_target",
      recommendedAction: "keep"
    });
    expect(classifyCampaignHealth({ leads: 10, spendUsd: 800, actualCplUsd: 80, actualRoas: 0.5, calibratedCplUsd: 50 })).toEqual({
      status: "underperforming",
      recommendedAction: "pause_review"
    });

    const calibration = calibrateChannels(SAMPLE_AD_PERFORMANCE_LOGS, LSA_HISTORY);
    const monitor = monitorCampaigns(SAMPLE_AD_PERFORMANCE_LOGS, calibration);
    const byId = Object.fromEntries(monitor.map((row) => [row.campaignId, row]));
    expect(byId["demo-lsa-winter"]?.status).toBe("on_target");
    expect(byId["demo-meta-spring"]?.status).toBe("outperforming");
    expect(byId["demo-nextdoor-test"]?.status).toBe("insufficient_data");
    expect(byId["demo-mail-fall"]?.status).toBe("underperforming");
    expect(byId["demo-sms-winback"]?.status).toBe("outperforming");
    expect(byId["demo-quotes"]?.status).toBe("on_target");
    expect(monitor.every((row) => row.advisoryOnly && row.autoExecute === false)).toBe(true);
  });

  it("records SHA-256 calibration nodes and verifies the lattice", () => {
    const board = buildGrowthBoard({ adPerformanceLogs: SAMPLE_AD_PERFORMANCE_LOGS });
    const calibrationNodes = board.lattice.entries.filter((entry) => entry.domain === "ad_calibration");
    expect(calibrationNodes.length).toBeGreaterThan(0);
    expect(calibrationNodes[0]?.originalOptions.map((option) => option.id)).toEqual([
      "baseline_prior",
      "shop_observed_raw",
      "blended_calibrated"
    ]);
    expect(calibrationNodes[0]?.chosenOptionId).toBe("blended_calibrated");
    expect(calibrationNodes[0]?.rationale.join(" ")).toMatch(/Shrinkage weight/);
    expect(verifyDecisionLattice(board.lattice.entries, board.lattice.genesis).valid).toBe(true);

    const priorBoard = buildGrowthBoard({ dataLabel: "local-shop", adPerformanceLogs: [] });
    expect(priorBoard.channelCalibration.every((row) => row.calibrationSource === "prior_only")).toBe(true);
    expect(priorBoard.lattice.entries.some((entry) => entry.domain === "ad_calibration")).toBe(false);
    expect(verifyDecisionLattice(priorBoard.lattice.entries, priorBoard.lattice.genesis).valid).toBe(true);
    expect(priorBoard.shadow.projectedLeads).toBeGreaterThanOrEqual(5);
    expect(priorBoard.shadow.projectedLeads).toBeLessThanOrEqual(15);
    expect(priorBoard.shadow.costPerBookedJob!).toBeGreaterThan(50);
  });

  it("guards NaN, negative, and zero spend and lead counts", () => {
    const logs = parseAdPerformanceLogs([
      {
        campaignId: "bad-nan",
        name: "NaN spend",
        channel: "google_lsa",
        spendUsd: Number.NaN,
        impressions: Number.POSITIVE_INFINITY,
        leads: Number.NaN,
        bookedJobs: -4,
        revenueUsd: Number.NaN,
        periodStartIso: "2026-12-01T00:00:00.000Z",
        periodEndIso: "2026-12-02T00:00:00.000Z",
        active: true
      },
      {
        campaignId: "bad-neg",
        name: "Negative",
        channel: "meta_local",
        spendUsd: -90,
        impressions: -10,
        leads: -3,
        bookedJobs: 2,
        revenueUsd: -20,
        periodStartIso: "2026-12-01T00:00:00.000Z",
        periodEndIso: "2026-12-02T00:00:00.000Z",
        active: true
      },
      {
        campaignId: "zero-leads",
        name: "Zero leads",
        channel: "nextdoor",
        spendUsd: 80,
        impressions: 400,
        leads: 0,
        bookedJobs: 0,
        revenueUsd: 0,
        periodStartIso: "2026-12-01T00:00:00.000Z",
        periodEndIso: "2026-12-02T00:00:00.000Z",
        active: true
      }
    ]);
    expect(logs.every((row) => row.spendUsd >= 0 && row.leads >= 0 && row.bookedJobs >= 0)).toBe(true);
    expect(logs.find((row) => row.campaignId === "bad-nan")?.spendUsd).toBe(0);
    expect(logs.find((row) => row.campaignId === "bad-neg")?.leads).toBe(0);

    const calibration = calibrateChannels(logs, LSA_HISTORY);
    for (const row of calibration) {
      expect(Number.isFinite(row.calibratedCplUsd)).toBe(true);
      expect(Number.isFinite(row.calibratedCloseRate)).toBe(true);
      expect(Number.isFinite(row.cplDriftPct)).toBe(true);
    }
    const lsa = calibration.find((row) => row.channel === "google_lsa")!;
    expect(lsa.observedLeads).toBe(0);
    expect(lsa.observedCplUsd).toBeNull();
    expect(lsa.calibrationSource).toBe("prior_only");

    const monitor = monitorCampaigns(logs, calibration);
    expect(monitor.every((row) => row.actualCplUsd == null || Number.isFinite(row.actualCplUsd))).toBe(true);
    expect(monitor.find((row) => row.campaignId === "zero-leads")?.actualCplUsd).toBeNull();
    expect(monitor.find((row) => row.campaignId === "zero-leads")?.status).toBe("insufficient_data");
  });
});
