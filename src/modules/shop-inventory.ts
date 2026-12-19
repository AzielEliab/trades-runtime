import { analyzeInventory, type InventoryLine, type InventoryReport, type JobPartNeed } from "../domain/shop-inventory.js";
import { listOf, pickNum, pickText, readModuleFile, sourceNote, type InboundRow, type ModuleContext, type ModuleSourceNote } from "./common.js";

export interface ShopInventoryBoard extends InventoryReport {
  module: "shop_inventory";
  generatedAt: string;
  source: ModuleSourceNote;
  live_backends: false;
  tenant_data: false;
  ordersPlaced: false;
}

function parseLine(row: Record<string, unknown>): InventoryLine | undefined {
  const sku = pickText(row, ["sku", "partNumber"]);
  const locationId = pickText(row, ["locationId", "truckId", "warehouseId"]);
  if (!sku || !locationId) return undefined;
  const scope = pickText(row, ["locationType", "scope"]).toLowerCase();
  const onHand = row.onHand === null || row.onHand === "uncounted" ? null : pickNum(row, ["onHand", "quantity"]);
  const counted = pickText(row, ["lastCountedAt", "countedAt"]);
  return {
    locationType: scope === "truck" || scope === "van" ? "truck" : "warehouse",
    locationId,
    bin: pickText(row, ["bin"]) || null,
    truckName: pickText(row, ["truckName"]) || null,
    sku,
    partName: pickText(row, ["partName", "description"]) || sku,
    trade: pickText(row, ["trade"]) || "cross-trades",
    preferredDistributor: pickText(row, ["preferredDistributor", "distributor"]) || null,
    onHand: onHand === undefined ? null : onHand,
    reserved: pickNum(row, ["reserved"]) ?? 0,
    minPar: row.minPar === null ? null : pickNum(row, ["minPar", "par", "min"]) ?? null,
    unitCost: row.unitCost === null ? null : pickNum(row, ["unitCost", "cost"]) ?? null,
    lastCountedAt: counted || null
  };
}

function parseNeed(row: Record<string, unknown>): JobPartNeed | undefined {
  const jobId = pickText(row, ["jobId"]);
  const sku = pickText(row, ["sku", "partNumber"]);
  if (!jobId || !sku) return undefined;
  return {
    jobId,
    truckId: pickText(row, ["truckId", "locationId"]) || null,
    sku,
    partName: pickText(row, ["partName"]) || undefined,
    quantity: pickNum(row, ["quantity", "qty"]) ?? 1
  };
}

export function buildShopInventoryBoard(ctx: ModuleContext, rows?: InboundRow[]): ShopInventoryBoard {
  const file = readModuleFile(ctx.cwd, ctx.instanceId, "shop-inventory");
  const inbound = rows ?? [];
  const report = analyzeInventory(listOf(file.data.lines).map(parseLine).filter((line): line is InventoryLine => Boolean(line)), listOf(file.data.jobNeeds).map(parseNeed).filter((need): need is JobPartNeed => Boolean(need)));
  return {
    module: "shop_inventory",
    generatedAt: ctx.now,
    ...report,
    source: sourceNote(file, inbound),
    live_backends: false,
    tenant_data: false,
    ordersPlaced: false,
    note: file.present ? report.note : "No shop-inventory file yet. Copy data/runtime/shop-inventory.json.example. Uncounted stays unknown. Nothing is ordered."
  };
}
