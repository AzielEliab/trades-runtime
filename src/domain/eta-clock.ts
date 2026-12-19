/**
 * Office ETA to the next call.
 * total = current job remaining + estimated drive.
 * Drive seconds come from a shop-supplied estimate. This clock does not track a vehicle.
 */

export type EtaStatus = "on_time" | "tight" | "behind";

export interface EtaInput {
  technicianId: string;
  technicianName: string;
  nextCallId: string | null;
  currentJobRemainingSeconds: number;
  estimatedDriveSeconds: number;
  slaEnd: string | null;
}

export interface EtaClock {
  technicianId: string;
  technicianName: string;
  nextCallId: string | null;
  currentJobRemainingSeconds: number;
  estimatedDriveSeconds: number;
  totalSeconds: number;
  targetArrival: string | null;
  status: EtaStatus;
  countdown: string;
  liveGps: false;
}

export interface EtaBoard {
  asOf: string;
  liveGps: false;
  live_backends: false;
  tightWindowSeconds: number;
  clocks: EtaClock[];
  office: {
    technicianId: string | null;
    technicianName: string | null;
    nextCallId: string | null;
    totalSeconds: number | null;
    targetArrival: string | null;
    status: EtaStatus | null;
    countdown: string | null;
  } | null;
  note: string;
}

const TIGHT_SECONDS = 15 * 60;

export function formatCountdown(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function etaStatus(targetMs: number, slaEnd: string | null): EtaStatus {
  if (!slaEnd) return "on_time";
  const sla = Date.parse(slaEnd);
  if (!Number.isFinite(sla)) return "on_time";
  if (targetMs > sla) return "behind";
  // sla and targetMs are epoch milliseconds. TIGHT_SECONDS is 15 minutes.
  if (sla - targetMs <= TIGHT_SECONDS * 1000) return "tight";
  return "on_time";
}

export function buildEtaClock(input: EtaInput, asOfIso: string): EtaClock {
  const remaining = Number.isFinite(input.currentJobRemainingSeconds) ? Math.max(0, Math.round(input.currentJobRemainingSeconds)) : 0;
  const drive = Number.isFinite(input.estimatedDriveSeconds) ? Math.max(0, Math.round(input.estimatedDriveSeconds)) : 0;
  const totalSeconds = remaining + drive;
  const asOf = Date.parse(asOfIso);
  const targetMs = Number.isFinite(asOf) ? asOf + totalSeconds * 1000 : NaN;
  const targetArrival = Number.isFinite(targetMs) ? new Date(targetMs).toISOString() : null;
  return {
    technicianId: input.technicianId,
    technicianName: input.technicianName,
    nextCallId: input.nextCallId,
    currentJobRemainingSeconds: remaining,
    estimatedDriveSeconds: drive,
    totalSeconds,
    targetArrival,
    status: Number.isFinite(targetMs) ? etaStatus(targetMs, input.slaEnd) : "on_time",
    countdown: formatCountdown(totalSeconds),
    liveGps: false
  };
}

export function buildEtaBoard(clocks: readonly EtaClock[], asOf: string): EtaBoard {
  const withCall = clocks.filter((clock) => clock.nextCallId);
  const office = withCall.slice().sort((a, b) => a.totalSeconds - b.totalSeconds || a.technicianName.localeCompare(b.technicianName))[0] ?? null;
  return {
    asOf,
    liveGps: false,
    live_backends: false,
    tightWindowSeconds: TIGHT_SECONDS,
    clocks: [...clocks],
    office: office
      ? {
          technicianId: office.technicianId,
          technicianName: office.technicianName,
          nextCallId: office.nextCallId,
          totalSeconds: office.totalSeconds,
          targetArrival: office.targetArrival,
          status: office.status,
          countdown: office.countdown
        }
      : null,
    note: "ETA is current job remaining plus estimated drive from shop-supplied coordinates. The countdown is not a live vehicle track."
  };
}
