import { describe, expect, it } from "vitest";
import {
  SAMPLE_GROWTH_LINES,
  analyzeTopSold,
  buildGrowthBoard,
  capacityPace,
  evaluateExecuteGate,
  simulateShadowCampaign,
  suggestSeasonalPromos
} from "../src/domain/growth-engine.js";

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

  it("computes deterministic shadow ROI and capacity pacing", () => {
    const shadow = simulateShadowCampaign({
      channel: "google_lsa",
      budgetUsd: 450,
      targetZips: ["60614", "60622"],
      season: "winter",
      offer: "Freeze prevention",
      history: { closeRate: 0.42, avgTicket: 385, truckUtilization: 0.58, openBays: 2, bookedOut: false }
    });
    expect(shadow.mode).toBe("shadow");
    expect(shadow.speculative).toBe(true);
    expect(shadow.executed).toBe(false);
    expect(shadow.projectedLeads).toBeGreaterThan(0);
    expect(shadow.bookedJobs).toBeGreaterThan(0);
    expect(shadow.roi).not.toBeNull();
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.5, openBays: 3, bookedOut: false }).pace).toBe("ramp_up");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.75, openBays: 1, bookedOut: false }).pace).toBe("hold");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.95, openBays: 0, bookedOut: true }).pace).toBe("throttle_down");
  });

  it("refuses execute without local approval and spend cap, and never executes as a public worker", () => {
    expect(evaluateExecuteGate({ localOnly: false, publicWorker: true, budgetUsd: 100, approvalFlag: true, maxDailySpendUsd: 500 }).executed).toBe(false);
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100 }).writeBack).toBe("refused");
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100, approvalFlag: true }).executed).toBe(false);
    expect(evaluateExecuteGate({ localOnly: true, publicWorker: false, budgetUsd: 100, approvalFlag: true, maxDailySpendUsd: 50 }).executed).toBe(false);
    const approved = evaluateExecuteGate({
      localOnly: true,
      publicWorker: false,
      budgetUsd: 100,
      approvalToken: "local-ok-token",
      maxDailySpendUsd: 200
    });
    expect(approved.executed).toBe(true);
    expect(approved.writeBack).toBe("local-pack-approved");
    const board = buildGrowthBoard();
    expect(board.execute.executed).toBe(false);
    expect(board.shadow.executed).toBe(false);
    expect(board.lattice.entries.length).toBeGreaterThanOrEqual(3);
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
    expect(Number.isFinite(shadow.projectedRevenue)).toBe(true);
  });
});
