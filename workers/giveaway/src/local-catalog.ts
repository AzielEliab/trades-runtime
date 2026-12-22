/**
 * What the local package carries (TR-WORKER-CATALOG-2026-10-19), described for
 * the read-only public tools. This Worker runs none of it: every module and
 * platform peer below runs only in the local runtime on the operator machine,
 * against the operator's own files. No tenant data is here and nothing is
 * written. No platform peer has been tested against a live tenant.
 * Platform peers are derived from src/spine/platforms/catalog.ts.
 * Kept in sync by test/worker-catalog-sync.test.ts in the root package.
 */

import { PLATFORM_KINDS, PLATFORM_SPECS } from "../../../src/spine/platforms/catalog.js";
import { distributorCards, fieldTetherCards, type TetherCard } from "../../../src/spine/platforms/tether-roster.js";

export type LocalMode = "file-drop+read-pull" | "file-drop";
export type MappingConfidence = "documented" | "partial" | "guessed";

export const LOCAL_MODULES: ReadonlyArray<{ slug: string; summary: string }> = [
  { slug: "refrigerant-log", summary: "EPA Section 608 / AIM Act refrigerant log: charged, recovered, reclaimed; leak-rate trigger alerts from the shop's own log." },
  { slug: "permits-board", summary: "Permits and inspections per job and jurisdiction, with shop-entered rules." },
  { slug: "agreements-board", summary: "Maintenance agreements: renewals due, missed tune-ups, not visited; revenue at risk only from prices the shop supplies." },
  { slug: "warranty-claims", summary: "Parts replaced under warranty with no claim, and claim status aging." },
  { slug: "truck-stock-tomorrow", summary: "Counted van stock vs the parts tomorrow's scheduled jobs need; uncounted stays unknown." },
  { slug: "callback-root-cause", summary: "Callbacks linked to the original job only by explicit reference; rollups by tech, part, model, install step." },
  { slug: "shop-inventory", summary: "Truck and in-house warehouse on-hand, reserved, par, distributor, and last counted. Uncounted stays unknown. Transfer recommendations only." },
  { slug: "gps-dispatch", summary: "Right-tech ranking from shop-supplied trade, certification, truck parts, coordinates, and SLA. Not a live GPS feed." },
  { slug: "eta-clock", summary: "Office ETA countdown: current job remaining plus estimated drive, on_time, tight, or behind." },
  { slug: "revenue-goals", summary: "Daily, weekly, monthly, quarterly, and annual revenue targets versus shop-supplied actuals and elapsed pace." },
  { slug: "growth-engine", summary: "Top-sold ranking, season-aware promo suggestions, realistic channel CPL priors, ad performance monitor, self-calibration, shadow campaign ROI, and approval-gated local execute." },
  { slug: "ollama-advisor", summary: "Local Ollama advisements grounded in a shop snapshot. Deterministic fallback when Ollama is offline. Public Worker preview only." },
  { slug: "client-map-5d", summary: "5D Map calibrated for trades by ZIP boundaries. 4D base plus trade and dispatch/promo calibration. Does not modify aziel-runtime." },
  { slug: "decision-lattice", summary: "Append-only SHA-256 hash-chain lattice of original options, choices, rationale, and parent links." }
];

export const LOCAL_PLATFORM_PEERS: ReadonlyArray<{ kind: string; label: string; mode: LocalMode; mappingConfidence: MappingConfidence }> = PLATFORM_KINDS.map((kind) => {
  const spec = PLATFORM_SPECS[kind];
  return {
    kind,
    label: spec.label,
    mode: spec.api.livePull ? "file-drop+read-pull" : "file-drop",
    mappingConfidence: spec.mappingConfidence
  };
});

export const FIELD_TETHERS: readonly TetherCard[] = fieldTetherCards();
export const DISTRIBUTOR_PEERS: readonly TetherCard[] = distributorCards();

export const LOCAL_CATALOG_NOTE =
  "Local package only. These modules and platform peers run on the operator machine against the operator's own exports or optional read-only pulls (token from a local env var). Every admitted row is MEDIUM, UNVERIFIED. Writes go through the local approval gate, off by default. mappingConfidence: documented = field names checked against the vendor's published schema; partial = some published; guessed = confirm with a real export. Not tested against a live tenant.";
