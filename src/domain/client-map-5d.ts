/**
 * Trades-Runtime 5D Map.
 * Builds on the 4D Map base concept from aziel-runtime and stays inside this repo.
 * Dimensions: X/Y ZIP boundaries, Z metric intensity, T season scrubber,
 * plus a 5th trade/service-line and dispatch/promo calibration layer.
 * Never modifies aziel-runtime. Public samples use Chicago-area 606xx ZIPs. No PII.
 */

import { finiteNumber, nonNegativeNumber } from "../core/sha256-hex.js";
import { appendLatticeNode, emptyDecisionLattice, type DecisionLattice } from "./decision-lattice.js";
import { analyzeTopSold, parseSeason, SEASONS, suggestSeasonalPromos, type Season, type SoldLineItem } from "./growth-engine.js";

export const MAP_METRICS = [
  "client_density",
  "revenue",
  "avg_ticket",
  "top_item_volume",
  "open_capacity_opportunity",
  "promo_roi"
] as const;
export type MapMetric = (typeof MAP_METRICS)[number];

export const MAP_SEASONS = ["all", ...SEASONS] as const;
export type MapSeason = (typeof MAP_SEASONS)[number];

export interface ZipClientRow {
  zip: string;
  clientId: string;
  clientLabel: string;
  trade: string;
  revenue: number;
  ticket: number;
  season: Season;
  itemSku: string;
  itemName: string;
  quantity: number;
  /** Optional promo spend in USD for this row. */
  promoSpendUsd?: number;
  /**
   * Optional revenue attributed to the promo.
   * Defaults to this row's `revenue` (promo-tagged job revenue) when omitted.
   */
  promoAttributedRevenueUsd?: number;
}

export interface ZipBoundaryCell {
  zip: string;
  label: string;
  x: number;
  y: number;
  polygon: Array<[number, number]>;
}

export interface ZipMapCell {
  zip: string;
  label: string;
  x: number;
  y: number;
  polygon: Array<[number, number]>;
  clientCount: number;
  revenue: number;
  avgTicket: number;
  topItemVolume: number;
  openCapacityOpportunity: number;
  promoRoi: number;
  z: number;
  topItems: Array<{ sku: string; name: string; quantity: number }>;
  clients: Array<{ id: string; label: string; trade: string }>;
  recommendedPromo: string | null;
  trades: string[];
}

export interface ClientMap5dBoard {
  product: "trades-runtime";
  author: "Aziel Eliab";
  banner: string;
  dataLabel: "sample-demo" | "local-shop";
  mapName: "5D Map";
  baseModel: "aziel-runtime-4d-map";
  calibratedFor: "trades-runtime";
  modifiesAzielRuntime: false;
  dimensions: {
    x: "zip-boundary-x";
    y: "zip-boundary-y";
    z: MapMetric;
    t: MapSeason;
    fifth: {
      trade: string;
      dispatchCalibration: string;
      promoCalibration: string;
    };
  };
  live_backends: false;
  tenant_data: false;
  liveGps: false;
  metric: MapMetric;
  season: MapSeason;
  trade: string;
  cells: ZipMapCell[];
  lattice: DecisionLattice;
  note: string;
}

/** Neutral Chicago-area demo cells. Not a live GIS feed. */
export const SAMPLE_ZIP_CELLS: ZipBoundaryCell[] = [
  { zip: "60601", label: "Loop", x: 0.62, y: 0.48, polygon: [[0.56, 0.42], [0.68, 0.42], [0.68, 0.54], [0.56, 0.54]] },
  { zip: "60607", label: "Near West", x: 0.48, y: 0.5, polygon: [[0.4, 0.44], [0.55, 0.44], [0.55, 0.56], [0.4, 0.56]] },
  { zip: "60614", label: "Lincoln Park", x: 0.58, y: 0.32, polygon: [[0.5, 0.24], [0.66, 0.24], [0.66, 0.4], [0.5, 0.4]] },
  { zip: "60622", label: "West Town", x: 0.46, y: 0.34, polygon: [[0.38, 0.26], [0.5, 0.26], [0.5, 0.42], [0.38, 0.42]] },
  { zip: "60637", label: "South Side", x: 0.6, y: 0.7, polygon: [[0.5, 0.62], [0.7, 0.62], [0.7, 0.8], [0.5, 0.8]] },
  { zip: "60647", label: "Logan Square", x: 0.4, y: 0.26, polygon: [[0.32, 0.18], [0.48, 0.18], [0.48, 0.32], [0.32, 0.32]] },
  { zip: "60657", label: "Lake View", x: 0.64, y: 0.22, polygon: [[0.56, 0.14], [0.72, 0.14], [0.72, 0.28], [0.56, 0.28]] }
];

/** Sample Demo Data. Invented Chicago-area clients with labeled sample promo spend. */
export const SAMPLE_ZIP_CLIENTS: ZipClientRow[] = [
  { zip: "60614", clientId: "demo-client-north", clientLabel: "Demo Client North", trade: "hvac", revenue: 1680, ticket: 280, season: "summer", itemSku: "CAP-455", itemName: "Capacitor 45/5", quantity: 6, promoSpendUsd: 120, promoAttributedRevenueUsd: 1680 },
  { zip: "60614", clientId: "demo-client-north", clientLabel: "Demo Client North", trade: "hvac", revenue: 378, ticket: 189, season: "spring", itemSku: "TUNE-AC", itemName: "AC tune-up", quantity: 2, promoSpendUsd: 42, promoAttributedRevenueUsd: 378 },
  { zip: "60614", clientId: "demo-client-north", clientLabel: "Demo Client North", trade: "hvac", revenue: 1365, ticket: 195, season: "fall", itemSku: "TUNE-HT", itemName: "Heating tune-up", quantity: 7, promoSpendUsd: 105, promoAttributedRevenueUsd: 1365 },
  { zip: "60657", clientId: "demo-client-lake", clientLabel: "Demo Client Lake", trade: "hvac", revenue: 1120, ticket: 280, season: "spring", itemSku: "CONT-40", itemName: "Contactor 40A", quantity: 4, promoSpendUsd: 80, promoAttributedRevenueUsd: 1120 },
  { zip: "60657", clientId: "demo-client-lake", clientLabel: "Demo Client Lake", trade: "electrical", revenue: 960, ticket: 320, season: "winter", itemSku: "BACKUP-HT", itemName: "Backup heat readiness", quantity: 3, promoSpendUsd: 160, promoAttributedRevenueUsd: 960 },
  { zip: "60622", clientId: "demo-client-west", clientLabel: "Demo Client West", trade: "hvac", revenue: 1512, ticket: 189, season: "spring", itemSku: "TUNE-AC", itemName: "AC tune-up", quantity: 8, promoSpendUsd: 126, promoAttributedRevenueUsd: 1512 },
  { zip: "60622", clientId: "demo-client-west", clientLabel: "Demo Client West", trade: "plumbing", revenue: 880, ticket: 220, season: "winter", itemSku: "FREEZE-KIT", itemName: "Freeze prevention kit", quantity: 4, promoSpendUsd: 110, promoAttributedRevenueUsd: 880 },
  { zip: "60622", clientId: "demo-client-west", clientLabel: "Demo Client West", trade: "sewer", revenue: 1780, ticket: 890, season: "fall", itemSku: "CABLE-100", itemName: "100 ft cable", quantity: 2, promoSpendUsd: 89, promoAttributedRevenueUsd: 1780 },
  { zip: "60607", clientId: "demo-client-east", clientLabel: "Demo Client East", trade: "hvac", revenue: 620, ticket: 155, season: "summer", itemSku: "DRAIN-CLR", itemName: "Condensate drain clear", quantity: 4, promoSpendUsd: 62, promoAttributedRevenueUsd: 620 },
  { zip: "60607", clientId: "demo-client-east", clientLabel: "Demo Client East", trade: "plumbing", revenue: 1140, ticket: 190, season: "winter", itemSku: "PIPE-INS", itemName: "Pipe insulation", quantity: 6, promoSpendUsd: 95, promoAttributedRevenueUsd: 1140 },
  { zip: "60607", clientId: "demo-client-east", clientLabel: "Demo Client East", trade: "plumbing", revenue: 420, ticket: 140, season: "spring", itemSku: "TRAP-150", itemName: "1.5 in trap", quantity: 3, promoSpendUsd: 70, promoAttributedRevenueUsd: 420 },
  { zip: "60637", clientId: "demo-client-south", clientLabel: "Demo Client South", trade: "hvac", revenue: 745, ticket: 149, season: "summer", itemSku: "IAQ-FILTER", itemName: "IAQ filter bundle", quantity: 5, promoSpendUsd: 149, promoAttributedRevenueUsd: 745 },
  { zip: "60637", clientId: "demo-client-south", clientLabel: "Demo Client South", trade: "electrical", revenue: 790, ticket: 158, season: "fall", itemSku: "BRK-20", itemName: "20A breaker", quantity: 5, promoSpendUsd: 79, promoAttributedRevenueUsd: 790 },
  { zip: "60601", clientId: "demo-client-loop", clientLabel: "Demo Client Loop", trade: "hvac", revenue: 975, ticket: 195, season: "fall", itemSku: "FURN-SAFE", itemName: "Furnace safety inspection", quantity: 5, promoSpendUsd: 65, promoAttributedRevenueUsd: 975 },
  { zip: "60601", clientId: "demo-client-loop", clientLabel: "Demo Client Loop", trade: "electrical", revenue: 1280, ticket: 320, season: "winter", itemSku: "PANEL-CHK", itemName: "Panel safety check", quantity: 4, promoSpendUsd: 128, promoAttributedRevenueUsd: 1280 },
  { zip: "60647", clientId: "demo-client-logan", clientLabel: "Demo Client Logan", trade: "plumbing", revenue: 540, ticket: 180, season: "winter", itemSku: "PIPE-INS", itemName: "Pipe insulation", quantity: 3, promoSpendUsd: 90, promoAttributedRevenueUsd: 540 }
];

export function parseMapMetric(value: unknown): MapMetric {
  return typeof value === "string" && (MAP_METRICS as readonly string[]).includes(value) ? (value as MapMetric) : "client_density";
}

export function parseMapSeason(value: unknown): MapSeason | null {
  if (value == null || value === "") return "all";
  if (value === "all" || value === "All Year") return "all";
  if (typeof value === "string" && (SEASONS as readonly string[]).includes(value)) return value as MapSeason;
  return null;
}

export function isMapSeason(value: unknown): value is MapSeason {
  return value === "all" || (typeof value === "string" && (SEASONS as readonly string[]).includes(value));
}

export function normalizeZip(value: unknown): string | null {
  const digits = String(value ?? "").replace(/\D/g, "").slice(0, 5);
  return digits.length === 5 ? digits : null;
}

export function usableUnit(value: unknown): number | null {
  const n = finiteNumber(value, Number.NaN);
  if (!Number.isFinite(n) || n < 0 || n > 1) return null;
  return n;
}

function metricValue(cell: Omit<ZipMapCell, "z">, metric: MapMetric): number {
  if (metric === "client_density") return cell.clientCount;
  if (metric === "revenue") return cell.revenue;
  if (metric === "avg_ticket") return cell.avgTicket;
  if (metric === "top_item_volume") return cell.topItemVolume;
  if (metric === "open_capacity_opportunity") return cell.openCapacityOpportunity;
  return cell.promoRoi;
}

export function aggregateZipMap(args: {
  rows: readonly ZipClientRow[];
  cells?: readonly ZipBoundaryCell[];
  season: MapSeason;
  metric: MapMetric;
  trade?: string;
}): ZipMapCell[] {
  const trade = args.trade && args.trade !== "all" ? args.trade : "all";
  const cells = args.cells ?? SAMPLE_ZIP_CELLS;
  const filtered = args.rows.filter((row) => {
    if (!normalizeZip(row.zip)) return false;
    if (args.season !== "all" && row.season !== args.season) return false;
    if (trade !== "all" && row.trade !== trade) return false;
    return true;
  });
  return cells.map((cell) => {
    const rows = filtered.filter((row) => row.zip === cell.zip);
    const clients = new Map<string, { id: string; label: string; trade: string }>();
    const items = new Map<string, { sku: string; name: string; quantity: number }>();
    let revenue = 0;
    let ticketWeight = 0;
    let ticketSum = 0;
    let totalPromoSpendUsd = 0;
    let promoAttributedRevenueUsd = 0;
    const trades = new Set<string>();
    for (const row of rows) {
      clients.set(row.clientId, { id: row.clientId, label: row.clientLabel, trade: row.trade });
      const qty = Math.max(nonNegativeNumber(row.quantity, 0), 1);
      const ticket = nonNegativeNumber(row.ticket, 0);
      const rowRevenue = finiteNumber(row.revenue, 0);
      revenue += rowRevenue;
      ticketSum += ticket * qty;
      ticketWeight += qty;
      totalPromoSpendUsd += nonNegativeNumber(row.promoSpendUsd, 0);
      promoAttributedRevenueUsd += row.promoAttributedRevenueUsd == null
        ? rowRevenue
        : finiteNumber(row.promoAttributedRevenueUsd, 0);
      trades.add(row.trade);
      const current = items.get(row.itemSku) ?? { sku: row.itemSku, name: row.itemName, quantity: 0 };
      current.quantity += nonNegativeNumber(row.quantity, 0);
      items.set(row.itemSku, current);
    }
    const topItems = [...items.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 3);
    const lines: SoldLineItem[] = rows.map((row) => ({
      sku: row.itemSku,
      name: row.itemName,
      trade: row.trade,
      quantity: row.quantity,
      revenue: row.revenue,
      clientId: row.clientId,
      zip: row.zip,
      soldAt: "2026-12-19T15:00:00.000Z",
      season: row.season
    }));
    const seasonForPromo = args.season === "all" ? "winter" : args.season;
    const promo = suggestSeasonalPromos(analyzeTopSold(lines), seasonForPromo)[0];
    const draft: Omit<ZipMapCell, "z"> = {
      zip: cell.zip,
      label: cell.label,
      x: cell.x,
      y: cell.y,
      polygon: cell.polygon,
      clientCount: clients.size,
      revenue: Math.round(revenue * 100) / 100,
      avgTicket: ticketWeight ? Math.round((ticketSum / ticketWeight) * 100) / 100 : 0,
      topItemVolume: topItems[0]?.quantity ?? 0,
      openCapacityOpportunity: Math.max(0, 4 - clients.size),
      promoRoi: totalPromoSpendUsd > 0
        ? Math.round(((promoAttributedRevenueUsd - totalPromoSpendUsd) / totalPromoSpendUsd) * 1000) / 1000
        : 0,
      topItems,
      clients: [...clients.values()],
      recommendedPromo: promo?.title ?? null,
      trades: [...trades]
    };
    return { ...draft, z: metricValue(draft, args.metric) };
  });
}

export function buildClientMap5d(options?: {
  rows?: readonly ZipClientRow[];
  season?: MapSeason;
  metric?: MapMetric;
  trade?: string;
  timestampIso?: string;
  dataLabel?: "sample-demo" | "local-shop";
  lattice?: DecisionLattice;
  parentHashes?: string[];
}): ClientMap5dBoard {
  const season = options?.season && isMapSeason(options.season) ? options.season : "all";
  const metric = options?.metric ?? "client_density";
  const trade = options?.trade ?? "all";
  const cells = aggregateZipMap({
    rows: options?.rows ?? SAMPLE_ZIP_CLIENTS,
    season,
    metric,
    trade
  });
  const timestampIso = options?.timestampIso ?? "2026-12-19T15:00:00.000Z";
  let lattice = options?.lattice ?? emptyDecisionLattice();
  const topZip = [...cells].sort((a, b) => b.z - a.z)[0];
  lattice = appendLatticeNode(lattice, {
    timestampIso,
    domain: "seasonal_promo",
    actor: "client-map-5d",
    input: { season, metric, trade, zips: cells.map((cell) => cell.zip) },
    originalOptions: cells.length
      ? cells.map((cell) => ({
          id: cell.zip,
          label: `${cell.zip} ${cell.label}`,
          score: cell.z,
          metrics: { z: cell.z, clients: cell.clientCount, revenue: cell.revenue },
          reasons: [`${metric} on ${season}`]
        }))
      : [{ id: "none", label: "No ZIP", score: 0, metrics: {}, reasons: ["No ZIP cells"] }],
    chosenOptionId: topZip?.zip ?? cells[0]?.zip ?? "none",
    choice: topZip ? `Inspect ${topZip.zip}` : "No ZIP",
    rationale: [
      "Aggregate shop-supplied clients by ZIP boundary.",
      "Scrub season on the T axis and trade on the 5th calibration axis.",
      "Raise Z by the selected metric."
    ],
    parentHashes: options?.parentHashes
  });
  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    banner: "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)",
    dataLabel: options?.dataLabel ?? "sample-demo",
    mapName: "5D Map",
    baseModel: "aziel-runtime-4d-map",
    calibratedFor: "trades-runtime",
    modifiesAzielRuntime: false,
    dimensions: {
      x: "zip-boundary-x",
      y: "zip-boundary-y",
      z: metric,
      t: season,
      fifth: {
        trade,
        dispatchCalibration: "ZIP demand versus open capacity opportunity",
        promoCalibration: "Seasonal promo tied to each ZIP top-sold items. promo_roi is (promoAttributedRevenueUsd - promoSpendUsd) / promoSpendUsd; attributed revenue defaults to row revenue."
      }
    },
    live_backends: false,
    tenant_data: false,
    liveGps: false,
    metric,
    season,
    trade,
    cells,
    lattice,
    note: "5D Map calibrated for trades-runtime. 4D base is X/Y ZIP boundaries, Z metric intensity, and T season scrubber. The 5th dimension is trade/service-line plus dispatch and promo calibration. promo_roi uses promo spend and promo-attributed revenue (defaults to revenue). When promo spend is 0, promo_roi is 0. baseModel aziel-runtime-4d-map. modifiesAzielRuntime false. Sample ZIPs are Chicago-area 606xx demo cells. Sample Demo Data includes invented per-ZIP promo spend."
  };
}
