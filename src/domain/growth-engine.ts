/**
 * Growth, promotion, and ads engine.
 * Top-sold ranking, season-aware promo suggestions, shadow counterfactuals,
 * capacity-aware pacing, and an approval-gated execute path that stays off by default.
 * Deterministic math lives here. Public Worker never executes a campaign.
 */

import { finiteNumber, nonNegativeNumber, sha256Canonical } from "../core/sha256-hex.js";
import {
  appendLatticeNode,
  emptyDecisionLattice,
  type DecisionLattice,
  type LatticeOption
} from "./decision-lattice.js";

export const SEASONS = ["spring", "summer", "fall", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const AD_CHANNELS = [
  "google_lsa",
  "meta_local",
  "nextdoor",
  "sms_winback",
  "direct_mail",
  "unclosed_quotes"
] as const;
export type AdChannel = (typeof AD_CHANNELS)[number];

export type PaceAdvice = "ramp_up" | "hold" | "throttle_down";

export interface SoldLineItem {
  sku: string;
  name: string;
  trade: string;
  quantity: number;
  revenue: number;
  clientId: string;
  zip: string;
  soldAt: string;
  season?: Season;
}

export interface TopSoldItem {
  sku: string;
  name: string;
  trade: string;
  count: number;
  revenue: number;
  averageTicket: number;
  repeatRate: number;
  seasonalAffinity: Record<Season, number>;
  topSeason: Season;
}

export interface SeasonalPromoSuggestion {
  id: string;
  season: Season;
  trade: string;
  title: string;
  offer: string;
  tiedSkus: string[];
  tiedNames: string[];
  reason: string;
  score: number;
}

export interface ShopGrowthHistory {
  closeRate: number;
  avgTicket: number;
  truckUtilization: number;
  openBays: number;
  bookedOut: boolean;
}

export interface ShadowCampaignInput {
  channel: AdChannel;
  budgetUsd: number;
  targetZips: string[];
  season: Season;
  offer: string;
  history: ShopGrowthHistory;
}

export interface ShadowProjection {
  mode: "shadow";
  speculative: true;
  executed: false;
  channel: AdChannel;
  budgetUsd: number;
  targetZips: string[];
  season: Season;
  offer: string;
  projectedImpressions: number;
  projectedLeads: number;
  bookedJobs: number;
  costPerBookedJob: number | null;
  projectedRevenue: number;
  netMargin: number;
  roi: number | null;
  pace: PaceAdvice;
  paceReason: string;
}

export interface ExecuteGateInput {
  localOnly: boolean;
  publicWorker: boolean;
  approvalToken?: string | null;
  approvalFlag?: boolean;
  maxDailySpendUsd?: number | null;
  budgetUsd: number;
}

export interface ExecuteGateDecision {
  executed: boolean;
  writeBack: "refused" | "local-pack-approved";
  reason: string;
  maxDailySpendUsd: number | null;
}

export interface CampaignPack {
  adCopy: string[];
  targetZips: string[];
  audience: {
    google: Array<{ zip: string; offer: string }>;
    meta: Array<{ zip: string; offer: string }>;
    jobber: Array<{ zip: string; offer: string }>;
    servicetitan: Array<{ zip: string; offer: string }>;
  };
  smsDraft: string;
  emailDraft: string;
}

export interface GrowthBoard {
  product: "trades-runtime";
  author: "Aziel Eliab";
  banner: string;
  dataLabel: "sample-demo" | "local-shop";
  live_backends: false;
  tenant_data: false;
  pilot_started: false;
  field_claim: false;
  pages: "off";
  servicetitan_write: false;
  probooks_write: false;
  season: Season;
  topSold: TopSoldItem[];
  promotions: SeasonalPromoSuggestion[];
  shadow: ShadowProjection;
  execute: ExecuteGateDecision;
  campaignPack: CampaignPack;
  lattice: DecisionLattice;
}

const CHANNEL_YIELD: Record<AdChannel, { impressionsPerUsd: number; leadRate: number; marginRate: number }> = {
  google_lsa: { impressionsPerUsd: 18, leadRate: 0.045, marginRate: 0.38 },
  meta_local: { impressionsPerUsd: 42, leadRate: 0.018, marginRate: 0.34 },
  nextdoor: { impressionsPerUsd: 28, leadRate: 0.03, marginRate: 0.36 },
  sms_winback: { impressionsPerUsd: 1.2, leadRate: 0.22, marginRate: 0.48 },
  direct_mail: { impressionsPerUsd: 1, leadRate: 0.035, marginRate: 0.32 },
  unclosed_quotes: { impressionsPerUsd: 1, leadRate: 0.28, marginRate: 0.5 }
};

const SEASON_PLAYS: Record<Season, Array<{ trade: string; title: string; offer: string; keywords: string[] }>> = {
  spring: [
    { trade: "hvac", title: "Spring AC tune-up + capacitor/contactor bundle", offer: "Spring cooling check with capacitor and contactor inspection", keywords: ["tune-up", "capacitor", "contactor", "ac"] },
    { trade: "plumbing", title: "Spring hose bib and sump check", offer: "Hose bib and sump inspection before wet season", keywords: ["sump", "hose"] }
  ],
  summer: [
    { trade: "hvac", title: "Summer IAQ, emergency cooling, and drain clearing", offer: "IAQ visit plus condensate drain clear for peak cooling", keywords: ["iaq", "drain", "cool", "capacitor"] },
    { trade: "plumbing", title: "Summer drain clearing", offer: "Kitchen and main drain clearing before peak occupancy", keywords: ["drain", "trap"] }
  ],
  fall: [
    { trade: "hvac", title: "Fall furnace safety and heating tune-up", offer: "Furnace safety inspection and heating tune-up", keywords: ["furnace", "heat", "tune-up"] },
    { trade: "electrical", title: "Fall panel safety check", offer: "Panel thermal check before heating season", keywords: ["panel", "breaker"] }
  ],
  winter: [
    { trade: "plumbing", title: "Winter freeze-prevention and pipe insulation", offer: "Pipe insulation and freeze-prevention visit", keywords: ["freeze", "insul", "pipe"] },
    { trade: "electrical", title: "Winter panel and backup-heat readiness", offer: "Panel and backup-heat readiness check", keywords: ["panel", "backup", "heat", "breaker"] },
    { trade: "hvac", title: "Winter backup-heat check", offer: "Backup heat and no-heat emergency readiness", keywords: ["heat", "furnace"] }
  ]
};

export function parseSeason(value: unknown, fallback: Season = "winter"): Season {
  return typeof value === "string" && (SEASONS as readonly string[]).includes(value) ? (value as Season) : fallback;
}

export function seasonFromIso(iso: string): Season {
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "fall";
  return "winter";
}

export function parseChannel(value: unknown): AdChannel {
  return typeof value === "string" && (AD_CHANNELS as readonly string[]).includes(value) ? (value as AdChannel) : "google_lsa";
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function normalizeZip(zip: string): string | null {
  const digits = String(zip ?? "").replace(/\D/g, "").slice(0, 5);
  return digits.length === 5 ? digits : null;
}

export function analyzeTopSold(lines: readonly SoldLineItem[]): TopSoldItem[] {
  const groups = new Map<string, SoldLineItem[]>();
  for (const line of lines) {
    const qty = nonNegativeNumber(line.quantity, 0);
    const revenue = finiteNumber(line.revenue, 0);
    if (!line.sku || qty <= 0) continue;
    const key = line.sku;
    const bucket = groups.get(key) ?? [];
    bucket.push({ ...line, quantity: qty, revenue });
    groups.set(key, bucket);
  }
  const items: TopSoldItem[] = [];
  for (const [sku, rows] of groups) {
    const count = rows.reduce((sum, row) => sum + row.quantity, 0);
    const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
    const clients = new Map<string, number>();
    const seasonalAffinity: Record<Season, number> = { spring: 0, summer: 0, fall: 0, winter: 0 };
    for (const row of rows) {
      clients.set(row.clientId, (clients.get(row.clientId) ?? 0) + 1);
      const season = row.season ?? seasonFromIso(row.soldAt);
      seasonalAffinity[season] += row.quantity;
    }
    const repeatClients = [...clients.values()].filter((n) => n > 1).length;
    const topSeason = SEASONS.reduce((best, season) => (seasonalAffinity[season] > seasonalAffinity[best] ? season : best), "spring");
    items.push({
      sku,
      name: rows[0]!.name,
      trade: rows[0]!.trade,
      count,
      revenue: round(revenue),
      averageTicket: count > 0 ? round(revenue / count) : 0,
      repeatRate: clients.size ? round(repeatClients / clients.size, 3) : 0,
      seasonalAffinity,
      topSeason
    });
  }
  return items.sort((a, b) => b.count - a.count || b.revenue - a.revenue || a.sku.localeCompare(b.sku));
}

export function suggestSeasonalPromos(topSold: readonly TopSoldItem[], season: Season): SeasonalPromoSuggestion[] {
  const plays = SEASON_PLAYS[season];
  const suggestions: SeasonalPromoSuggestion[] = [];
  for (const play of plays) {
    const tied = topSold.filter((item) => {
      if (item.trade !== play.trade && play.trade !== "hvac") {
        const hay = `${item.name} ${item.sku}`.toLowerCase();
        return play.keywords.some((word) => hay.includes(word));
      }
      const hay = `${item.name} ${item.sku} ${item.trade}`.toLowerCase();
      return item.trade === play.trade || play.keywords.some((word) => hay.includes(word));
    }).slice(0, 3);
    const fallback = topSold.filter((item) => item.trade === play.trade).slice(0, 2);
    const chosen = tied.length ? tied : fallback;
    if (!chosen.length) continue;
    const score = round(chosen.reduce((sum, item) => sum + item.count * 2 + item.revenue / 100 + item.seasonalAffinity[season], 0), 2);
    suggestions.push({
      id: `promo-${season}-${play.trade}-${chosen[0]!.sku}`,
      season,
      trade: play.trade,
      title: play.title,
      offer: play.offer,
      tiedSkus: chosen.map((item) => item.sku),
      tiedNames: chosen.map((item) => item.name),
      reason: `Tied to top-sold ${chosen.map((item) => item.name).join(", ")} for ${season}.`,
      score
    });
  }
  return suggestions.sort((a, b) => b.score - a.score);
}

export function capacityPace(history: ShopGrowthHistory): { pace: PaceAdvice; reason: string } {
  const util = clamp01(history.truckUtilization);
  const openBays = nonNegativeNumber(history.openBays, 0);
  if (history.bookedOut || util >= 0.9) {
    return { pace: "throttle_down", reason: "Trucks are booked out or utilization is at least 90%. Hold new demand until capacity opens." };
  }
  if (util <= 0.65 || openBays >= 2) {
    return { pace: "ramp_up", reason: "Bays are open and truck utilization is at or below 65%. Demand can ramp." };
  }
  return { pace: "hold", reason: "Dispatch load is balanced. Keep the current spend." };
}

function clamp01(value: number): number {
  const n = finiteNumber(value, 0);
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

export function simulateShadowCampaign(input: ShadowCampaignInput): ShadowProjection {
  const budgetUsd = nonNegativeNumber(input.budgetUsd, 0);
  const closeRate = clamp01(input.history.closeRate);
  const avgTicket = nonNegativeNumber(input.history.avgTicket, 0);
  const zips = input.targetZips.map(normalizeZip).filter((zip): zip is string => Boolean(zip));
  const yieldRow = CHANNEL_YIELD[input.channel];
  const zipFactor = Math.max(1, zips.length);
  const pace = capacityPace(input.history);
  const paceScale = pace.pace === "ramp_up" ? 1.12 : pace.pace === "throttle_down" ? 0.55 : 1;
  const projectedImpressions = Math.round(budgetUsd * yieldRow.impressionsPerUsd * zipFactor * paceScale);
  const projectedLeads = round(projectedImpressions * yieldRow.leadRate, 2);
  const bookedJobs = round(projectedLeads * closeRate, 2);
  const projectedRevenue = round(bookedJobs * avgTicket, 2);
  const netMargin = round(projectedRevenue * yieldRow.marginRate - budgetUsd, 2);
  const costPerBookedJob = bookedJobs > 0 ? round(budgetUsd / bookedJobs, 2) : null;
  const roi = budgetUsd > 0 ? round(netMargin / budgetUsd, 3) : null;
  return {
    mode: "shadow",
    speculative: true,
    executed: false,
    channel: input.channel,
    budgetUsd,
    targetZips: zips,
    season: input.season,
    offer: input.offer,
    projectedImpressions,
    projectedLeads,
    bookedJobs,
    costPerBookedJob,
    projectedRevenue,
    netMargin,
    roi,
    pace: pace.pace,
    paceReason: pace.reason
  };
}

export function evaluateExecuteGate(input: ExecuteGateInput): ExecuteGateDecision {
  const cap = input.maxDailySpendUsd == null ? null : finiteNumber(input.maxDailySpendUsd, Number.NaN);
  const budget = nonNegativeNumber(input.budgetUsd, 0);
  if (input.publicWorker || !input.localOnly) {
    return {
      executed: false,
      writeBack: "refused",
      reason: "Public Worker never executes campaigns. Local approval and a daily spend cap are required on the operator machine.",
      maxDailySpendUsd: Number.isFinite(cap) ? cap : null
    };
  }
  const approved = Boolean(input.approvalFlag) || (typeof input.approvalToken === "string" && input.approvalToken.trim().length >= 8);
  if (!approved) {
    return {
      executed: false,
      writeBack: "refused",
      reason: "Execute stays off until a local approval token or flag is provided.",
      maxDailySpendUsd: Number.isFinite(cap) ? cap : null
    };
  }
  if (cap == null || !Number.isFinite(cap) || cap <= 0) {
    return {
      executed: false,
      writeBack: "refused",
      reason: "A hard daily spend cap maxDailySpendUsd is required before any local execute.",
      maxDailySpendUsd: null
    };
  }
  if (budget > cap) {
    return {
      executed: false,
      writeBack: "refused",
      reason: "Campaign budget exceeds the local daily spend cap.",
      maxDailySpendUsd: cap
    };
  }
  return {
    executed: true,
    writeBack: "local-pack-approved",
    reason: "Local approval and daily spend cap accepted. Vendor write-back stays refused. The operator may use the generated pack.",
    maxDailySpendUsd: cap
  };
}

export function buildCampaignPack(promo: SeasonalPromoSuggestion | undefined, shadow: ShadowProjection): CampaignPack {
  const offer = promo?.offer ?? shadow.offer;
  const zips = shadow.targetZips;
  const audienceRows = zips.map((zip) => ({ zip, offer }));
  return {
    adCopy: [
      `${promo?.title ?? "Seasonal service offer"} — ${offer}. Sample Demo Data on the public Worker.`,
      `Book a ${shadow.season} visit in ${zips.join(", ") || "your service ZIPs"}.`
    ],
    targetZips: zips,
    audience: {
      google: audienceRows,
      meta: audienceRows,
      jobber: audienceRows,
      servicetitan: audienceRows
    },
    smsDraft: `Hi, this is a sample win-back: ${offer}. Reply STOP to opt out. Not sent from this Worker.`,
    emailDraft: `Subject: ${promo?.title ?? "Seasonal offer"}\n\n${offer}\n\nThis draft is not sent from the public Worker.`
  };
}

function optionFromPromo(promo: SeasonalPromoSuggestion): LatticeOption {
  return {
    id: promo.id,
    label: promo.title,
    score: promo.score,
    metrics: { trade: promo.trade, season: promo.season, skuCount: promo.tiedSkus.length },
    reasons: [promo.reason]
  };
}

export function recordGrowthLattice(args: {
  lattice?: DecisionLattice;
  timestampIso: string;
  actor: string;
  topSold: TopSoldItem[];
  promotions: SeasonalPromoSuggestion[];
  shadow: ShadowProjection;
  execute: ExecuteGateDecision;
  parentHashes?: string[];
}): DecisionLattice {
  let lattice = args.lattice ?? emptyDecisionLattice();
  const promoOptions = args.promotions.map(optionFromPromo);
  const chosenPromo = args.promotions[0];
  lattice = appendLatticeNode(lattice, {
    timestampIso: args.timestampIso,
    domain: "seasonal_promo",
    actor: args.actor,
    input: { topSold: args.topSold, season: chosenPromo?.season ?? null },
    originalOptions: promoOptions.length ? promoOptions : [{ id: "none", label: "No promo", score: 0, metrics: {}, reasons: ["No top-sold items"] }],
    chosenOptionId: chosenPromo?.id ?? "none",
    choice: chosenPromo?.title ?? "No seasonal promo",
    rationale: [
      "Rank shop-supplied line items by count, then revenue.",
      "Match the selected season to trade plays.",
      "Choose the highest scoring promo tied to top-sold items."
    ],
    parentHashes: args.parentHashes
  });
  const promoHash = lattice.entries.at(-1)!.entryHash;
  const paceOptions: LatticeOption[] = [
    { id: "ramp_up", label: "Ramp up", score: args.shadow.pace === "ramp_up" ? 1 : 0, metrics: { pace: "ramp_up" }, reasons: ["Open capacity"] },
    { id: "hold", label: "Hold", score: args.shadow.pace === "hold" ? 1 : 0, metrics: { pace: "hold" }, reasons: ["Balanced load"] },
    { id: "throttle_down", label: "Throttle down", score: args.shadow.pace === "throttle_down" ? 1 : 0, metrics: { pace: "throttle_down" }, reasons: ["Booked out"] }
  ];
  lattice = appendLatticeNode(lattice, {
    timestampIso: args.timestampIso,
    domain: "growth_shadow",
    actor: args.actor,
    input: args.shadow,
    originalOptions: paceOptions,
    chosenOptionId: args.shadow.pace,
    choice: `Shadow ${args.shadow.channel} ROI ${args.shadow.roi ?? "n/a"}`,
    rationale: [
      "Project impressions from channel yield, budget, ZIP count, and capacity pace.",
      "Convert impressions to leads, then booked jobs from the shop close rate.",
      "Tag the result mode shadow, speculative true, executed false."
    ],
    parentHashes: [promoHash]
  });
  const shadowHash = lattice.entries.at(-1)!.entryHash;
  lattice = appendLatticeNode(lattice, {
    timestampIso: args.timestampIso,
    domain: "growth_execute",
    actor: args.actor,
    input: args.execute,
    originalOptions: [
      { id: "refuse", label: "Refuse execute", score: args.execute.executed ? 0 : 1, metrics: { executed: false }, reasons: [args.execute.reason] },
      { id: "approve-local", label: "Approve local pack", score: args.execute.executed ? 1 : 0, metrics: { executed: args.execute.executed }, reasons: ["Requires local approval and spend cap"] }
    ],
    chosenOptionId: args.execute.executed ? "approve-local" : "refuse",
    choice: args.execute.executed ? "Local pack approved" : "Execute refused",
    rationale: [args.execute.reason, "Public Worker never executes.", `writeBack ${args.execute.writeBack}`],
    parentHashes: [shadowHash]
  });
  return lattice;
}

export const SAMPLE_GROWTH_LINES: SoldLineItem[] = [
  { sku: "CAP-455", name: "Capacitor 45/5", trade: "hvac", quantity: 6, revenue: 1680, clientId: "demo-client-north", zip: "60614", soldAt: "2026-06-12T15:00:00.000Z", season: "summer" },
  { sku: "CAP-455", name: "Capacitor 45/5", trade: "hvac", quantity: 3, revenue: 840, clientId: "demo-client-north", zip: "60614", soldAt: "2026-07-02T15:00:00.000Z", season: "summer" },
  { sku: "CONT-40", name: "Contactor 40A", trade: "hvac", quantity: 4, revenue: 1120, clientId: "demo-client-lake", zip: "60657", soldAt: "2026-04-18T15:00:00.000Z", season: "spring" },
  { sku: "TUNE-AC", name: "AC tune-up", trade: "hvac", quantity: 8, revenue: 1512, clientId: "demo-client-west", zip: "60622", soldAt: "2026-04-09T15:00:00.000Z", season: "spring" },
  { sku: "TUNE-AC", name: "AC tune-up", trade: "hvac", quantity: 2, revenue: 378, clientId: "demo-client-north", zip: "60614", soldAt: "2026-05-21T15:00:00.000Z", season: "spring" },
  { sku: "IAQ-FILTER", name: "IAQ filter bundle", trade: "hvac", quantity: 5, revenue: 745, clientId: "demo-client-south", zip: "60637", soldAt: "2026-07-19T15:00:00.000Z", season: "summer" },
  { sku: "DRAIN-CLR", name: "Condensate drain clear", trade: "hvac", quantity: 4, revenue: 620, clientId: "demo-client-east", zip: "60607", soldAt: "2026-08-03T15:00:00.000Z", season: "summer" },
  { sku: "TUNE-HT", name: "Heating tune-up", trade: "hvac", quantity: 7, revenue: 1365, clientId: "demo-client-north", zip: "60614", soldAt: "2026-10-11T15:00:00.000Z", season: "fall" },
  { sku: "FURN-SAFE", name: "Furnace safety inspection", trade: "hvac", quantity: 5, revenue: 975, clientId: "demo-client-loop", zip: "60601", soldAt: "2026-10-28T15:00:00.000Z", season: "fall" },
  { sku: "PIPE-INS", name: "Pipe insulation", trade: "plumbing", quantity: 6, revenue: 1140, clientId: "demo-client-east", zip: "60607", soldAt: "2026-12-04T15:00:00.000Z", season: "winter" },
  { sku: "FREEZE-KIT", name: "Freeze prevention kit", trade: "plumbing", quantity: 4, revenue: 880, clientId: "demo-client-west", zip: "60622", soldAt: "2026-01-16T15:00:00.000Z", season: "winter" },
  { sku: "TRAP-150", name: "1.5 in trap", trade: "plumbing", quantity: 3, revenue: 420, clientId: "demo-client-east", zip: "60607", soldAt: "2026-03-08T15:00:00.000Z", season: "spring" },
  { sku: "BRK-20", name: "20A breaker", trade: "electrical", quantity: 5, revenue: 790, clientId: "demo-client-south", zip: "60637", soldAt: "2026-11-06T15:00:00.000Z", season: "fall" },
  { sku: "PANEL-CHK", name: "Panel safety check", trade: "electrical", quantity: 4, revenue: 1280, clientId: "demo-client-loop", zip: "60601", soldAt: "2026-12-09T15:00:00.000Z", season: "winter" },
  { sku: "BACKUP-HT", name: "Backup heat readiness", trade: "electrical", quantity: 3, revenue: 960, clientId: "demo-client-lake", zip: "60657", soldAt: "2026-01-22T15:00:00.000Z", season: "winter" },
  { sku: "CABLE-100", name: "100 ft cable", trade: "sewer", quantity: 2, revenue: 1780, clientId: "demo-client-west", zip: "60622", soldAt: "2026-09-14T15:00:00.000Z", season: "fall" }
];

export const SAMPLE_GROWTH_HISTORY: ShopGrowthHistory = {
  closeRate: 0.42,
  avgTicket: 385,
  truckUtilization: 0.58,
  openBays: 2,
  bookedOut: false
};

export function buildGrowthBoard(options?: {
  lines?: readonly SoldLineItem[];
  season?: Season;
  campaign?: Partial<ShadowCampaignInput>;
  execute?: Partial<ExecuteGateInput>;
  timestampIso?: string;
  dataLabel?: "sample-demo" | "local-shop";
  parentHashes?: string[];
}): GrowthBoard {
  const season = options?.season ?? "winter";
  const lines = options?.lines ?? SAMPLE_GROWTH_LINES;
  const topSold = analyzeTopSold(lines);
  const promotions = suggestSeasonalPromos(topSold, season);
  const history = options?.campaign?.history ?? SAMPLE_GROWTH_HISTORY;
  const shadow = simulateShadowCampaign({
    channel: parseChannel(options?.campaign?.channel ?? "google_lsa"),
    budgetUsd: nonNegativeNumber(options?.campaign?.budgetUsd ?? 450, 450),
    targetZips: options?.campaign?.targetZips ?? ["60614", "60622", "60657"],
    season,
    offer: options?.campaign?.offer ?? promotions[0]?.offer ?? "Seasonal service visit",
    history
  });
  const execute = evaluateExecuteGate({
    localOnly: options?.execute?.localOnly ?? false,
    publicWorker: options?.execute?.publicWorker ?? true,
    approvalToken: options?.execute?.approvalToken,
    approvalFlag: options?.execute?.approvalFlag,
    maxDailySpendUsd: options?.execute?.maxDailySpendUsd,
    budgetUsd: shadow.budgetUsd
  });
  const timestampIso = options?.timestampIso ?? "2026-12-19T15:00:00.000Z";
  const lattice = recordGrowthLattice({
    timestampIso,
    actor: "growth-engine",
    topSold,
    promotions,
    shadow,
    execute,
    parentHashes: options?.parentHashes
  });
  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    banner: "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)",
    dataLabel: options?.dataLabel ?? "sample-demo",
    live_backends: false,
    tenant_data: false,
    pilot_started: false,
    field_claim: false,
    pages: "off",
    servicetitan_write: false,
    probooks_write: false,
    season,
    topSold,
    promotions,
    shadow,
    execute,
    campaignPack: buildCampaignPack(promotions[0], shadow),
    lattice
  };
}

export function growthInputHash(board: GrowthBoard): string {
  return sha256Canonical({ season: board.season, topSold: board.topSold.map((row) => row.sku) });
}
