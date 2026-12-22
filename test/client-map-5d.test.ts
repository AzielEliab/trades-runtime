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
});
