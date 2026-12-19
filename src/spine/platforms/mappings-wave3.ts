import type { Wave3Kind } from "./catalog-wave3.js";
import type { CollectionMap } from "./map.js";

/**
 * Wave-3 collection maps. Confidence for each kind is in catalog-wave3.ts.
 * Distributor purchase orders land on the invoice entity. Availability stays on the catalog row.
 */

const customerFields = (id: string[], name: string[]) => ({ customerId: id, customerName: name });

const HOMEPRO: CollectionMap[] = [
  {
    keys: ["jobs", "Jobs"],
    entity: "job",
    idKeys: ["id", "jobId"],
    observedKeys: ["scheduledStart", "updatedAt", "createdAt"],
    statusKeys: ["status", "jobStatus"],
    fields: {
      ...customerFields(["customerId", "client.id"], ["customerName", "client.name"]),
      technicianId: ["technicianId", "assignedUserId"],
      technicianName: ["technicianName", "assignedUserName"],
      jobTotal: ["total", "invoiceTotal"],
      scheduledOn: ["scheduledStart"],
      serviceAddress: ["serviceAddress", "address"]
    }
  },
  { keys: ["customers", "clients"], entity: "customer", idKeys: ["id", "customerId"], fields: { customerName: ["name", "customerName"] } },
  { keys: ["invoices"], entity: "invoice", idKeys: ["id", "invoiceId"], observedKeys: ["issuedAt", "invoiceDate"], statusKeys: ["status"], fields: { invoiceTotal: ["total", "amount"], customerId: ["customerId"] } },
  { keys: ["technicians", "users"], entity: "technician", idKeys: ["id", "technicianId"], fields: { technicianName: ["name", "technicianName"] } },
  { keys: ["equipment"], entity: "equipment", idKeys: ["id", "serialNumber", "model"] }
];

const FIELD_APP: CollectionMap[] = [
  {
    keys: ["fieldAppointments", "appointments"],
    entity: "appointment",
    idKeys: ["id", "appointmentId"],
    observedKeys: ["arrivedAt", "completedAt", "dispatchedAt", "scheduledStart"],
    statusKeys: ["dispatchStatus", "status"],
    fields: {
      ...customerFields(["customerId"], ["customerName"]),
      technicianId: ["technicianId"],
      technicianName: ["technicianName"],
      jobId: ["jobId"],
      scheduledOn: ["scheduledStart", "arrivedAt"]
    }
  },
  { keys: ["technicians"], entity: "technician", idKeys: ["id", "technicianId"], fields: { technicianName: ["name", "technicianName"] } },
  { keys: ["equipment"], entity: "equipment", idKeys: ["id", "serialNumber", "model"] },
  {
    keys: ["invoices", "invoiceHandoff"],
    entity: "invoice",
    idKeys: ["id", "invoiceId"],
    observedKeys: ["issuedAt"],
    statusKeys: ["status"],
    fields: { invoiceTotal: ["total"], customerId: ["customerId"], jobId: ["jobId"] }
  },
  { keys: ["customers"], entity: "customer", idKeys: ["id", "customerId"], fields: { customerName: ["name", "customerName"] } }
];

const BLUON: CollectionMap[] = [
  {
    keys: ["models", "lookups"],
    entity: "equipment",
    idKeys: ["id", "model", "serialNumber"],
    observedKeys: ["updated_at", "updatedAt"],
    fields: { customerName: ["brand"] }
  },
  {
    keys: ["parts", "catalog"],
    entity: "pricebook",
    idKeys: ["number", "sku", "id"],
    observedKeys: ["updated_at", "updatedAt"],
    fields: { amount: ["price", "listPrice"] }
  },
  {
    keys: ["notes", "diagnostics"],
    entity: "job",
    idKeys: ["id", "noteId"],
    observedKeys: ["updatedAt", "createdAt"],
    statusKeys: ["status"],
    fields: { technicianName: ["technicianName", "author"], jobId: ["jobId", "model"] }
  },
  {
    keys: ["orders"],
    entity: "invoice",
    idKeys: ["id", "orderId", "poNumber"],
    observedKeys: ["orderedAt", "createdAt"],
    statusKeys: ["status"],
    fields: { invoiceTotal: ["total"] }
  }
];

const FIELDPIECE: CollectionMap[] = [
  {
    keys: ["sessions", "jobs"],
    entity: "job",
    idKeys: ["id", "sessionId", "jobId"],
    observedKeys: ["observedAt", "completedAt", "startedAt"],
    statusKeys: ["status"],
    fields: {
      technicianId: ["technicianId"],
      technicianName: ["technicianName"],
      jobId: ["jobId"],
      customerName: ["customerName"]
    }
  },
  { keys: ["equipment"], entity: "equipment", idKeys: ["id", "serialNumber", "model"] },
  { keys: ["technicians"], entity: "technician", idKeys: ["id", "technicianId"], fields: { technicianName: ["name", "technicianName"] } }
];

const DISTRIBUTOR: CollectionMap[] = [
  {
    keys: ["catalog", "items", "priceSheet"],
    entity: "pricebook",
    idKeys: ["sku", "itemNumber", "id"],
    observedKeys: ["updatedAt", "asOf"],
    fields: { amount: ["price", "unitPrice", "listPrice"] }
  },
  {
    keys: ["purchaseOrders", "orders", "restock"],
    entity: "invoice",
    idKeys: ["poNumber", "id"],
    observedKeys: ["orderedAt", "createdAt"],
    statusKeys: ["status"],
    fields: { invoiceTotal: ["total", "extendedPrice"] }
  }
];

const DISTRIBUTOR_KINDS: Wave3Kind[] = [
  "ferguson",
  "johnstone",
  "carrier-enterprise",
  "trane-supply",
  "lennoxpros",
  "supplyhouse",
  "winsupply",
  "hajoca",
  "re-michel",
  "baker",
  "watsco",
  "graybar",
  "rexel",
  "ced",
  "wesco",
  "grainger"
];

export const WAVE3_MAPPINGS = {
  homepro: HOMEPRO,
  "servicetitan-field-app": FIELD_APP,
  bluon: BLUON,
  "fieldpiece-app": FIELDPIECE,
  ...Object.fromEntries(DISTRIBUTOR_KINDS.map((kind) => [kind, DISTRIBUTOR]))
} as Record<Wave3Kind, CollectionMap[]>;
