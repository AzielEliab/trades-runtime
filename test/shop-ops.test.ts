import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatCountdown, buildEtaClock } from "../src/domain/eta-clock.js";
import { buildDispatchBoard, haversineMiles, haversineRoutingProvider } from "../src/domain/gps-dispatch.js";
import { OPS_SAMPLE, SAMPLE_DEMO_BANNER } from "../src/domain/ops-sample.js";
import { buildRevenueBoard } from "../src/domain/revenue-goals.js";
import { analyzeInventory, type InventoryLine } from "../src/domain/shop-inventory.js";
import { buildEtaClockBoard } from "../src/modules/eta-clock.js";
import { buildGpsDispatchBoard } from "../src/modules/gps-dispatch.js";
import { buildRevenueGoalsBoard } from "../src/modules/revenue-goals.js";
import { buildShopInventoryBoard } from "../src/modules/shop-inventory.js";
import { fieldTetherCards, distributorCards } from "../src/spine/platforms/tether-roster.js";

const NOW = "2026-12-19T15:00:00.000Z";

describe("truck and in-house inventory", () => {
  const lines: InventoryLine[] = [
    { locationType: "warehouse", locationId: "WH-1", bin: "A-12", truckName: null, sku: "CAP-455", partName: "Capacitor 45/5", trade: "hvac", preferredDistributor: "johnstone", onHand: 14, reserved: 2, minPar: 6, unitCost: 18.4, lastCountedAt: "2026-12-18T18:00:00.000Z" },
    { locationType: "truck", locationId: "truck-2", bin: null, truckName: "Plumbing Van 2", sku: "CAP-455", partName: "Capacitor 45/5", trade: "hvac", preferredDistributor: "johnstone", onHand: 0, reserved: 0, minPar: 2, unitCost: 18.4, lastCountedAt: "2026-12-19T11:10:00.000Z" },
    { locationType: "truck", locationId: "truck-4", bin: null, truckName: "Sewer Van 4", sku: "CABLE-100", partName: "100 ft cable", trade: "sewer", preferredDistributor: "hajoca", onHand: null, reserved: 0, minPar: 1, unitCost: 84, lastCountedAt: null }
  ];

  it("keeps uncounted unknown, flags below par, and recommends a warehouse transfer", () => {
    const report = analyzeInventory(lines, [{ jobId: "job-1", truckId: "truck-2", sku: "CAP-455", quantity: 1 }]);
    expect(report.alerts.find((alert) => alert.sku === "CABLE-100")?.kind).toBe("uncounted");
    expect(report.alerts.find((alert) => alert.sku === "CABLE-100")?.available).toBeNull();
    expect(report.alerts.some((alert) => alert.sku === "CAP-455" && alert.kind === "below-par")).toBe(true);
    expect(report.transfers).toEqual([
      expect.objectContaining({ sku: "CAP-455", fromLocationId: "WH-1", toLocationId: "truck-2", quantity: 2 })
    ]);
    expect(report.readiness[0]).toMatchObject({ status: "warehouse-stop", onTruck: 0, inWarehouse: 12 });
  });

  it("reads a local shop-inventory file and orders nothing", () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-inv-"));
    mkdirSync(join(cwd, "data/runtime/local"), { recursive: true });
    writeFileSync(join(cwd, "data/runtime/local/shop-inventory.json"), JSON.stringify({ lines, jobNeeds: [] }));
    const board = buildShopInventoryBoard({ cwd, instanceId: "local", now: NOW });
    expect(board.ordersPlaced).toBe(false);
    expect(board.live_backends).toBe(false);
    expect(board.tenant_data).toBe(false);
    expect(board.totals.uncounted).toBe(1);
    expect(board.totals.belowPar).toBe(1);
  });
});

describe("GPS routing and office ETA", () => {
  it("ranks the certified tech who has the part ahead of a closer other trade", () => {
    const board = buildDispatchBoard({
      nowIso: NOW,
      lines: OPS_SAMPLE.inventory.lines,
      calls: OPS_SAMPLE.dispatch.calls.map((row) => row.call).filter((call) => call.id === "demo-job-1042"),
      technicians: [
        { id: "demo-tech-hvac", name: "Demo Tech HVAC", trades: ["hvac"], certs: ["epa-608"], truckId: "truck-1", lat: 39.07, lng: -86.15, currentJobRemainingSeconds: 600 },
        { id: "demo-tech-plumb", name: "Demo Tech Plumbing", trades: ["plumbing"], certs: [], truckId: "truck-2", lat: 39.052, lng: -86.15, currentJobRemainingSeconds: 0 }
      ]
    });
    const ranked = board.calls[0]!.candidates;
    expect(ranked[0]!.technicianId).toBe("demo-tech-hvac");
    expect(ranked[0]!.partsReadiness).toBe("ready");
    expect(ranked[0]!.miles).not.toBeNull();
    expect(ranked[0]!.breakdown.tradeCert).toBeGreaterThan(ranked[1]!.breakdown.tradeCert);
    expect(ranked[0]!.explanation.join(" ")).toMatch(/epa-608/);
    expect(board.liveGps).toBe(false);
    expect(ranked[0]!.autoDispatch).toBe(false);
    expect(ranked[0]!.writeBack).toBe("refused");
  });

  it("uses haversine miles and a road-factor drive time", () => {
    const miles = haversineMiles({ lat: 39, lng: -86 }, { lat: 39.01, lng: -86 });
    expect(miles).toBeGreaterThan(0.6);
    expect(miles).toBeLessThan(0.8);
    const estimate = haversineRoutingProvider({ roadFactor: 1.3, mph: 28 }).estimate({ lat: 39, lng: -86 }, { lat: 39.01, lng: -86 });
    expect(estimate.driveMinutes).toBeCloseTo((estimate.miles * 1.3 / 28) * 60, 1);
    expect(estimate.providerId).toContain("haversine");
  });

  it("counts down remaining job time plus drive and marks behind when the SLA is already past", () => {
    expect(formatCountdown(3661)).toBe("01:01:01");
    expect(formatCountdown(75)).toBe("01:15");
    const behind = buildEtaClock(
      { technicianId: "t", technicianName: "Demo Tech", nextCallId: "c", currentJobRemainingSeconds: 3600, estimatedDriveSeconds: 600, slaEnd: "2026-12-19T15:10:00.000Z" },
      NOW
    );
    expect(behind.status).toBe("behind");
    expect(behind.totalSeconds).toBe(4200);
    expect(behind.liveGps).toBe(false);
    const onTime = buildEtaClock(
      { technicianId: "t", technicianName: "Demo Tech", nextCallId: "c", currentJobRemainingSeconds: 60, estimatedDriveSeconds: 120, slaEnd: "2026-12-19T16:30:00.000Z" },
      NOW
    );
    expect(onTime.status).toBe("on_time");
    expect(OPS_SAMPLE.eta.office?.totalSeconds).not.toBeNull();
    expect(OPS_SAMPLE.banner).toBe(SAMPLE_DEMO_BANNER);
  });
});

describe("revenue goals", () => {
  it("paces daily, weekly, monthly, quarterly, and annual horizons", () => {
    const board = buildRevenueBoard(
      [
        { horizon: "daily", amount: 1000 },
        { horizon: "weekly", amount: 5000 },
        { horizon: "monthly", amount: 20000 },
        { horizon: "quarterly", amount: 60000 },
        { horizon: "annual", amount: 200000 }
      ],
      [{ at: NOW, amount: 600, trade: "hvac", technicianId: "demo-tech-hvac", technicianName: "Demo Tech HVAC" }],
      NOW
    );
    expect(board.horizons.map((row) => row.horizon)).toEqual(["daily", "weekly", "monthly", "quarterly", "annual"]);
    const daily = board.horizons[0]!;
    expect(daily.elapsedFraction).toBeCloseTo(15 / 24, 3);
    expect(daily.actual).toBe(600);
    expect(daily.percentToGoal).toBe(60);
    expect(daily.variance).toBe(-400);
    expect(daily.expectedPace).toBeCloseTo(1000 * (15 / 24), 1);
    expect(daily.status).toBe("behind");
    expect(daily.byTrade[0]).toMatchObject({ key: "hvac", actual: 600 });
    expect(daily.byTechnician[0]?.label).toBe("Demo Tech HVAC");
    expect(board.notASkillScore).toBe(true);
    for (const horizon of board.horizons) expect(horizon.actual).toBeGreaterThan(0);
  });
});

describe("local module files stay empty without a shop file", () => {
  it("does not invent inventory, dispatch, ETA, or revenue", () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-ops-empty-"));
    const ctx = { cwd, instanceId: "local", now: NOW };
    expect(buildShopInventoryBoard(ctx).lines).toEqual([]);
    expect(buildGpsDispatchBoard(ctx).calls).toEqual([]);
    expect(buildGpsDispatchBoard(ctx).liveGps).toBe(false);
    expect(buildEtaClockBoard(ctx).clocks).toEqual([]);
    expect(buildRevenueGoalsBoard(ctx).horizons.every((row) => row.status === "no_target")).toBe(true);
    expect(buildRevenueGoalsBoard(ctx).live_backends).toBe(false);
  });
});

describe("tether roster", () => {
  it("keeps Jobber and names HomePro, ServiceTitan, the field app, Bluon, Fieldpiece, and 16 distributors", () => {
    const field = fieldTetherCards().map((card) => card.kind);
    expect(field).toEqual(["servicetitan", "jobber", "homepro", "housecallpro", "servicetitan-field-app", "bluon", "fieldpiece-app"]);
    expect(distributorCards()).toHaveLength(16);
    expect(distributorCards().every((card) => card.mode === "file-drop" && card.livePull === false)).toBe(true);
    expect(fieldTetherCards().find((card) => card.kind === "jobber")?.mode).toBe("file-drop+read-pull");
  });
});
