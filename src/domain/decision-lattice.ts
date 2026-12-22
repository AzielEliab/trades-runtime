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
  tipHash: string;
  count: number;
  live_backends: false;
  tenant_data: false;
  writes: false;
}

export interface LatticeVerifyResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string | null;
  tipHash: string;
  count: number;
}

export interface LatticeVerifyOptions {
  expectedTipHash?: string;
  expectedCount?: number;
}

export interface LatticeManifest {
  genesis: string;
  tipHash: string;
  count: number;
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
    tipHash: LATTICE_GENESIS,
    count: 0,
    live_backends: false,
    tenant_data: false,
    writes: false
  };
}

function assertLatticeNodeInput(input: LatticeNodeInput): void {
  if (!(LATTICE_DOMAINS as readonly string[]).includes(input.domain)) {
    throw new Error(`unknown lattice domain: ${String(input.domain)}`);
  }
  if (!Array.isArray(input.originalOptions) || input.originalOptions.length === 0) {
    throw new Error("originalOptions must be a non-empty list");
  }
  if (!input.originalOptions.some((option) => option.id === input.chosenOptionId)) {
    throw new Error(`chosenOptionId is not in originalOptions: ${input.chosenOptionId}`);
  }
}

export function appendLatticeNode(lattice: DecisionLattice, input: LatticeNodeInput): DecisionLattice {
  assertLatticeNodeInput(input);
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
  const entries = [...lattice.entries, node];
  return { ...lattice, entries, tipHash: node.entryHash, count: entries.length };
}

export function latticeManifest(lattice: DecisionLattice): LatticeManifest {
  return {
    genesis: lattice.genesis,
    tipHash: lattice.entries.at(-1)?.entryHash ?? lattice.genesis,
    count: lattice.entries.length
  };
}

export function verifyDecisionLattice(
  entries: readonly LatticeNode[],
  genesis = LATTICE_GENESIS,
  options?: LatticeVerifyOptions
): LatticeVerifyResult {
  const tipHash = entries.at(-1)?.entryHash ?? genesis;
  const count = entries.length;
  if (options?.expectedCount != null && options.expectedCount !== count) {
    return { valid: false, checkedCount: 0, brokenAtSeq: count || null, reason: "truncated or unexpected lattice count", tipHash, count };
  }
  if (options?.expectedTipHash && options.expectedTipHash !== tipHash) {
    return { valid: false, checkedCount: 0, brokenAtSeq: count || null, reason: "truncated or unexpected lattice tip", tipHash, count };
  }
  let prev = genesis;
  const seen = new Set<string>([genesis]);
  for (let index = 0; index < entries.length; index += 1) {
    const node = entries[index]!;
    const expectedSeq = index + 1;
    if (!(LATTICE_DOMAINS as readonly string[]).includes(node.domain)) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "unknown domain", tipHash, count };
    }
    if (!Array.isArray(node.originalOptions) || node.originalOptions.length === 0) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "empty originalOptions", tipHash, count };
    }
    if (!node.originalOptions.some((option) => option.id === node.chosenOptionId)) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "chosenOptionId not in originalOptions", tipHash, count };
    }
    if (node.seq !== expectedSeq) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "reordered or missing sequence", tipHash, count };
    }
    if (node.prevHash !== prev) {
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "broken prevHash chain", tipHash, count };
    }
    for (const parent of node.parentHashes) {
      if (!seen.has(parent)) {
        return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "broken parent link", tipHash, count };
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
      return { valid: false, checkedCount: index, brokenAtSeq: node.seq, reason: "mutated option, choice, or payload", tipHash, count };
    }
    seen.add(node.entryHash);
    prev = node.entryHash;
  }
  return { valid: true, checkedCount: entries.length, brokenAtSeq: null, reason: null, tipHash, count };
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
