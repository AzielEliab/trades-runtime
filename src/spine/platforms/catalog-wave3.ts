import type { PlatformEntity, PlatformSpec } from "./catalog.js";

/**
 * Wave 3 tethers (field apps + distributors).
 * File drop is always supported. Live pull ships only for a self-serve public API.
 * None of these have been tested against a live tenant. Writes stay off.
 */

const NOT_LIVE = "Not tested against a live tenant.";

export const WAVE3_KINDS = [
  "homepro",
  "servicetitan-field-app",
  "bluon",
  "fieldpiece-app",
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
] as const;

export type Wave3Kind = (typeof WAVE3_KINDS)[number];

type Wave3Spec = Omit<PlatformSpec, "mappingConfidence" | "mappingSources" | "mappingNote"> & {
  kind: Wave3Kind;
  writebackPermission: `${Wave3Kind}.writeback`;
};

const FIELD_ENTITIES = ["job", "appointment", "customer", "invoice", "technician", "equipment"] as const satisfies readonly PlatformEntity[];

function fieldApi(docsUrl: string, access: string, status: Wave3Spec["api"]["status"]): Wave3Spec["api"] {
  return { status, livePull: false, docsUrl, auth: "No self-serve token is read by this runtime.", access };
}

export const WAVE3_SPECS = {
  homepro: {
    kind: "homepro",
    label: "HomePro",
    idPrefix: "hp",
    inboundDir: "data/inbound/homepro",
    entities: FIELD_ENTITIES,
    objectMap: { Job: "job", Visit: "appointment", Client: "customer", Invoice: "invoice", User: "technician", Equipment: "equipment" },
    api: fieldApi(
      "https://thehomeproaiapp.com/integrations",
      "HomePro's integrations page says a partner REST API exists for shops that request a key. No public endpoint list was found, so this runtime ships file drop only.",
      "partner-gated"
    ),
    writebackPermission: "homepro.writeback",
    honesty: `File drop only. Partner key is not a self-serve pull. Writes require operator approval and are off by default. ${NOT_LIVE}`,
    selection: {
      reason: "Named beside Housecall Pro as a separate field-service tether for HVAC, plumbing, and electrical shops that export jobs and invoices.",
      sources: ["https://thehomeproaiapp.com/integrations"]
    }
  },
  "servicetitan-field-app": {
    kind: "servicetitan-field-app",
    label: "ServiceTitan Field App",
    idPrefix: "stfa",
    inboundDir: "data/inbound/servicetitan-field-app",
    entities: FIELD_ENTITIES,
    objectMap: {
      FieldAppointment: "appointment",
      Technician: "technician",
      Equipment: "equipment",
      InvoiceHandoff: "invoice",
      Customer: "customer"
    },
    api: fieldApi(
      "https://developer.servicetitan.io/",
      "ServiceTitan's developer portal is partner-gated. This tether reads a shop export of mobile dispatch status, arrival and completion timestamps, checklists nested on the appointment, and equipment or invoice handoff. It does not call the API.",
      "partner-gated"
    ),
    writebackPermission: "servicetitan-field-app.writeback",
    honesty: `File drop only. Distinct from the servicetitan inbound class. Checklists stay on the appointment payload. Writes off by default. ${NOT_LIVE}`,
    selection: {
      reason: "Mobile field-app export for dispatch status, arrival and completion, checklists, and equipment or invoice handoff, separate from the office ServiceTitan job file.",
      sources: ["https://developer.servicetitan.io/"]
    }
  },
  bluon: {
    kind: "bluon",
    label: "Bluon",
    idPrefix: "blu",
    inboundDir: "data/inbound/bluon",
    entities: ["equipment", "pricebook", "job", "invoice"],
    objectMap: { Model: "equipment", Part: "pricebook", DiagnosticNote: "job", Order: "invoice" },
    api: fieldApi(
      "https://docs.bluon.com/api",
      "Bluon publishes a partner API (Bearer token and partner slug issued by Bluon) for model and parts lookup. Production host and slug are not a single public default, so this runtime ships file drop only.",
      "partner-gated"
    ),
    writebackPermission: "bluon.writeback",
    honesty: `File drop of model/serial lookup, diagnostic notes, parts cross-reference, and order exports. The documented partner API is not called. ${NOT_LIVE}`,
    selection: {
      reason: "HVAC model and serial lookup with tech-support notes, parts cross-reference, and order exports the shop saves locally.",
      sources: ["https://docs.bluon.com/api", "https://docs.bluon.com/api/model-search", "https://docs.bluon.com/api/parts-search"]
    }
  },
  "fieldpiece-app": {
    kind: "fieldpiece-app",
    label: "Fieldpiece App",
    idPrefix: "fpa",
    inboundDir: "data/inbound/fieldpiece-app",
    entities: ["job", "equipment", "technician"],
    objectMap: { Session: "job", Equipment: "equipment", Technician: "technician" },
    api: fieldApi(
      "https://www.fieldpiece.com/news-articles/job-link-app-features-you-might-be-missing/",
      "Job Link publishes in-app reports and share sheets. No public read API was found, so measurement exports are file drop only.",
      "no-public-api"
    ),
    writebackPermission: "fieldpiece-app.writeback",
    honesty: `File drop of Job Link / Fieldpiece sessions. Manifold, superheat, subcooling, psychrometer, airflow, and clamp readings stay on the session payload. ${NOT_LIVE}`,
    selection: {
      reason: "Fieldpiece Job Link diagnostic measurements linked to a job and the equipment under test, from a shop-saved export.",
      sources: ["https://www.fieldpiece.com/product-category/job-link-system/", "https://www.fieldpiece.com/news-articles/job-link-app-features-you-might-be-missing/"]
    }
  },
  ...distributorSpecs()
} as unknown as Record<Wave3Kind, Wave3Spec>;

function distributorSpecs(): Record<string, Wave3Spec> {
  const rows: Array<[Wave3Kind, string, string, string, string]> = [
    ["ferguson", "Ferguson", "fgn", "https://www.ferguson.com/", "HVAC and plumbing wholesaler catalog, price sheet, availability, and purchase-order exports."],
    ["johnstone", "Johnstone Supply", "jns", "https://www.johnstonesupply.com/", "HVAC wholesale catalog and restock exports for a shop account."],
    ["carrier-enterprise", "Carrier Enterprise", "ce", "https://www.carrierenterprise.com/", "Carrier Enterprise (CE) equipment and parts catalog, price, and PO exports."],
    ["trane-supply", "Trane Supply", "trn", "https://www.tranesupply.com/", "Trane Supply catalog, price sheet, and purchase-order exports."],
    ["lennoxpros", "LennoxPROs", "lnx", "https://www.lennoxpros.com/", "LennoxPROs dealer catalog, price, and restock exports."],
    ["supplyhouse", "SupplyHouse.com", "sh", "https://www.supplyhouse.com/", "SupplyHouse.com catalog and PO file drop. Public product-page lookup stays a separate read-only GET and is not this inbound pull."],
    ["winsupply", "Winsupply", "win", "https://www.winsupply.com/", "Winsupply plumbing and HVAC wholesale catalog and PO exports."],
    ["hajoca", "Hajoca", "haj", "https://www.hajoca.com/", "Hajoca plumbing wholesale catalog, availability, and restock exports."],
    ["re-michel", "R.E. Michel", "rem", "https://www.remichel.com/", "R.E. Michel HVAC wholesale catalog, price, and PO exports."],
    ["baker", "Baker Distributing", "bkr", "https://www.bakerdist.com/", "Baker Distributing HVAC catalog, price sheet, and restock exports."],
    ["watsco", "Watsco / Gemaire", "wat", "https://www.watsco.com/", "Watsco and Gemaire distribution catalog, price, and PO exports."],
    ["graybar", "Graybar", "gry", "https://www.graybar.com/", "Graybar electrical wholesale catalog, availability, and purchase-order exports."],
    ["rexel", "Rexel", "rxl", "https://www.rexelusa.com/", "Rexel electrical catalog, price sheet, and restock exports."],
    ["ced", "CED", "ced", "https://www.ced.com/", "Consolidated Electrical Distributors catalog, price, and PO exports."],
    ["wesco", "WESCO / Anixter", "wsc", "https://www.wesco.com/", "WESCO and Anixter electrical and industrial catalog, availability, and PO exports."],
    ["grainger", "Grainger", "grg", "https://www.grainger.com/", "Grainger industrial and MRO catalog, price, and purchase-order exports. Account APIs are not called."]
  ];
  const out: Record<string, Wave3Spec> = {};
  for (const [kind, label, idPrefix, docsUrl, reason] of rows) {
    out[kind] = {
      kind,
      label,
      idPrefix,
      inboundDir: `data/inbound/${kind}`,
      entities: ["pricebook", "invoice"],
      objectMap: { CatalogItem: "pricebook", PriceSheet: "pricebook", PurchaseOrder: "invoice" },
      api: {
        status: "no-public-api",
        livePull: false,
        docsUrl,
        auth: "No self-serve public catalog API is called. A shop account export is dropped in as a file.",
        access: `${label} inbound is a shop-saved catalog, price sheet, availability, and purchase-order or restock export. Account portals are not scraped and are not called.`
      },
      writebackPermission: `${kind}.writeback`,
      honesty: `File drop only. Purchase orders are admitted as invoice rows (poNumber, status, total) because the normalized set has no purchase-order type. Availability stays on the catalog row. Writes off by default. ${NOT_LIVE}`,
      selection: {
        reason,
        sources: kind === "watsco" ? [docsUrl, "https://www.gemaire.com/"] : [docsUrl]
      }
    };
  }
  return out;
}

export interface Wave3Mapping {
  mappingConfidence: "documented" | "partial" | "guessed";
  mappingSources: string[];
  mappingNote: string;
}

const GUESSED_DIST =
  "No published field list was found for this shop export. The mapper reads common sku, description, price, available, and poNumber columns, so it needs a real shop export to confirm.";

export const WAVE3_MAPPING: Record<Wave3Kind, Wave3Mapping> = {
  homepro: {
    mappingConfidence: "guessed",
    mappingSources: ["https://thehomeproaiapp.com/integrations"],
    mappingNote: "No published HomePro field list was found. The mapper reads common job, client, and invoice columns, so it needs a real shop export to confirm."
  },
  "servicetitan-field-app": {
    mappingConfidence: "partial",
    mappingSources: ["https://developer.servicetitan.io/"],
    mappingNote:
      "Arrival and completion timestamps follow status, arrivedAt, and completedAt names used in ServiceTitan appointment exports. The mobile checklist column list is not fully published, so checklist fields stay nested on the appointment and were not schema-checked field by field. File drop only."
  },
  bluon: {
    mappingConfidence: "partial",
    mappingSources: ["https://docs.bluon.com/api", "https://docs.bluon.com/api/parts-search", "https://docs.bluon.com/api/model-search"],
    mappingNote:
      "Model and part rows read id, number, description, brand, and updated_at from the published Bluon API reference. Diagnostic-note and order export columns are not in that parts schema. Partner tokens are not called from this runtime."
  },
  "fieldpiece-app": {
    mappingConfidence: "guessed",
    mappingSources: ["https://www.fieldpiece.com/news-articles/job-link-app-features-you-might-be-missing/"],
    mappingNote:
      "No published Job Link export field list was found. Readings (pressures, superheat, subcooling, psychrometer, airflow, clamp amps) stay on the session payload. The mapper needs a real shop export to confirm column names."
  },
  ferguson: distMap("https://www.ferguson.com/"),
  johnstone: distMap("https://www.johnstonesupply.com/"),
  "carrier-enterprise": distMap("https://www.carrierenterprise.com/"),
  "trane-supply": distMap("https://www.tranesupply.com/"),
  lennoxpros: distMap("https://www.lennoxpros.com/"),
  supplyhouse: distMap("https://www.supplyhouse.com/"),
  winsupply: distMap("https://www.winsupply.com/"),
  hajoca: distMap("https://www.hajoca.com/"),
  "re-michel": distMap("https://www.remichel.com/"),
  baker: distMap("https://www.bakerdist.com/"),
  watsco: distMap("https://www.watsco.com/"),
  graybar: distMap("https://www.graybar.com/"),
  rexel: distMap("https://www.rexelusa.com/"),
  ced: distMap("https://www.ced.com/"),
  wesco: distMap("https://www.wesco.com/"),
  grainger: distMap("https://www.grainger.com/")
};

function distMap(url: string): Wave3Mapping {
  return { mappingConfidence: "guessed", mappingSources: [url], mappingNote: GUESSED_DIST };
}
