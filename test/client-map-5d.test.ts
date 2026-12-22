import { describe, expect, it } from "vitest";
import { SAMPLE_ZIP_CLIENTS, aggregateZipMap, buildClientMap5d, normalizeZip, parseMapSeason, usableUnit } from "../src/domain/client-map-5d.js";

describe("5D Map", () => {
  it("aggregates clients by Chicago-area ZIP and scrubs season", () => {
    const winter = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "winter", metric: "revenue", trade: "all" });
    const summer = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "summer", metric: "revenue", trade: "all" });
    const winterRevenue = winter.reduce((sum, cell) => sum + cell.revenue, 0);
    const summerRevenue = summer.reduce((sum, cell) => sum + cell.revenue, 0);
    expect(winterRevenue).not.toBe(summerRevenue);
    expect(winter.every((cell) => cell.zip.startsWith("606"))).toBe(true);
    const board = buildClientMap5d({ season: "all", metric: "client_density" });
    expect(board.mapName).toBe("5D Map");
    expect(board.baseModel).toBe("aziel-runtime-4d-map");
    expect(board.calibratedFor).toBe("trades-runtime");
    expect(board.modifiesAzielRuntime).toBe(false);
    expect(board.cells.some((cell) => cell.recommendedPromo)).toBe(true);
  });

  it("validates ZIP and unit bounds", () => {
    expect(normalizeZip("60614")).toBe("60614");
    expect(normalizeZip("12")).toBeNull();
    expect(usableUnit(1.2)).toBeNull();
    expect(usableUnit(Number.NaN)).toBeNull();
    expect(usableUnit(0.4)).toBe(0.4);
    expect(parseMapSeason("nope")).toBeNull();
    const hvac = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "all", metric: "top_item_volume", trade: "hvac" });
    expect(hvac.some((cell) => cell.trades.includes("plumbing") && cell.clientCount > 0)).toBe(false);
  });

  it("computes non-zero promo ROI from Sample Demo Data spend across ZIPs and seasons", () => {
    expect(SAMPLE_ZIP_CLIENTS.every((row) => (row.promoSpendUsd ?? 0) > 0)).toBe(true);
    const all = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "all", metric: "promo_roi", trade: "all" });
    const occupied = all.filter((cell) => cell.clientCount > 0);
    expect(occupied.map((cell) => cell.zip).sort()).toEqual(["60601", "60607", "60614", "60622", "60637", "60647", "60657"]);
    expect(occupied.every((cell) => cell.promoRoi !== 0)).toBe(true);
    expect(new Set(occupied.map((cell) => cell.promoRoi)).size).toBeGreaterThan(1);

    const seasonRois = (["spring", "summer", "fall", "winter"] as const).map((season) => {
      const cells = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season, metric: "promo_roi", trade: "all" })
        .filter((cell) => cell.clientCount > 0);
      expect(cells.length).toBeGreaterThan(0);
      expect(cells.every((cell) => cell.promoRoi !== 0)).toBe(true);
      return cells.map((cell) => cell.promoRoi);
    });
    expect(new Set(seasonRois.flat()).size).toBeGreaterThan(1);

    const lincoln = occupied.find((cell) => cell.zip === "60614")!;
    const lincolnRows = SAMPLE_ZIP_CLIENTS.filter((row) => row.zip === "60614");
    const spend = lincolnRows.reduce((sum, row) => sum + (row.promoSpendUsd ?? 0), 0);
    const attributed = lincolnRows.reduce((sum, row) => sum + (row.promoAttributedRevenueUsd ?? row.revenue), 0);
    expect(lincoln.promoRoi).toBeCloseTo(Math.round(((attributed - spend) / spend) * 1000) / 1000, 3);

    const noSpend = aggregateZipMap({
      rows: SAMPLE_ZIP_CLIENTS.map((row) => ({ ...row, promoSpendUsd: 0 })),
      season: "all",
      metric: "promo_roi",
      trade: "all"
    });
    expect(noSpend.every((cell) => cell.promoRoi === 0)).toBe(true);

    const defaultsToRevenue = aggregateZipMap({
      rows: [{
        zip: "60614",
        clientId: "demo-client-north",
        clientLabel: "Demo Client North",
        trade: "hvac",
        revenue: 500,
        ticket: 250,
        season: "summer",
        itemSku: "CAP-455",
        itemName: "Capacitor 45/5",
        quantity: 2,
        promoSpendUsd: 100
      }],
      season: "all",
      metric: "promo_roi",
      trade: "all"
    }).find((cell) => cell.zip === "60614");
    expect(defaultsToRevenue!.promoRoi).toBe(4);
  });
});
