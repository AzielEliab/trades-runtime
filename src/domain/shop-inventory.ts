/**
 * Truck and in-house warehouse inventory.
 * Counts come only from shop-supplied lines. An uncounted line stays unknown,
 * never zero. Nothing here orders parts or writes a distributor.
 */

export type InventoryLocationType = "warehouse" | "truck";

export interface InventoryLine {
  locationType: InventoryLocationType;
  locationId: string;
  bin: string | null;
  truckName: string | null;
  sku: string;
  partName: string;
  trade: string;
  preferredDistributor: string | null;
  /** Null when the shop has not counted this bin. */
  onHand: number | null;
  reserved: number;
  minPar: number | null;
  /** Shop-supplied unit cost. Null when the shop did not enter one. */
  unitCost: number | null;
  /** Null means uncounted. A number without this timestamp is still uncounted. */
  lastCountedAt: string | null;
}

export interface InventoryAlert {
  kind: "below-par" | "uncounted";
  sku: string;
  partName: string;
  locationType: InventoryLocationType;
  locationId: string;
  truckName: string | null;
  available: number | null;
  minPar: number | null;
  message: string;
}

export interface RestockTransfer {
  sku: string;
  partName: string;
  fromLocationId: string;
  toLocationId: string;
  toTruckName: string | null;
  quantity: number;
  reason: string;
}

export type PartsReadinessStatus = "ready" | "warehouse-stop" | "short" | "uncounted" | "no-truck";

export interface JobPartNeed {
  jobId: string;
  truckId: string | null;
  sku: string;
  partName?: string;
  quantity: number;
}

export interface PartsReadiness {
  jobId: string;
  sku: string;
  partName: string;
  needed: number;
  truckId: string | null;
  onTruck: number | null;
  inWarehouse: number | null;
  status: PartsReadinessStatus;
  explanation: string;
}

export interface InventoryReport {
  lines: InventoryLine[];
  alerts: InventoryAlert[];
  transfers: RestockTransfer[];
  readiness: PartsReadiness[];
  totals: {
    lines: number;
    warehouseLines: number;
    truckLines: number;
    belowPar: number;
    uncounted: number;
    transferUnits: number;
  };
  note: string;
}

export function isUncounted(line: InventoryLine): boolean {
  return line.onHand === null || line.lastCountedAt === null;
}

/** Available to promise. Null when the line is uncounted. Reserved is shop-supplied. */
export function availableQty(line: InventoryLine): number | null {
  if (isUncounted(line) || line.onHand === null) return null;
  return Math.max(0, line.onHand - Math.max(0, line.reserved));
}

function lineKey(line: InventoryLine): string {
  return `${line.locationType}:${line.locationId}:${line.sku}`;
}

function sumKnown(lines: InventoryLine[]): number | null {
  if (!lines.length || lines.some(isUncounted)) return null;
  return lines.reduce((sum, line) => sum + (availableQty(line) ?? 0), 0);
}

export function analyzeInventory(lines: readonly InventoryLine[], needs: readonly JobPartNeed[] = []): InventoryReport {
  const alerts: InventoryAlert[] = [];
  for (const line of lines) {
    if (isUncounted(line)) {
      alerts.push({
        kind: "uncounted",
        sku: line.sku,
        partName: line.partName,
        locationType: line.locationType,
        locationId: line.locationId,
        truckName: line.truckName,
        available: null,
        minPar: line.minPar,
        message: `${line.partName} (${line.sku}) at ${line.truckName || line.locationId} is uncounted. On-hand is unknown, not zero.`
      });
      continue;
    }
    const available = availableQty(line);
    if (line.minPar !== null && available !== null && available < line.minPar) {
      alerts.push({
        kind: "below-par",
        sku: line.sku,
        partName: line.partName,
        locationType: line.locationType,
        locationId: line.locationId,
        truckName: line.truckName,
        available,
        minPar: line.minPar,
        message: `${line.partName} (${line.sku}) at ${line.truckName || line.locationId} is below par: ${available} available, par ${line.minPar}.`
      });
    }
  }

  const transfers: RestockTransfer[] = [];
  const warehouseBySku = new Map<string, InventoryLine[]>();
  for (const line of lines) {
    if (line.locationType !== "warehouse") continue;
    const list = warehouseBySku.get(line.sku) ?? [];
    list.push(line);
    warehouseBySku.set(line.sku, list);
  }
  const surplusLeft = new Map<string, number>();
  for (const line of lines) {
    if (line.locationType !== "truck" || isUncounted(line) || line.minPar === null) continue;
    const available = availableQty(line) ?? 0;
    if (available >= line.minPar) continue;
    const shortfall = line.minPar - available;
    const houses = warehouseBySku.get(line.sku) ?? [];
    let remaining = shortfall;
    for (const house of houses) {
      if (remaining <= 0) break;
      if (isUncounted(house) || house.minPar === null) continue;
      const key = `${house.locationId}:${house.sku}`;
      let surplus = surplusLeft.get(key);
      if (surplus === undefined) {
        const houseAvailable = availableQty(house) ?? 0;
        surplus = Math.max(0, houseAvailable - house.minPar);
      }
      const quantity = Math.min(remaining, surplus);
      if (quantity <= 0) continue;
      remaining -= quantity;
      surplusLeft.set(key, surplus - quantity);
      transfers.push({
        sku: line.sku,
        partName: line.partName,
        fromLocationId: house.locationId,
        toLocationId: line.locationId,
        toTruckName: line.truckName,
        quantity,
        reason: `Truck ${line.truckName || line.locationId} is ${shortfall} below par. Warehouse ${house.locationId} can spare ${quantity} above its own par.`
      });
    }
  }

  const readiness = needs.map((need) => readinessFor(need, lines));
  return {
    lines: [...lines],
    alerts,
    transfers,
    readiness,
    totals: {
      lines: lines.length,
      warehouseLines: lines.filter((line) => line.locationType === "warehouse").length,
      truckLines: lines.filter((line) => line.locationType === "truck").length,
      belowPar: alerts.filter((alert) => alert.kind === "below-par").length,
      uncounted: alerts.filter((alert) => alert.kind === "uncounted").length,
      transferUnits: transfers.reduce((sum, row) => sum + row.quantity, 0)
    },
    note: "Counts, pars, and costs are shop-supplied. Uncounted stays unknown. Transfers are recommendations only; nothing is moved or ordered."
  };
}

function readinessFor(need: JobPartNeed, lines: readonly InventoryLine[]): PartsReadiness {
  const partName = need.partName || lines.find((line) => line.sku === need.sku)?.partName || need.sku;
  const warehouses = lines.filter((line) => line.locationType === "warehouse" && line.sku === need.sku);
  const inWarehouse = sumKnown(warehouses);
  if (!need.truckId) {
    return {
      jobId: need.jobId,
      sku: need.sku,
      partName,
      needed: need.quantity,
      truckId: null,
      onTruck: null,
      inWarehouse,
      status: "no-truck",
      explanation: `${partName} (${need.sku}) has no truck assigned, so truck readiness is unknown.`
    };
  }
  const truckLines = lines.filter((line) => line.locationType === "truck" && line.locationId === need.truckId && line.sku === need.sku);
  if (!truckLines.length || truckLines.some(isUncounted)) {
    return {
      jobId: need.jobId,
      sku: need.sku,
      partName,
      needed: need.quantity,
      truckId: need.truckId,
      onTruck: null,
      inWarehouse,
      status: "uncounted",
      explanation: `${partName} (${need.sku}) on truck ${need.truckId} is uncounted. That is unknown, not zero.`
    };
  }
  const onTruck = truckLines.reduce((sum, line) => sum + (availableQty(line) ?? 0), 0);
  if (onTruck >= need.quantity) {
    return {
      jobId: need.jobId,
      sku: need.sku,
      partName,
      needed: need.quantity,
      truckId: need.truckId,
      onTruck,
      inWarehouse,
      status: "ready",
      explanation: `${partName} (${need.sku}) is on truck ${need.truckId}: ${onTruck} available, ${need.quantity} needed.`
    };
  }
  if (inWarehouse === null) {
    return {
      jobId: need.jobId,
      sku: need.sku,
      partName,
      needed: need.quantity,
      truckId: need.truckId,
      onTruck,
      inWarehouse: null,
      status: "uncounted",
      explanation: `${partName} (${need.sku}) is short on truck ${need.truckId} (${onTruck} of ${need.quantity}) and the warehouse count is unknown.`
    };
  }
  if (onTruck + inWarehouse >= need.quantity) {
    return {
      jobId: need.jobId,
      sku: need.sku,
      partName,
      needed: need.quantity,
      truckId: need.truckId,
      onTruck,
      inWarehouse,
      status: "warehouse-stop",
      explanation: `${partName} (${need.sku}) needs a warehouse stop: truck has ${onTruck}, warehouse has ${inWarehouse}, job needs ${need.quantity}.`
    };
  }
  return {
    jobId: need.jobId,
    sku: need.sku,
    partName,
    needed: need.quantity,
    truckId: need.truckId,
    onTruck,
    inWarehouse,
    status: "short",
    explanation: `${partName} (${need.sku}) is short: truck ${onTruck} plus warehouse ${inWarehouse} is under the ${need.quantity} needed.`
  };
}

export function worstReadiness(rows: readonly PartsReadiness[]): PartsReadinessStatus {
  // Higher is better. uncounted (10 pts) is worse than a warehouse stop (14 pts).
  const rank: Record<PartsReadinessStatus, number> = {
    ready: 5,
    "warehouse-stop": 4,
    uncounted: 3,
    short: 2,
    "no-truck": 1
  };
  if (!rows.length) return "ready";
  return rows.reduce((worst, row) => (rank[row.status] < rank[worst] ? row.status : worst), "ready" as PartsReadinessStatus);
}

export function inventoryLocationLabel(line: InventoryLine): string {
  if (line.locationType === "truck") return line.truckName || line.locationId;
  return line.bin ? `${line.locationId} / ${line.bin}` : line.locationId;
}

export function dedupeLineKeys(lines: readonly InventoryLine[]): string[] {
  return [...new Set(lines.map(lineKey))];
}
