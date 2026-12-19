import { buildDispatchBoard, haversineRoutingProvider, type DispatchBoard, type DispatchCall, type DispatchTech } from "../domain/gps-dispatch.js";
import type { InventoryLine } from "../domain/shop-inventory.js";
import { listOf, pickNum, pickText, readModuleFile, sourceNote, type InboundRow, type ModuleContext, type ModuleSourceNote } from "./common.js";
import { buildShopInventoryBoard } from "./shop-inventory.js";

export interface GpsDispatchBoard extends DispatchBoard {
  module: "gps_dispatch";
  generatedAt: string;
  source: ModuleSourceNote;
  tenant_data: false;
}

function parseCall(row: Record<string, unknown>): DispatchCall | undefined {
  const id = pickText(row, ["id", "jobId"]);
  if (!id) return undefined;
  const lat = pickNum(row, ["lat"]);
  const lng = pickNum(row, ["lng"]);
  const priority = pickText(row, ["priority"]);
  return {
    id,
    label: pickText(row, ["label", "summary"]) || id,
    trade: pickText(row, ["trade"]) || "cross-trades",
    status: pickText(row, ["status"]) || "scheduled",
    priority: priority === "emergency" || priority === "high" ? priority : "routine",
    requiredCerts: Array.isArray(row.requiredCerts) ? row.requiredCerts.map(String) : [],
    slaEnd: pickText(row, ["slaEnd"]) || null,
    lat: lat ?? null,
    lng: lng ?? null,
    parts: listOf(row.parts).map((part) => ({
      sku: pickText(part, ["sku"]),
      partName: pickText(part, ["partName"]) || undefined,
      quantity: pickNum(part, ["quantity"]) ?? 1
    })).filter((part) => part.sku),
    platform: pickText(row, ["platform"]) || null,
    clientName: pickText(row, ["clientName"]) || null,
    revenue: pickNum(row, ["revenue"]) ?? null
  };
}

function parseTech(row: Record<string, unknown>): DispatchTech | undefined {
  const id = pickText(row, ["id", "technicianId"]);
  const truckId = pickText(row, ["truckId"]);
  if (!id || !truckId) return undefined;
  return {
    id,
    name: pickText(row, ["name", "technicianName"]) || id,
    trades: Array.isArray(row.trades) ? row.trades.map(String) : pickText(row, ["trade"]) ? [pickText(row, ["trade"])] : [],
    certs: Array.isArray(row.certs) ? row.certs.map(String) : [],
    truckId,
    lat: pickNum(row, ["lat"]) ?? null,
    lng: pickNum(row, ["lng"]) ?? null,
    currentJobRemainingSeconds: pickNum(row, ["currentJobRemainingSeconds"]) ?? 0
  };
}

export function buildGpsDispatchBoard(ctx: ModuleContext, rows?: InboundRow[]): GpsDispatchBoard {
  const file = readModuleFile(ctx.cwd, ctx.instanceId, "gps-dispatch");
  const inbound = rows ?? [];
  const settings = listOf(file.data.provider)[0] ?? {};
  const provider = haversineRoutingProvider({
    roadFactor: pickNum(settings, ["roadFactor"]),
    mph: pickNum(settings, ["mph"])
  });
  const inventory = buildShopInventoryBoard(ctx, inbound);
  const lines = inventory.lines as InventoryLine[];
  const board = buildDispatchBoard({
    calls: listOf(file.data.calls).map(parseCall).filter((call): call is DispatchCall => Boolean(call)),
    technicians: listOf(file.data.technicians).map(parseTech).filter((tech): tech is DispatchTech => Boolean(tech)),
    lines,
    provider,
    nowIso: ctx.now
  });
  return {
    module: "gps_dispatch",
    generatedAt: ctx.now,
    ...board,
    source: sourceNote(file, inbound),
    tenant_data: false,
    note: file.present ? board.note : "No gps-dispatch file yet. Copy data/runtime/gps-dispatch.json.example. Coordinates are shop-supplied. This is not a live GPS feed."
  };
}
