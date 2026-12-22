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
import { buildGrowthBoard, SAMPLE_AD_PERFORMANCE_LOGS } from "../src/domain/growth-engine.js";
import { PUBLIC_LATTICE_SAMPLE } from "../src/domain/ops-expansion-sample.js";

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
    expect(verify.valid).toBe(true);
    expect(verify.checkedCount).toBe(2);
    expect(verify.brokenAtSeq).toBeNull();
    expect(verify.reason).toBeNull();
    expect(verify.count).toBe(2);
    expect(verify.tipHash).toBe(lattice.tipHash);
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

  it("verifies growth calibration nodes on the SHA-256 lattice", () => {
    const board = buildGrowthBoard({ adPerformanceLogs: SAMPLE_AD_PERFORMANCE_LOGS });
    const calibration = board.lattice.entries.filter((entry) => entry.domain === "ad_calibration");
    expect(calibration.length).toBeGreaterThan(0);
    expect(calibration.every((entry) => entry.originalOptions.some((option) => option.id === "baseline_prior"))).toBe(true);
    expect(verifyDecisionLattice(board.lattice.entries, board.lattice.genesis, {
      expectedTipHash: board.lattice.tipHash,
      expectedCount: board.lattice.count
    })).toMatchObject({
      valid: true,
      checkedCount: board.lattice.entries.length,
      brokenAtSeq: null,
      reason: null
    });
    expect(PUBLIC_LATTICE_SAMPLE.verify.valid).toBe(true);
    expect(PUBLIC_LATTICE_SAMPLE.lattice.entries.some((entry) => entry.domain === "ad_calibration")).toBe(true);
  });
});
