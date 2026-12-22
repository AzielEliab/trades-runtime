/**
 * Append-only SHA-256 hash-chain decision lattice.
 * Linear prevHash plus parentHashes make a DAG across domains.
 * Canonical sorted-key JSON is hashed. Tampering any option, choice, order, or parent link fails verify.
 */

import { sha256Canonical } from "../core/sha256-hex.js";

export const LATTICE_DOMAINS = [
  "gps_dispatch",
  "growth_shadow",
  "growth_execute",
  "ad_calibration",
  "seasonal_promo",
  "inventory_transfer",
  "ollama_advisor",
  "operator_override"
] as const;

export type LatticeDomain = (typeof LATTICE_DOMAINS)[number];

export interface LatticeOption {
  id: string;
  label: string;
  score: number | null;
  metrics: Record<string, number | string | boolean | null>;
  reasons: string[];
}

export interface LatticeNodeInput {
  id?: string;
  timestampIso: string;
  domain: LatticeDomain;
  actor: string;
  input: unknown;
  originalOptions: LatticeOption[];
  chosenOptionId: string;
  choice: string;
  rationale: string[];
  parentHashes?: string[];
}

export interface LatticeNode {
  id: string;
  seq: number;
  timestampIso: string;
  domain: LatticeDomain;
  actor: string;
  inputHash: string;
  originalOptions: LatticeOption[];
  chosenOptionId: string;
  choice: string;
  rationale: string[];
  prevHash: string;
  parentHashes: string[];
  entryHash: string;
}

export interface DecisionLattice {
  product: "trades-runtime";
  author: "Aziel Eliab";
  genesis: string;
  entries: LatticeNode[];
  live_backends: false;
  tenant_data: false;
  writes: false;
}

export interface LatticeVerifyResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string | null;
}

export const LATTICE_GENESIS = sha256Canonical({ product: "trades-runtime", kind: "decision-lattice-genesis" });

function payloadForHash(node: Omit<LatticeNode, "entryHash">): Record<string, unknown> {
  return {
    id: node.id,
    seq: node.seq,
    timestampIso: node.timestampIso,
    domain: node.domain,
    actor: node.actor,
    inputHash: node.inputHash,
    originalOptions: node.originalOptions,
    chosenOptionId: node.chosenOptionId,
    choice: node.choice,
    rationale: node.rationale,
    prevHash: node.prevHash,
    parentHashes: node.parentHashes
  };
}

export function hashLatticeNode(node: Omit<LatticeNode, "entryHash">): string {
  return sha256Canonical(payloadForHash(node));
}

export function emptyDecisionLattice(): DecisionLattice {
  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    genesis: LATTICE_GENESIS,
    entries: [],
    live_backends: false,
    tenant_data: false,
    writes: false
  };
}

export function appendLatticeNode(lattice: DecisionLattice, input: LatticeNodeInput): DecisionLattice {
  const seq = lattice.entries.length + 1;
  const prevHash = lattice.entries.at(-1)?.entryHash ?? lattice.genesis;
  const parentHashes = [...(input.parentHashes ?? [])];
  const known = new Set(lattice.entries.map((entry) => entry.entryHash));
  for (const parent of parentHashes) {
    if (!known.has(parent) && parent !== lattice.genesis) {
      throw new Error(`parent hash is not on the lattice: ${parent}`);
    }
  }
  const draft: Omit<LatticeNode, "entryHash"> = {
    id: input.id ?? `lat-${seq}`,
    seq,
    timestampIso: input.timestampIso,
    domain: input.domain,
    actor: input.actor,
    inputHash: sha256Canonical(input.input),
    originalOptions: input.originalOptions.map((option) => ({
      ...option,
      metrics: { ...option.metrics },
      reasons: [...option.reasons]
    })),
    chosenOptionId: input.chosenOptionId,
    choice: input.choice,
    rationale: [...input.rationale],
    prevHash,
    parentHashes
  };
  const node: LatticeNode = { ...draft, entryHash: hashLatticeNode(draft) };
  return { ...lattice, entries: [...lattice.entries, node] };
}

export function verifyDecisionLattice(entries: readonly LatticeNode[], genesis = LATTICE_GENESIS): LatticeVerifyResult {
  let prev = genesis;
  const seen = new Set<string>([genesis]);
  for (let index = 0; index < entries.length; index += 1) {
    const node = entries[index]!;
    const expectedSeq = index + 1;
    if (node.seq !== expectedSeq) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "reordered or missing sequence" };
    }
    if (node.prevHash !== prev) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "broken prevHash chain" };
    }
    for (const parent of node.parentHashes) {
      if (!seen.has(parent)) {
        return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "broken parent link" };
      }
    }
    const expected = hashLatticeNode({
      id: node.id,
      seq: node.seq,
      timestampIso: node.timestampIso,
      domain: node.domain,
      actor: node.actor,
      inputHash: node.inputHash,
      originalOptions: node.originalOptions,
      chosenOptionId: node.chosenOptionId,
      choice: node.choice,
      rationale: node.rationale,
      prevHash: node.prevHash,
      parentHashes: node.parentHashes
    });
    if (expected !== node.entryHash) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "mutated option, choice, or payload" };
    }
    seen.add(node.entryHash);
    prev = node.entryHash;
  }
  return { valid: true, checkedCount: entries.length, brokenAtSeq: null, reason: null };
}

export function latticeTip(lattice: DecisionLattice): string {
  return lattice.entries.at(-1)?.entryHash ?? lattice.genesis;
}

export function findLatticeHash(lattice: DecisionLattice, domain: LatticeDomain): string | null {
  for (let i = lattice.entries.length - 1; i >= 0; i -= 1) {
    if (lattice.entries[i]?.domain === domain) return lattice.entries[i]!.entryHash;
  }
  return null;
}
