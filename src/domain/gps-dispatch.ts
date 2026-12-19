/**
 * Deterministic right-tech-to-right-call ranking.
 * Distance uses shop-supplied coordinates and a pluggable estimator.
 * The default estimator is Haversine miles times a road factor. It is not live traffic
 * and not a vehicle feed.
 */

import { analyzeInventory, worstReadiness, type InventoryLine, type PartsReadinessStatus } from "./shop-inventory.js";
import { buildEtaClock, type EtaStatus } from "./eta-clock.js";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface RoutingEstimate {
  miles: number;
  driveMinutes: number;
  providerId: string;
}

export interface RoutingProvider {
  id: string;
  estimate(from: GeoPoint, to: GeoPoint): RoutingEstimate;
}

export interface DispatchPart {
  sku: string;
  partName?: string;
  quantity: number;
}

export interface DispatchCall {
  id: string;
  label: string;
  trade: string;
  status: string;
  priority: "routine" | "high" | "emergency";
  requiredCerts: string[];
  slaEnd: string | null;
  lat: number | null;
  lng: number | null;
  parts: DispatchPart[];
  platform: string | null;
  clientName: string | null;
  revenue: number | null;
}

export interface DispatchTech {
  id: string;
  name: string;
  trades: string[];
  certs: string[];
  truckId: string;
  lat: number | null;
  lng: number | null;
  currentJobRemainingSeconds: number;
}

export interface ScoreBreakdown {
  tradeCert: number;
  parts: number;
  distance: number;
  sla: number;
}

export interface RankedTech {
  rank: number;
  technicianId: string;
  technicianName: string;
  score: number;
  miles: number | null;
  driveMinutes: number | null;
  partsReadiness: PartsReadinessStatus;
  etaStatus: EtaStatus | null;
  breakdown: ScoreBreakdown;
  explanation: string[];
  autoDispatch: false;
  writeBack: "refused";
}

export interface RankedCall {
  call: DispatchCall;
  candidates: RankedTech[];
}

export interface DispatchBoard {
  liveGps: false;
  live_backends: false;
  writes: false;
  providerId: string;
  note: string;
  calls: RankedCall[];
}

const RELATED: Record<string, string[]> = {
  plumbing: ["sewer"],
  sewer: ["plumbing"]
};

function round(value: number, places = 1): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function haversineMiles(from: GeoPoint, to: GeoPoint): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const lat1 = rad(from.lat);
  const lat2 = rad(to.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function finitePositive(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Shop-supplied coordinates that can be scored. Out of range or non-finite values are missing. */
export function usableGeo(lat: number | null, lng: number | null): GeoPoint | null {
  if (lat === null || lng === null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/** Great-circle miles times a road factor, divided by a shop speed. Not live traffic. */
export function haversineRoutingProvider(options?: { roadFactor?: number; mph?: number }): RoutingProvider {
  const roadFactor = finitePositive(options?.roadFactor, 1.3);
  const mph = finitePositive(options?.mph, 28);
  const id = `haversine-road-${roadFactor}-mph-${mph}`;
  return {
    id,
    estimate(from, to) {
      const miles = round(haversineMiles(from, to), 2);
      const driveMinutes = round((miles * roadFactor / mph) * 60, 1);
      return { miles, driveMinutes, providerId: id };
    }
  };
}

function tradeCert(call: DispatchCall, tech: DispatchTech): { points: number; reasons: string[] } {
  const trade = call.trade.toLowerCase();
  const trades = tech.trades.map((item) => item.toLowerCase());
  const reasons: string[] = [];
  let tradePts = 0;
  if (trades.includes(trade)) {
    tradePts = 28;
    reasons.push(`Trade match: ${call.trade}.`);
  } else if ((RELATED[trade] ?? []).some((item) => trades.includes(item))) {
    tradePts = 12;
    reasons.push(`Related trade only (${tech.trades.join(", ") || "none"} for ${call.trade}).`);
  } else {
    reasons.push(`Trade does not match ${call.trade} (tech: ${tech.trades.join(", ") || "none"}).`);
  }
  const required = [...new Set(call.requiredCerts.map((item) => item.toLowerCase()).filter(Boolean))];
  const held = new Set(tech.certs.map((item) => item.toLowerCase()));
  let certPts = 12;
  if (required.length) {
    const missing = required.filter((item) => !held.has(item));
    certPts = Math.round(((required.length - missing.length) / required.length) * 12);
    reasons.push(missing.length ? `Missing certification: ${missing.join(", ")}.` : `Certifications held: ${required.join(", ")}.`);
  } else {
    reasons.push("No certification required on this call.");
  }
  return { points: tradePts + certPts, reasons };
}

function partsPoints(status: PartsReadinessStatus): number {
  if (status === "ready") return 25;
  if (status === "warehouse-stop") return 14;
  if (status === "uncounted") return 10;
  if (status === "short") return 3;
  return 0;
}

export function rankCall(
  call: DispatchCall,
  techs: readonly DispatchTech[],
  lines: readonly InventoryLine[],
  provider: RoutingProvider,
  nowIso: string
): RankedTech[] {
  const scored = techs.map((tech) => {
    const trade = tradeCert(call, tech);
    const readiness = analyzeInventory(lines, call.parts.map((part) => ({
      jobId: call.id,
      truckId: tech.truckId,
      sku: part.sku,
      partName: part.partName,
      quantity: part.quantity
    }))).readiness;
    const partsReadiness = call.parts.length ? worstReadiness(readiness) : "ready";
    const partReasons = call.parts.length
      ? readiness.map((row) => row.explanation)
      : ["No parts listed on this call."];
    let miles: number | null = null;
    let driveMinutes: number | null = null;
    let distance = 0;
    const distanceReasons: string[] = [];
    const from = usableGeo(tech.lat, tech.lng);
    const to = usableGeo(call.lat, call.lng);
    if (!from || !to) {
      distanceReasons.push("No shop-supplied GPS coordinates, so drive time is not scored. This is not live tracking.");
    } else {
      const estimate = provider.estimate(from, to);
      if (!Number.isFinite(estimate.miles) || !Number.isFinite(estimate.driveMinutes)) {
        distanceReasons.push("No shop-supplied GPS coordinates, so drive time is not scored. This is not live tracking.");
      } else {
        miles = estimate.miles;
        driveMinutes = estimate.driveMinutes;
        distance = round(Math.max(0, 20 * (1 - Math.min(estimate.driveMinutes, 60) / 60)), 1);
        distanceReasons.push(`${estimate.miles} miles, about ${estimate.driveMinutes} drive minutes (${estimate.providerId}). Shop-supplied coordinates, not a live GPS feed.`);
      }
    }
    let sla = 6;
    let etaStatus: EtaStatus | null = null;
    const remainingSeconds = Number.isFinite(tech.currentJobRemainingSeconds) ? Math.max(0, tech.currentJobRemainingSeconds) : 0;
    const slaReasons: string[] = [`Current job remaining ${Math.round(remainingSeconds / 60)} min.`];
    if (driveMinutes === null) {
      slaReasons.push("Drive time is unknown, so the SLA score does not claim the tech is on time.");
    } else {
      const clock = buildEtaClock(
        {
          technicianId: tech.id,
          technicianName: tech.name,
          nextCallId: call.id,
          currentJobRemainingSeconds: remainingSeconds,
          estimatedDriveSeconds: Math.round(driveMinutes * 60),
          slaEnd: call.slaEnd
        },
        nowIso
      );
      etaStatus = clock.status;
      sla = !call.slaEnd ? (remainingSeconds <= 0 ? 12 : 8) : clock.status === "on_time" ? 15 : clock.status === "tight" ? 8 : 2;
      slaReasons.push(call.slaEnd ? `Estimated arrival is ${clock.countdown} from the reference clock (${clock.status}).` : "No SLA window on this call.");
    }
    const breakdown: ScoreBreakdown = {
      tradeCert: trade.points,
      parts: partsPoints(partsReadiness),
      distance,
      sla
    };
    const score = round(breakdown.tradeCert + breakdown.parts + breakdown.distance + breakdown.sla, 1);
    return {
      technicianId: tech.id,
      technicianName: tech.name,
      score,
      miles,
      driveMinutes,
      partsReadiness,
      etaStatus,
      breakdown,
      explanation: [...trade.reasons, ...partReasons, ...distanceReasons, ...slaReasons],
      autoDispatch: false as const,
      writeBack: "refused" as const
    };
  });
  scored.sort((a, b) => b.score - a.score || (a.miles ?? 1e9) - (b.miles ?? 1e9) || a.technicianName.localeCompare(b.technicianName));
  return scored.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function buildDispatchBoard(args: {
  calls: readonly DispatchCall[];
  technicians: readonly DispatchTech[];
  lines?: readonly InventoryLine[];
  provider?: RoutingProvider;
  nowIso: string;
}): DispatchBoard {
  const provider = args.provider ?? haversineRoutingProvider();
  const lines = args.lines ?? [];
  const open = args.calls.filter((call) => !/complete|cancel|closed/i.test(call.status));
  return {
    liveGps: false,
    live_backends: false,
    writes: false,
    providerId: provider.id,
    note: "Ranked suggestions from shop-supplied trades, certifications, truck counts, coordinates, and SLA windows. A person dispatches. No auto-dispatch and no write-back. Coordinates are not a live GPS feed.",
    calls: open.map((call) => ({
      call,
      candidates: rankCall(call, args.technicians, lines, provider, args.nowIso)
    }))
  };
}
