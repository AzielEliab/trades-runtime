import { buildRevenueBoard, REVENUE_HORIZONS, type RevenueBoard, type RevenueEntry, type RevenueHorizon, type RevenueTarget } from "../domain/revenue-goals.js";
import { listOf, pickNum, pickText, readModuleFile, sourceNote, type InboundRow, type ModuleContext, type ModuleSourceNote } from "./common.js";

export interface RevenueGoalsBoard extends RevenueBoard {
  module: "revenue_goals";
  generatedAt: string;
  source: ModuleSourceNote;
  tenant_data: false;
  live_backends: false;
}

function horizonOf(value: string): RevenueHorizon | undefined {
  return REVENUE_HORIZONS.find((horizon) => horizon === value);
}

export function buildRevenueGoalsBoard(ctx: ModuleContext, rows?: InboundRow[]): RevenueGoalsBoard {
  const file = readModuleFile(ctx.cwd, ctx.instanceId, "revenue-goals");
  const inbound = rows ?? [];
  const targets: RevenueTarget[] = listOf(file.data.targets).flatMap((row) => {
    const horizon = horizonOf(pickText(row, ["horizon"]));
    const amount = pickNum(row, ["amount", "target"]);
    return horizon && amount !== undefined ? [{ horizon, amount }] : [];
  });
  const entries: RevenueEntry[] = listOf(file.data.entries).flatMap((row) => {
    const at = pickText(row, ["at", "invoicedAt"]);
    const amount = pickNum(row, ["amount", "revenue"]);
    if (!at || amount === undefined) return [];
    return [{
      at,
      amount,
      trade: pickText(row, ["trade"]) || "unspecified",
      technicianId: pickText(row, ["technicianId"]) || "",
      technicianName: pickText(row, ["technicianName"]) || pickText(row, ["technicianId"]) || "unspecified"
    }];
  });
  const asOf = pickText(file.data, ["asOf"]) || ctx.now;
  const board = buildRevenueBoard(targets, entries, asOf);
  return {
    module: "revenue_goals",
    generatedAt: ctx.now,
    ...board,
    source: sourceNote(file, inbound),
    tenant_data: false,
    live_backends: false,
    note: file.present ? board.note : "No revenue-goals file yet. Copy data/runtime/revenue-goals.json.example. Targets stay on this machine."
  };
}
