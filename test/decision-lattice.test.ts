import { describe, expect, it } from "vitest";
import {
  appendLatticeNode,
  emptyDecisionLattice,
  verifyDecisionLattice,
  type LatticeNode
} from "../src/domain/decision-lattice.js";
import { sha256Canonical, sha256Hex } from "../src/core/sha256-hex.js";
import { createHash } from "node:crypto";
import { canonicalJson } from "../src/core/hash.js";

describe("decision lattice", () => {
  it("matches Node SHA-256 for canonical payloads", () => {
    const payload = { b: 2, a: 1 };
    expect(sha256Canonical(payload)).toBe(createHash("sha256").update(canonicalJson(payload)).digest("hex"));
    expect(sha256Hex("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
  });

  it("appends a linear chain with parent DAG links and verifies", () => {
    let lattice = emptyDecisionLattice();
    lattice = appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:00:00.000Z",
      domain: "gps_dispatch",
      actor: "test",
      input: { call: "demo" },
      originalOptions: [
        { id: "a", label: "Tech A", score: 9, metrics: { miles: 2 }, reasons: ["closer"] },
        { id: "b", label: "Tech B", score: 4, metrics: { miles: 8 }, reasons: ["farther"] }
      ],
      chosenOptionId: "a",
      choice: "Tech A",
      rationale: ["Highest score"]
    });
    const parent = lattice.entries[0]!.entryHash;
    lattice = appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:01:00.000Z",
      domain: "inventory_transfer",
      actor: "test",
      input: { sku: "CAP-455" },
      originalOptions: [{ id: "move", label: "Move", score: 1, metrics: {}, reasons: ["below par"] }],
      chosenOptionId: "move",
      choice: "Move capacitor",
      rationale: ["Truck short"],
      parentHashes: [parent]
    });
    const verify = verifyDecisionLattice(lattice.entries, lattice.genesis);
    expect(verify).toEqual({ valid: true, checkedCount: 2, brokenAtSeq: null, reason: null });
  });

  it("detects mutated options, altered choice, reordered nodes, and broken parents", () => {
    let lattice = emptyDecisionLattice();
    lattice = appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:00:00.000Z",
      domain: "seasonal_promo",
      actor: "test",
      input: { season: "winter" },
      originalOptions: [{ id: "p1", label: "Freeze kit", score: 3, metrics: {}, reasons: ["top sold"] }],
      chosenOptionId: "p1",
      choice: "Freeze kit",
      rationale: ["winter"]
    });
    lattice = appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:01:00.000Z",
      domain: "growth_shadow",
      actor: "test",
      input: { budget: 100 },
      originalOptions: [{ id: "hold", label: "Hold", score: 1, metrics: {}, reasons: ["balanced"] }],
      chosenOptionId: "hold",
      choice: "Hold",
      rationale: ["pace"],
      parentHashes: [lattice.entries[0]!.entryHash]
    });

    const mutated = lattice.entries.map((entry, index) =>
      index === 0 ? { ...entry, originalOptions: [{ ...entry.originalOptions[0]!, score: 99 }] } : entry
    );
    expect(verifyDecisionLattice(mutated, lattice.genesis).valid).toBe(false);

    const altered = lattice.entries.map((entry, index) => (index === 0 ? { ...entry, choice: "Other" } : entry));
    expect(verifyDecisionLattice(altered, lattice.genesis).reason).toMatch(/mutated/);

    const reordered = [lattice.entries[1]!, lattice.entries[0]!] as LatticeNode[];
    expect(verifyDecisionLattice(reordered, lattice.genesis).valid).toBe(false);

    const brokenParent = lattice.entries.map((entry, index) =>
      index === 1 ? { ...entry, parentHashes: ["deadbeef"] } : entry
    );
    expect(verifyDecisionLattice(brokenParent, lattice.genesis).reason).toMatch(/parent/);
  });
});
