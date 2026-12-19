import { PLATFORM_KINDS, PLATFORM_SPECS, type PlatformKind } from "./catalog.js";

/**
 * Field apps and distributors exposed beside the existing platform peers.
 * ServiceTitan stays the existing first-class inbound (data/inbound/servicetitan),
 * not a second platform kind. Jobber stays the existing jobber peer.
 */

export const FIELD_APP_KINDS = ["jobber", "homepro", "housecallpro", "servicetitan-field-app", "bluon", "fieldpiece-app"] as const satisfies readonly PlatformKind[];

export const DISTRIBUTOR_KINDS = [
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
] as const satisfies readonly PlatformKind[];

export type TetherRole = "field-office" | "field-app" | "distributor" | "books";

export interface TetherCard {
  kind: string;
  label: string;
  role: TetherRole;
  mode: "file-drop" | "file-drop+read-pull";
  mappingConfidence: "documented" | "partial" | "guessed";
  folder: string;
  livePull: boolean;
  writeback: string;
  note: string;
}

const BOOKS = new Set(["square", "quickbooks"]);

function fromPlatform(kind: PlatformKind, role: TetherRole): TetherCard {
  const spec = PLATFORM_SPECS[kind];
  return {
    kind,
    label: spec.label,
    role,
    mode: spec.api.livePull ? "file-drop+read-pull" : "file-drop",
    mappingConfidence: spec.mappingConfidence,
    folder: spec.inboundDir,
    livePull: spec.api.livePull,
    writeback: spec.writebackPermission,
    note: spec.honesty
  };
}

export function fieldTetherCards(): TetherCard[] {
  const servicetitan: TetherCard = {
    kind: "servicetitan",
    label: "ServiceTitan",
    role: "field-office",
    mode: "file-drop",
    mappingConfidence: "partial",
    folder: "data/inbound/servicetitan",
    livePull: false,
    writeback: "servicetitan.writeback",
    note: "Existing first-class inbound. The partner API is not called from this runtime. File drop of the shop's own export. Writes require operator approval and are off by default. Not tested against a live tenant."
  };
  return [servicetitan, ...FIELD_APP_KINDS.map((kind) => fromPlatform(kind, "field-app"))];
}

export function distributorCards(): TetherCard[] {
  return DISTRIBUTOR_KINDS.map((kind) => fromPlatform(kind, "distributor"));
}

export function allTetherCards(): TetherCard[] {
  const seen = new Set<string>();
  const cards: TetherCard[] = [];
  for (const card of [...fieldTetherCards(), ...distributorCards(), ...PLATFORM_KINDS.map((kind) => fromPlatform(kind, BOOKS.has(kind) ? "books" : DISTRIBUTOR_KINDS.includes(kind as (typeof DISTRIBUTOR_KINDS)[number]) ? "distributor" : "field-app"))]) {
    if (seen.has(card.kind)) continue;
    seen.add(card.kind);
    cards.push(card);
  }
  return cards;
}
