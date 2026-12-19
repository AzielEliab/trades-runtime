import { buildEtaBoard, buildEtaClock, type EtaBoard, type EtaInput } from "../domain/eta-clock.js";
import { haversineRoutingProvider, type DispatchCall, type DispatchTech } from "../domain/gps-dispatch.js";
import { listOf, pickNum, pickText, readModuleFile, sourceNote, type InboundRow, type ModuleContext, type ModuleSourceNote } from "./common.js";

export interface EtaClockBoard extends EtaBoard {
  module: "eta_clock";
  generatedAt: string;
  source: ModuleSourceNote;
  tenant_data: false;
}

function parseInput(row: Record<string, unknown>): EtaInput | undefined {
  const technicianId = pickText(row, ["technicianId", "id"]);
  if (!technicianId) return undefined;
  return {
    technicianId,
    technicianName: pickText(row, ["technicianName", "name"]) || technicianId,
    nextCallId: pickText(row, ["nextCallId"]) || null,
    currentJobRemainingSeconds: pickNum(row, ["currentJobRemainingSeconds"]) ?? 0,
    estimatedDriveSeconds: pickNum(row, ["estimatedDriveSeconds"]) ?? 0,
    slaEnd: pickText(row, ["slaEnd"]) || null
  };
}

export function buildEtaClockBoard(ctx: ModuleContext, rows?: InboundRow[]): EtaClockBoard {
  const file = readModuleFile(ctx.cwd, ctx.instanceId, "eta-clock");
  const inbound = rows ?? [];
  const explicit = listOf(file.data.clocks).map(parseInput).filter((row): row is EtaInput => Boolean(row));
  const clocks = explicit.map((input) => buildEtaClock(input, ctx.now));
  const board = buildEtaBoard(clocks, ctx.now);
  return {
    module: "eta_clock",
    generatedAt: ctx.now,
    ...board,
    source: sourceNote(file, inbound),
    tenant_data: false,
    note: file.present ? board.note : "No eta-clock file yet. Copy data/runtime/eta-clock.json.example. Remaining time and drive seconds are shop-supplied."
  };
}

export function driveSeconds(tech: DispatchTech, call: DispatchCall | undefined, roadFactor?: number, mph?: number): number {
  if (!call || tech.lat === null || tech.lng === null || call.lat === null || call.lng === null) return 0;
  const estimate = haversineRoutingProvider({ roadFactor, mph }).estimate({ lat: tech.lat, lng: tech.lng }, { lat: call.lat, lng: call.lng });
  return Math.round(estimate.driveMinutes * 60);
}
