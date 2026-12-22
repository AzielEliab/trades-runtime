/**
 * Growth, promotion, and ads engine.
 * Top-sold ranking, season-aware promo suggestions, shadow counterfactuals,
 * capacity-aware pacing, ad-performance monitoring, and an approval-gated
 * execute path that stays off by default.
 * Deterministic math lives here. Public Worker never executes a campaign.
 *
 * Channel CPL and booked-rate figures are HVAC / plumbing / electrical
 * baseline priors until shop-observed ad logs override them.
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
export type CalibrationSource = "prior_only" | "blended" | "shop_observed";
export type CampaignHealth = "outperforming" | "on_target" | "underperforming" | "insufficient_data";
export type CampaignAdvice = "scale_up" | "keep" | "tighten_targeting" | "pause_review";

/** Shrinkage prior weight in leads. weight = observedLeads / (observedLeads + PRIOR_LEAD_WEIGHT). */
export const PRIOR_LEAD_WEIGHT = 12;
/** Observed-lead count at which calibration is labeled shop_observed. */
export const SHOP_OBSERVED_LEAD_MIN = 36;
/** Campaigns below this lead count stay insufficient_data. */
export const MONITOR_MIN_LEADS = 3;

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

export interface ChannelBaselinePrior {
  channel: AdChannel;
  cplUsd: number;
  closeRate: number;
  marginRate: number;
  impressionsPerLead: number;
  source: "baseline_prior";
  note: string;
}

export interface AdPerformanceLog {
  campaignId: string;
  name: string;
  channel: AdChannel;
  spendUsd: number;
  impressions: number;
  leads: number;
  bookedJobs: number;
  revenueUsd: number;
  periodStartIso: string;
  periodEndIso: string;
  active: boolean;
}

export interface ChannelCalibration {
  channel: AdChannel;
  calibrationSource: CalibrationSource;
  observedCampaigns: number;
  observedSpendUsd: number;
  observedLeads: number;
  observedBookedJobs: number;
  baselineCplUsd: number;
  observedCplUsd: number | null;
  calibratedCplUsd: number;
  baselineCloseRate: number;
  observedCloseRate: number | null;
  calibratedCloseRate: number;
  baselineAvgTicketUsd: number;
  observedAvgTicketUsd: number | null;
  calibratedAvgTicketUsd: number;
  cplDriftPct: number;
  shrinkageWeight: number;
  priorLeadWeight: number;
  priorNote: string;
}

export interface CampaignMonitorRow {
  campaignId: string;
  name: string;
  channel: AdChannel;
  spendUsd: number;
  leads: number;
  bookedJobs: number;
  revenueUsd: number;
  actualCplUsd: number | null;
  actualCostPerBookedJobUsd: number | null;
  actualRoas: number | null;
  status: CampaignHealth;
  recommendedAction: CampaignAdvice;
  advisoryOnly: true;
  autoExecute: false;
}

export interface ShadowCampaignInput {
  channel: AdChannel;
  budgetUsd: number;
  targetZips: string[];
  season: Season;
  offer: string;
  history: ShopGrowthHistory;
  calibration?: ChannelCalibration;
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
  cplUsd: number;
  closeRate: number;
  avgTicketUsd: number;
  calibrationSource: CalibrationSource;
  priorNote: string;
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
  channelCalibration: ChannelCalibration[];
  adMonitor: CampaignMonitorRow[];
  priorsNote: string;
  lattice: DecisionLattice;
}

/**
 * Realistic HVAC / plumbing / electrical baseline priors.
 * These stay labeled baseline_prior until shop observations override them.
 *
 * google_lsa $50/lead and 42% booked → ~$119 per booked job.
 * A $450 LSA shadow budget therefore projects ~9 leads and ~3.8 booked jobs.
 */
export const CHANNEL_BASELINE_PRIORS: Record<AdChannel, ChannelBaselinePrior> = {
  google_lsa: {
    channel: "google_lsa",
    cplUsd: 50,
    closeRate: 0.42,
    marginRate: 0.38,
    impressionsPerLead: 40,
    source: "baseline_prior",
    note: "Baseline HVAC/plumbing/electrical Google LSA prior: ~$50/lead, ~42% booked (~$119/booked job)."
  },
  meta_local: {
    channel: "meta_local",
    cplUsd: 38,
    closeRate: 0.28,
    marginRate: 0.34,
    impressionsPerLead: 55,
    source: "baseline_prior",
    note: "Baseline local Meta prior: ~$38/lead, ~28% booked."
  },
  nextdoor: {
    channel: "nextdoor",
    cplUsd: 32,
    closeRate: 0.32,
    marginRate: 0.36,
    impressionsPerLead: 45,
    source: "baseline_prior",
    note: "Baseline Nextdoor prior: ~$32/lead, ~32% booked."
  },
  sms_winback: {
    channel: "sms_winback",
    cplUsd: 4,
    closeRate: 0.35,
    marginRate: 0.48,
    impressionsPerLead: 1,
    source: "baseline_prior",
    note: "Baseline SMS win-back prior for existing customers: ~$4/lead, ~35% booked."
  },
  direct_mail: {
    channel: "direct_mail",
    cplUsd: 60,
    closeRate: 0.3,
    marginRate: 0.32,
    impressionsPerLead: 8,
    source: "baseline_prior",
    note: "Baseline direct-mail prior: ~$60/lead, ~30% booked."
  },
  unclosed_quotes: {
    channel: "unclosed_quotes",
    cplUsd: 2,
    closeRate: 0.25,
    marginRate: 0.5,
    impressionsPerLead: 1,
    source: "baseline_prior",
    note: "Baseline unclosed-quote follow-up prior: ~$2/lead on warm estimates, ~25% booked."
  }
};

export const PRIORS_NOTE =
  "Channel CPL and booked rates are HVAC / plumbing / electrical baseline priors until shop-observed ad logs override them.";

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
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function clamp01(value: number): number {
  const n = finiteNumber(value, 0);
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/** Finite and strictly greater than zero. NaN, Infinity, and non-positive values fail. */
export function positiveFinite(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function safeDivide(numerator: unknown, denominator: unknown): number | null {
  const num = finiteNumber(numerator, Number.NaN);
  const den = positiveFinite(denominator);
  if (!Number.isFinite(num) || den == null) return null;
  const result = num / den;
  return Number.isFinite(result) ? result : null;
}

function normalizeZip(zip: string): string | null {
  const digits = String(zip ?? "").replace(/\D/g, "").slice(0, 5);
  return digits.length === 5 ? digits : null;
}

function sanitizeHistory(history: ShopGrowthHistory | undefined): ShopGrowthHistory {
  return {
    closeRate: clamp01(history?.closeRate ?? 0),
    avgTicket: nonNegativeNumber(history?.avgTicket, 0),
    truckUtilization: clamp01(history?.truckUtilization ?? 0),
    openBays: nonNegativeNumber(history?.openBays, 0),
    bookedOut: Boolean(history?.bookedOut)
  };
}

export function parseAdPerformanceLogs(value: unknown): AdPerformanceLog[] {
  const rows = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { adPerformanceLogs?: unknown }).adPerformanceLogs)
      ? (value as { adPerformanceLogs: unknown[] }).adPerformanceLogs
      : value && typeof value === "object" && Array.isArray((value as { logs?: unknown }).logs)
        ? (value as { logs: unknown[] }).logs
        : [];
  const parsed: AdPerformanceLog[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const rec = row as Record<string, unknown>;
    const campaignId = typeof rec.campaignId === "string" ? rec.campaignId.trim() : "";
    if (!campaignId) continue;
    const leads = nonNegativeNumber(rec.leads, 0);
    const bookedJobs = Math.min(leads, nonNegativeNumber(rec.bookedJobs, 0));
    parsed.push({
      campaignId,
      name: typeof rec.name === "string" && rec.name.trim() ? rec.name.trim() : campaignId,
      channel: parseChannel(rec.channel),
      spendUsd: nonNegativeNumber(rec.spendUsd, 0),
      impressions: nonNegativeNumber(rec.impressions, 0),
      leads,
      bookedJobs,
      revenueUsd: nonNegativeNumber(rec.revenueUsd, 0),
      periodStartIso: typeof rec.periodStartIso === "string" ? rec.periodStartIso : "",
      periodEndIso: typeof rec.periodEndIso === "string" ? rec.periodEndIso : "",
      active: rec.active !== false
    });
  }
  return parsed;
}

export function calibrationSourceForLeads(observedLeads: number): CalibrationSource {
  const leads = nonNegativeNumber(observedLeads, 0);
  if (leads <= 0) return "prior_only";
  if (leads >= SHOP_OBSERVED_LEAD_MIN) return "shop_observed";
  return "blended";
}

export function shrinkageWeight(observedLeads: number, priorLeadWeight = PRIOR_LEAD_WEIGHT): number {
  const leads = nonNegativeNumber(observedLeads, 0);
  const prior = positiveFinite(priorLeadWeight) ?? PRIOR_LEAD_WEIGHT;
  const denom = leads + prior;
  if (denom <= 0) return 0;
  return leads / denom;
}

function blend(prior: number, observed: number | null, weight: number): number {
  if (observed == null || !Number.isFinite(observed)) return prior;
  const w = clamp01(weight);
  return (1 - w) * prior + w * observed;
}

export function calibrateChannels(
  logs: readonly AdPerformanceLog[],
  history: ShopGrowthHistory = SAMPLE_GROWTH_HISTORY
): ChannelCalibration[] {
  const shop = sanitizeHistory(history);
  const clean = parseAdPerformanceLogs(logs);
  return AD_CHANNELS.map((channel) => {
    const prior = CHANNEL_BASELINE_PRIORS[channel];
    const rows = clean.filter((row) => row.channel === channel);
    const observedSpendUsd = round(rows.reduce((sum, row) => sum + row.spendUsd, 0));
    const observedLeads = round(rows.reduce((sum, row) => sum + row.leads, 0), 4);
    const observedBookedJobs = round(rows.reduce((sum, row) => sum + row.bookedJobs, 0), 4);
    const observedRevenue = rows.reduce((sum, row) => sum + row.revenueUsd, 0);
    const observedCplUsd = safeDivide(observedSpendUsd, observedLeads);
    const observedCloseRate = safeDivide(observedBookedJobs, observedLeads);
    const observedAvgTicketUsd = safeDivide(observedRevenue, observedBookedJobs);
    const weight = shrinkageWeight(observedLeads);
    const source = calibrationSourceForLeads(observedLeads);
    const calibratedCplUsd = round(blend(prior.cplUsd, observedCplUsd, weight), 4);
    const calibratedCloseRate = round(blend(prior.closeRate, observedCloseRate, weight), 4);
    const baselineAvgTicketUsd = shop.avgTicket;
    const calibratedAvgTicketUsd = round(blend(baselineAvgTicketUsd, observedAvgTicketUsd, weight), 4);
    const drift = safeDivide(calibratedCplUsd - prior.cplUsd, prior.cplUsd);
    return {
      channel,
      calibrationSource: source,
      observedCampaigns: rows.length,
      observedSpendUsd,
      observedLeads,
      observedBookedJobs,
      baselineCplUsd: prior.cplUsd,
      observedCplUsd: observedCplUsd == null ? null : round(observedCplUsd, 4),
      calibratedCplUsd,
      baselineCloseRate: prior.closeRate,
      observedCloseRate: observedCloseRate == null ? null : round(observedCloseRate, 4),
      calibratedCloseRate,
      baselineAvgTicketUsd,
      observedAvgTicketUsd: observedAvgTicketUsd == null ? null : round(observedAvgTicketUsd, 4),
      calibratedAvgTicketUsd,
      cplDriftPct: drift == null ? 0 : round(drift * 100, 2),
      shrinkageWeight: round(weight, 4),
      priorLeadWeight: PRIOR_LEAD_WEIGHT,
      priorNote: prior.note
    };
  });
}

export function classifyCampaignHealth(args: {
  leads: number;
  spendUsd: number;
  actualCplUsd: number | null;
  actualRoas: number | null;
  calibratedCplUsd: number;
}): { status: CampaignHealth; recommendedAction: CampaignAdvice } {
  const leads = nonNegativeNumber(args.leads, 0);
  const spend = nonNegativeNumber(args.spendUsd, 0);
  const calibratedCpl = positiveFinite(args.calibratedCplUsd);
  if (leads < MONITOR_MIN_LEADS || spend <= 0 || calibratedCpl == null) {
    return { status: "insufficient_data", recommendedAction: "keep" };
  }
  const cpl = args.actualCplUsd;
  const roas = args.actualRoas;
  const cplRatio = cpl == null ? null : safeDivide(cpl, calibratedCpl);
  const cheap = cplRatio != null && cplRatio <= 0.85;
  const expensive = cplRatio != null && cplRatio >= 1.2;
  const weakRoas = roas != null && roas < 1;
  const strongRoas = roas == null || roas >= 1.5;
  if (cheap && strongRoas) {
    return { status: "outperforming", recommendedAction: "scale_up" };
  }
  if (expensive || weakRoas) {
    const severe = (cplRatio != null && cplRatio >= 1.5) || (roas != null && roas < 0.75);
    return { status: "underperforming", recommendedAction: severe ? "pause_review" : "tighten_targeting" };
  }
  return { status: "on_target", recommendedAction: "keep" };
}

export function monitorCampaigns(
  logs: readonly AdPerformanceLog[],
  calibration: readonly ChannelCalibration[]
): CampaignMonitorRow[] {
  const byChannel = new Map(calibration.map((row) => [row.channel, row]));
  return parseAdPerformanceLogs(logs).map((row) => {
    const actualCplUsd = safeDivide(row.spendUsd, row.leads);
    const actualCostPerBookedJobUsd = safeDivide(row.spendUsd, row.bookedJobs);
    const actualRoas = safeDivide(row.revenueUsd, row.spendUsd);
    const calibrated = byChannel.get(row.channel) ?? calibrateChannels([]).find((item) => item.channel === row.channel)!;
    const health = classifyCampaignHealth({
      leads: row.leads,
      spendUsd: row.spendUsd,
      actualCplUsd,
      actualRoas,
      calibratedCplUsd: calibrated.calibratedCplUsd
    });
    return {
      campaignId: row.campaignId,
      name: row.name,
      channel: row.channel,
      spendUsd: row.spendUsd,
      leads: row.leads,
      bookedJobs: row.bookedJobs,
      revenueUsd: row.revenueUsd,
      actualCplUsd: actualCplUsd == null ? null : round(actualCplUsd, 4),
      actualCostPerBookedJobUsd: actualCostPerBookedJobUsd == null ? null : round(actualCostPerBookedJobUsd, 4),
      actualRoas: actualRoas == null ? null : round(actualRoas, 4),
      status: health.status,
      recommendedAction: health.recommendedAction,
      advisoryOnly: true,
      autoExecute: false
    };
  });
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
  const shop = sanitizeHistory(history);
  if (shop.bookedOut || shop.truckUtilization >= 0.9) {
    return { pace: "throttle_down", reason: "Trucks are booked out or utilization is at least 90%. Hold new demand until capacity opens." };
  }
  if (shop.truckUtilization <= 0.65 || shop.openBays >= 2) {
    return { pace: "ramp_up", reason: "Bays are open and truck utilization is at or below 65%. Demand can ramp." };
  }
  return { pace: "hold", reason: "Dispatch load is balanced. Keep the current spend." };
}

export function simulateShadowCampaign(input: ShadowCampaignInput): ShadowProjection {
  const budgetUsd = nonNegativeNumber(input.budgetUsd, 0);
  const history = sanitizeHistory(input.history);
  const zips = (input.targetZips ?? []).map(normalizeZip).filter((zip): zip is string => Boolean(zip));
  const prior = CHANNEL_BASELINE_PRIORS[parseChannel(input.channel)];
  const calibration = input.calibration;
  const cplUsd = positiveFinite(calibration?.calibratedCplUsd) ?? prior.cplUsd;
  const closeRate = clamp01(calibration?.calibratedCloseRate ?? prior.closeRate);
  const avgTicketUsd = nonNegativeNumber(calibration?.calibratedAvgTicketUsd ?? history.avgTicket, history.avgTicket);
  const pace = capacityPace(history);
  const projectedLeads = budgetUsd > 0 ? round(budgetUsd / cplUsd, 2) : 0;
  const projectedImpressions = Math.round(projectedLeads * prior.impressionsPerLead);
  const bookedJobs = round(projectedLeads * closeRate, 2);
  const projectedRevenue = round(bookedJobs * avgTicketUsd, 2);
  const netMargin = round(projectedRevenue * prior.marginRate - budgetUsd, 2);
  const costPerBookedJob = safeDivide(budgetUsd, bookedJobs);
  const roi = budgetUsd > 0 ? round(netMargin / budgetUsd, 3) : null;
  return {
    mode: "shadow",
    speculative: true,
    executed: false,
    channel: prior.channel,
    budgetUsd,
    targetZips: zips,
    season: input.season,
    offer: input.offer,
    cplUsd: round(cplUsd, 4),
    closeRate: round(closeRate, 4),
    avgTicketUsd: round(avgTicketUsd, 2),
    calibrationSource: calibration?.calibrationSource ?? "prior_only",
    priorNote: PRIORS_NOTE,
    projectedImpressions,
    projectedLeads,
    bookedJobs,
    costPerBookedJob: costPerBookedJob == null ? null : round(costPerBookedJob, 2),
    projectedRevenue,
    netMargin,
    roi: roi == null || !Number.isFinite(roi) ? null : roi,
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

function calibrationAdjusted(row: ChannelCalibration): boolean {
  if (row.calibrationSource === "prior_only") return false;
  const cplChanged = Math.abs(row.calibratedCplUsd - row.baselineCplUsd) > 0.0001;
  const closeChanged = Math.abs(row.calibratedCloseRate - row.baselineCloseRate) > 0.0001;
  return cplChanged || closeChanged || row.observedLeads > 0;
}

export function recordAdCalibrationLattice(args: {
  lattice: DecisionLattice;
  timestampIso: string;
  actor: string;
  calibration: readonly ChannelCalibration[];
  parentHashes?: string[];
}): DecisionLattice {
  let lattice = args.lattice;
  let parents = [...(args.parentHashes ?? [])];
  for (const row of args.calibration) {
    if (!calibrationAdjusted(row)) continue;
    const options: LatticeOption[] = [
      {
        id: "baseline_prior",
        label: "Baseline prior",
        score: row.calibrationSource === "prior_only" ? 1 : 0,
        metrics: { cplUsd: row.baselineCplUsd, closeRate: row.baselineCloseRate, avgTicketUsd: row.baselineAvgTicketUsd },
        reasons: [CHANNEL_BASELINE_PRIORS[row.channel].note]
      },
      {
        id: "shop_observed_raw",
        label: "Shop observed raw",
        score: row.calibrationSource === "shop_observed" ? 1 : 0,
        metrics: {
          cplUsd: row.observedCplUsd,
          closeRate: row.observedCloseRate,
          avgTicketUsd: row.observedAvgTicketUsd,
          observedLeads: row.observedLeads
        },
        reasons: [`Raw shop CPL ${row.observedCplUsd ?? "n/a"} from ${row.observedLeads} leads.`]
      },
      {
        id: "blended_calibrated",
        label: "Blended calibrated",
        score: 1,
        metrics: {
          cplUsd: row.calibratedCplUsd,
          closeRate: row.calibratedCloseRate,
          avgTicketUsd: row.calibratedAvgTicketUsd,
          shrinkageWeight: row.shrinkageWeight
        },
        reasons: [`Shrinkage weight ${row.shrinkageWeight} with priorLeadWeight ${row.priorLeadWeight}.`]
      }
    ];
    lattice = appendLatticeNode(lattice, {
      timestampIso: args.timestampIso,
      domain: "ad_calibration",
      actor: args.actor,
      input: row,
      originalOptions: options,
      chosenOptionId: "blended_calibrated",
      choice: `${row.channel} calibrated CPL $${row.calibratedCplUsd} close ${row.calibratedCloseRate} (${row.calibrationSource})`,
      rationale: [
        `Observed ${row.observedLeads} leads across ${row.observedCampaigns} campaigns.`,
        `Shrinkage weight = ${row.observedLeads} / (${row.observedLeads} + ${row.priorLeadWeight}) = ${row.shrinkageWeight}.`,
        `calibrationSource ${row.calibrationSource}. CPL drift ${row.cplDriftPct}%.`,
        "Calibrated rates feed later shadow counterfactuals. Recommendations stay advisory."
      ],
      parentHashes: parents
    });
    parents = [lattice.entries.at(-1)!.entryHash];
  }
  return lattice;
}

export function recordGrowthLattice(args: {
  lattice?: DecisionLattice;
  timestampIso: string;
  actor: string;
  topSold: TopSoldItem[];
  promotions: SeasonalPromoSuggestion[];
  shadow: ShadowProjection;
  execute: ExecuteGateDecision;
  calibration?: readonly ChannelCalibration[];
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
  lattice = recordAdCalibrationLattice({
    lattice,
    timestampIso: args.timestampIso,
    actor: args.actor,
    calibration: args.calibration ?? [],
    parentHashes: [promoHash]
  });
  const calibrationHash = lattice.entries.at(-1)!.entryHash;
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
      `Project leads from budget / calibrated CPL $${args.shadow.cplUsd} (${args.shadow.calibrationSource}).`,
      `Convert leads to booked jobs with close rate ${args.shadow.closeRate}.`,
      "Tag the result mode shadow, speculative true, executed false."
    ],
    parentHashes: [calibrationHash]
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

/**
 * Invented sample campaign logs for the public Worker.
 * Figures are Sample Demo Data, not a live ad account.
 *
 * google_lsa: 36 leads → shop_observed, CPL near $50 → on_target
 * meta_local: 14 leads → blended, cheaper CPL → outperforming
 * nextdoor: 1 lead → blended calibration, campaign insufficient_data
 * direct_mail: 8 leads, expensive CPL and weak ROAS → underperforming
 * sms_winback: 16 leads, cheaper CPL → outperforming
 * unclosed_quotes: 10 leads, CPL near $2 → on_target
 */
export const SAMPLE_AD_PERFORMANCE_LOGS: AdPerformanceLog[] = [
  {
    campaignId: "demo-lsa-winter",
    name: "Sample LSA freeze-prevention",
    channel: "google_lsa",
    spendUsd: 1800,
    impressions: 42000,
    leads: 36,
    bookedJobs: 15,
    revenueUsd: 5775,
    periodStartIso: "2026-11-01T00:00:00.000Z",
    periodEndIso: "2026-12-15T00:00:00.000Z",
    active: true
  },
  {
    campaignId: "demo-meta-spring",
    name: "Sample Meta local tune-up",
    channel: "meta_local",
    spendUsd: 336,
    impressions: 18000,
    leads: 14,
    bookedJobs: 5,
    revenueUsd: 2100,
    periodStartIso: "2026-04-01T00:00:00.000Z",
    periodEndIso: "2026-04-30T00:00:00.000Z",
    active: true
  },
  {
    campaignId: "demo-nextdoor-test",
    name: "Sample Nextdoor ZIP test",
    channel: "nextdoor",
    spendUsd: 64,
    impressions: 900,
    leads: 1,
    bookedJobs: 0,
    revenueUsd: 0,
    periodStartIso: "2026-12-01T00:00:00.000Z",
    periodEndIso: "2026-12-07T00:00:00.000Z",
    active: true
  },
  {
    campaignId: "demo-mail-fall",
    name: "Sample fall postcard drop",
    channel: "direct_mail",
    spendUsd: 720,
    impressions: 4000,
    leads: 8,
    bookedJobs: 1,
    revenueUsd: 385,
    periodStartIso: "2026-10-01T00:00:00.000Z",
    periodEndIso: "2026-10-31T00:00:00.000Z",
    active: true
  },
  {
    campaignId: "demo-sms-winback",
    name: "Sample SMS win-back",
    channel: "sms_winback",
    spendUsd: 40,
    impressions: 220,
    leads: 16,
    bookedJobs: 7,
    revenueUsd: 2800,
    periodStartIso: "2026-11-10T00:00:00.000Z",
    periodEndIso: "2026-12-10T00:00:00.000Z",
    active: true
  },
  {
    campaignId: "demo-quotes",
    name: "Sample unclosed-quote follow-up",
    channel: "unclosed_quotes",
    spendUsd: 20,
    impressions: 40,
    leads: 10,
    bookedJobs: 3,
    revenueUsd: 1155,
    periodStartIso: "2026-12-01T00:00:00.000Z",
    periodEndIso: "2026-12-18T00:00:00.000Z",
    active: true
  }
];

export function buildGrowthBoard(options?: {
  lines?: readonly SoldLineItem[];
  season?: Season;
  campaign?: Partial<ShadowCampaignInput>;
  execute?: Partial<ExecuteGateInput>;
  timestampIso?: string;
  dataLabel?: "sample-demo" | "local-shop";
  parentHashes?: string[];
  adPerformanceLogs?: readonly AdPerformanceLog[] | unknown;
}): GrowthBoard {
  const season = options?.season ?? "winter";
  const dataLabel = options?.dataLabel ?? "sample-demo";
  const lines = options?.lines ?? SAMPLE_GROWTH_LINES;
  const topSold = analyzeTopSold(lines);
  const promotions = suggestSeasonalPromos(topSold, season);
  const history = sanitizeHistory(options?.campaign?.history ?? SAMPLE_GROWTH_HISTORY);
  const logs = options?.adPerformanceLogs !== undefined
    ? parseAdPerformanceLogs(options.adPerformanceLogs)
    : dataLabel === "sample-demo"
      ? SAMPLE_AD_PERFORMANCE_LOGS
      : [];
  const channelCalibration = calibrateChannels(logs, history);
  const adMonitor = monitorCampaigns(logs, channelCalibration);
  const channel = parseChannel(options?.campaign?.channel ?? "google_lsa");
  const calibration = channelCalibration.find((row) => row.channel === channel);
  const shadow = simulateShadowCampaign({
    channel,
    budgetUsd: options?.campaign?.budgetUsd ?? 450,
    targetZips: options?.campaign?.targetZips ?? ["60614", "60622", "60657"],
    season,
    offer: options?.campaign?.offer ?? promotions[0]?.offer ?? "Seasonal service visit",
    history,
    calibration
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
    calibration: channelCalibration,
    parentHashes: options?.parentHashes
  });
  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    banner: "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)",
    dataLabel,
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
    channelCalibration,
    adMonitor,
    priorsNote: PRIORS_NOTE,
    lattice
  };
}

export function growthInputHash(board: GrowthBoard): string {
  return sha256Canonical({ season: board.season, topSold: board.topSold.map((row) => row.sku) });
}
