/**
 * Revenue goals for five horizons. Targets and actuals are shop-supplied.
 * Pace uses elapsed UTC time in the period. Revenue is not a skill score.
 */

export const REVENUE_HORIZONS = ["daily", "weekly", "monthly", "quarterly", "annual"] as const;
export type RevenueHorizon = (typeof REVENUE_HORIZONS)[number];

export interface RevenueEntry {
  at: string;
  amount: number;
  trade: string;
  technicianId: string;
  technicianName: string;
}

export interface RevenueTarget {
  horizon: RevenueHorizon;
  amount: number;
}

export type PaceStatus = "on_track" | "behind" | "no_target";

export interface RevenueSlice {
  key: string;
  label: string;
  actual: number;
  sharePct: number | null;
}

export interface HorizonProgress {
  horizon: RevenueHorizon;
  periodStart: string;
  periodEnd: string;
  elapsedFraction: number;
  target: number;
  actual: number;
  percentToGoal: number | null;
  variance: number;
  expectedPace: number;
  paceVariance: number;
  status: PaceStatus;
  byTrade: RevenueSlice[];
  byTechnician: RevenueSlice[];
}

export interface RevenueBoard {
  asOf: string;
  horizons: HorizonProgress[];
  note: string;
  notASkillScore: true;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function periodBounds(horizon: RevenueHorizon, nowMs: number): { start: number; end: number } {
  const date = new Date(nowMs);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  if (horizon === "daily") {
    const start = Date.UTC(year, month, day);
    return { start, end: start + 86_400_000 };
  }
  if (horizon === "weekly") {
    const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
    const mondayOffset = (weekday + 6) % 7;
    const start = Date.UTC(year, month, day) - mondayOffset * 86_400_000;
    return { start, end: start + 7 * 86_400_000 };
  }
  if (horizon === "monthly") return { start: Date.UTC(year, month, 1), end: Date.UTC(year, month + 1, 1) };
  if (horizon === "quarterly") {
    const quarterMonth = Math.floor(month / 3) * 3;
    return { start: Date.UTC(year, quarterMonth, 1), end: Date.UTC(year, quarterMonth + 3, 1) };
  }
  return { start: Date.UTC(year, 0, 1), end: Date.UTC(year + 1, 0, 1) };
}

function slices(entries: RevenueEntry[], actual: number, keyOf: (entry: RevenueEntry) => string, labelOf: (entry: RevenueEntry) => string): RevenueSlice[] {
  const totals = new Map<string, { label: string; actual: number }>();
  for (const entry of entries) {
    const key = keyOf(entry);
    const current = totals.get(key) ?? { label: labelOf(entry), actual: 0 };
    current.actual = round(current.actual + finiteAmount(entry.amount), 2);
    totals.set(key, current);
  }
  return [...totals.entries()]
    .map(([key, row]) => ({
      key,
      label: row.label,
      actual: row.actual,
      sharePct: actual === 0 ? null : round((row.actual / actual) * 100, 1)
    }))
    .sort((a, b) => b.actual - a.actual || a.label.localeCompare(b.label));
}

function finiteAmount(amount: number): number {
  return Number.isFinite(amount) ? amount : 0;
}

export function progressHorizon(horizon: RevenueHorizon, target: number, entries: readonly RevenueEntry[], nowIso: string): HorizonProgress {
  const parsedNow = Date.parse(nowIso);
  const safeNowMs = Number.isFinite(parsedNow) ? parsedNow : 0;
  const bounds = periodBounds(horizon, safeNowMs);
  const elapsedFraction = round(Math.min(1, Math.max(0, (safeNowMs - bounds.start) / (bounds.end - bounds.start))), 4);
  const inPeriod = entries.filter((entry) => {
    const at = Date.parse(entry.at);
    return Number.isFinite(at) && at >= bounds.start && at < bounds.end;
  });
  const actual = round(inPeriod.reduce((sum, entry) => sum + finiteAmount(entry.amount), 0), 2);
  const safeTarget = Number.isFinite(target) ? round(Math.max(0, target), 2) : 0;
  const expectedPace = round(safeTarget * elapsedFraction, 2);
  const status: PaceStatus = safeTarget <= 0 ? "no_target" : actual + 0.001 >= expectedPace ? "on_track" : "behind";
  return {
    horizon,
    periodStart: new Date(bounds.start).toISOString(),
    periodEnd: new Date(bounds.end).toISOString(),
    elapsedFraction,
    target: safeTarget,
    actual,
    percentToGoal: safeTarget <= 0 ? null : round((actual / safeTarget) * 100, 1),
    variance: round(actual - safeTarget, 2),
    expectedPace,
    paceVariance: round(actual - expectedPace, 2),
    status,
    byTrade: slices(inPeriod, actual, (entry) => entry.trade || "unspecified", (entry) => entry.trade || "unspecified"),
    byTechnician: slices(inPeriod, actual, (entry) => entry.technicianId || entry.technicianName, (entry) => entry.technicianName || entry.technicianId)
  };
}

export function buildRevenueBoard(targets: readonly RevenueTarget[], entries: readonly RevenueEntry[], nowIso: string): RevenueBoard {
  const byHorizon = new Map(targets.map((target) => [target.horizon, target.amount]));
  return {
    asOf: nowIso,
    horizons: REVENUE_HORIZONS.map((horizon) => progressHorizon(horizon, byHorizon.get(horizon) ?? 0, entries, nowIso)),
    note: "Targets and actuals are shop-supplied. Pace is elapsed time in the UTC period. Revenue, variance, and pace are not a technician skill score.",
    notASkillScore: true
  };
}
