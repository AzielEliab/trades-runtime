/**
 * Public Worker sample payloads for growth, Ollama, 5D Map, and the decision lattice.
 * Invented figures. Chicago-area 606xx demo ZIPs. No tenant data.
 */

import { OPS_SAMPLE, SAMPLE_AS_OF, SAMPLE_DEMO_BANNER } from "./ops-sample.js";
import {
  appendLatticeNode,
  emptyDecisionLattice,
  verifyDecisionLattice,
  type DecisionLattice
} from "./decision-lattice.js";
import { buildGrowthBoard, type GrowthBoard } from "./growth-engine.js";
import { previewPublicOllama, snapshotFromGrowth, type OllamaAdviseResult } from "./ollama-advisor.js";
import { buildClientMap5d, type ClientMap5dBoard } from "./client-map-5d.js";

export interface LatticeSample {
  banner: typeof SAMPLE_DEMO_BANNER;
  dataLabel: "sample-demo";
  live_backends: false;
  tenant_data: false;
  pilot_started: false;
  field_claim: false;
  pages: "off";
  lattice: DecisionLattice;
  verify: ReturnType<typeof verifyDecisionLattice>;
  integrityBadge: "Verified SHA-256 Lattice" | "Tamper Detected";
}

function recordDispatchAndInventory(lattice: DecisionLattice): DecisionLattice {
  let next = lattice;
  for (const row of OPS_SAMPLE.dispatch.calls.slice(0, 2)) {
    const options = row.candidates.map((tech) => ({
      id: tech.technicianId,
      label: tech.technicianName,
      score: tech.score,
      metrics: {
        miles: tech.miles,
        driveMinutes: tech.driveMinutes,
        parts: tech.breakdown.parts,
        sla: tech.breakdown.sla
      },
      reasons: tech.explanation
    }));
    const chosen = row.candidates[0];
    next = appendLatticeNode(next, {
      timestampIso: SAMPLE_AS_OF,
      domain: "gps_dispatch",
      actor: "gps-dispatch",
      input: { callId: row.call.id, trade: row.call.trade },
      originalOptions: options.length ? options : [{ id: "none", label: "No candidate", score: 0, metrics: {}, reasons: ["No ranked tech"] }],
      chosenOptionId: chosen?.technicianId ?? "none",
      choice: chosen ? `${chosen.technicianName} for ${row.call.id}` : "No dispatch choice",
      rationale: [
        "Score trade and certs, parts readiness, drive, and SLA.",
        "Keep every candidate on the original options list.",
        "Choose the top ranked technician. Auto-dispatch stays off."
      ]
    });
  }
  const inventoryParents = next.entries.filter((entry) => entry.domain === "gps_dispatch").map((entry) => entry.entryHash);
  for (const transfer of OPS_SAMPLE.inventory.transfers.slice(0, 2)) {
    next = appendLatticeNode(next, {
      timestampIso: SAMPLE_AS_OF,
      domain: "inventory_transfer",
      actor: "shop-inventory",
      input: transfer,
      originalOptions: [
        {
          id: `${transfer.sku}-transfer`,
          label: `Move ${transfer.quantity} ${transfer.partName}`,
          score: transfer.quantity,
          metrics: { quantity: transfer.quantity, sku: transfer.sku },
          reasons: [transfer.reason]
        },
        {
          id: `${transfer.sku}-hold`,
          label: "Hold warehouse stock",
          score: 0,
          metrics: { quantity: 0 },
          reasons: ["Leave counted warehouse stock in place"]
        }
      ],
      chosenOptionId: `${transfer.sku}-transfer`,
      choice: `Recommend ${transfer.quantity} ${transfer.partName} to ${transfer.toTruckName || transfer.toLocationId}`,
      rationale: ["Compare truck available quantity to par and job need.", "Recommend a transfer. Do not move stock automatically."],
      parentHashes: inventoryParents.slice(0, 1)
    });
  }
  return next;
}

export function buildPublicLatticeSample(): LatticeSample {
  let lattice = recordDispatchAndInventory(emptyDecisionLattice());
  const map = buildClientMap5d({ timestampIso: SAMPLE_AS_OF, lattice, parentHashes: lattice.entries.slice(-1).map((entry) => entry.entryHash) });
  lattice = map.lattice;
  const mapHash = lattice.entries.at(-1)?.entryHash;
  const growthBoard = buildGrowthBoard({
    timestampIso: SAMPLE_AS_OF
  });
  lattice = appendLatticeNode(lattice, {
    timestampIso: SAMPLE_AS_OF,
    domain: "seasonal_promo",
    actor: "growth-engine",
    input: { season: growthBoard.season, top: growthBoard.topSold.slice(0, 3).map((row) => row.sku) },
    originalOptions: growthBoard.promotions.map((promo) => ({
      id: promo.id,
      label: promo.title,
      score: promo.score,
      metrics: { trade: promo.trade },
      reasons: [promo.reason]
    })),
    chosenOptionId: growthBoard.promotions[0]?.id ?? "none",
    choice: growthBoard.promotions[0]?.title ?? "No promo",
    rationale: ["Rank top-sold items.", "Tie the winter play to those items.", "Link the ZIP map node as a parent."],
    parentHashes: mapHash ? [mapHash] : []
  });
  for (const row of growthBoard.channelCalibration) {
    if (row.calibrationSource === "prior_only") continue;
    lattice = appendLatticeNode(lattice, {
      timestampIso: SAMPLE_AS_OF,
      domain: "ad_calibration",
      actor: "growth-engine",
      input: row,
      originalOptions: [
        {
          id: "baseline_prior",
          label: "Baseline prior",
          score: 0,
          metrics: { cplUsd: row.baselineCplUsd, closeRate: row.baselineCloseRate },
          reasons: [row.priorNote]
        },
        {
          id: "shop_observed_raw",
          label: "Shop observed raw",
          score: row.calibrationSource === "shop_observed" ? 1 : 0,
          metrics: { cplUsd: row.observedCplUsd, closeRate: row.observedCloseRate, observedLeads: row.observedLeads },
          reasons: [`Raw shop CPL ${row.observedCplUsd ?? "n/a"} from ${row.observedLeads} leads.`]
        },
        {
          id: "blended_calibrated",
          label: "Blended calibrated",
          score: 1,
          metrics: { cplUsd: row.calibratedCplUsd, closeRate: row.calibratedCloseRate, shrinkageWeight: row.shrinkageWeight },
          reasons: [`Shrinkage weight ${row.shrinkageWeight} with priorLeadWeight ${row.priorLeadWeight}.`]
        }
      ],
      chosenOptionId: "blended_calibrated",
      choice: `${row.channel} calibrated CPL $${row.calibratedCplUsd} close ${row.calibratedCloseRate} (${row.calibrationSource})`,
      rationale: [
        `Observed ${row.observedLeads} leads across ${row.observedCampaigns} campaigns.`,
        `Shrinkage weight = ${row.observedLeads} / (${row.observedLeads} + ${row.priorLeadWeight}) = ${row.shrinkageWeight}.`,
        `calibrationSource ${row.calibrationSource}. CPL drift ${row.cplDriftPct}%.`,
        "Calibrated rates feed later shadow counterfactuals. Recommendations stay advisory."
      ],
      parentHashes: [lattice.entries.at(-1)!.entryHash]
    });
  }
  const calibrationHash = lattice.entries.at(-1)!.entryHash;
  lattice = appendLatticeNode(lattice, {
    timestampIso: SAMPLE_AS_OF,
    domain: "growth_shadow",
    actor: "growth-engine",
    input: growthBoard.shadow,
    originalOptions: [
      { id: "ramp_up", label: "Ramp up", score: growthBoard.shadow.pace === "ramp_up" ? 1 : 0, metrics: { pace: "ramp_up" }, reasons: [growthBoard.shadow.paceReason] },
      { id: "hold", label: "Hold", score: growthBoard.shadow.pace === "hold" ? 1 : 0, metrics: { pace: "hold" }, reasons: [growthBoard.shadow.paceReason] },
      { id: "throttle_down", label: "Throttle down", score: growthBoard.shadow.pace === "throttle_down" ? 1 : 0, metrics: { pace: "throttle_down" }, reasons: [growthBoard.shadow.paceReason] }
    ],
    chosenOptionId: growthBoard.shadow.pace,
    choice: `Shadow ROI ${growthBoard.shadow.roi ?? "n/a"}`,
    rationale: ["Shadow projections stay speculative.", "Leads use calibrated channel CPL.", "executed remains false."],
    parentHashes: [calibrationHash]
  });
  const shadowHash = lattice.entries.at(-1)!.entryHash;
  lattice = appendLatticeNode(lattice, {
    timestampIso: SAMPLE_AS_OF,
    domain: "growth_execute",
    actor: "growth-engine",
    input: growthBoard.execute,
    originalOptions: [
      { id: "refuse", label: "Refuse execute", score: 1, metrics: { executed: false }, reasons: [growthBoard.execute.reason] },
      { id: "approve-local", label: "Approve local pack", score: 0, metrics: { executed: false }, reasons: ["Public Worker never executes"] }
    ],
    chosenOptionId: "refuse",
    choice: "Execute refused",
    rationale: [growthBoard.execute.reason, "writeBack refused"],
    parentHashes: [shadowHash]
  });
  const verify = verifyDecisionLattice(lattice.entries, lattice.genesis, {
    expectedTipHash: lattice.tipHash,
    expectedCount: lattice.count
  });
  return {
    banner: SAMPLE_DEMO_BANNER,
    dataLabel: "sample-demo",
    live_backends: false,
    tenant_data: false,
    pilot_started: false,
    field_claim: false,
    pages: "off",
    lattice,
    verify,
    integrityBadge: verify.valid ? "Verified SHA-256 Lattice" : "Tamper Detected"
  };
}

export function buildPublicGrowthSample(): GrowthBoard & { banner: string } {
  const latticeSample = buildPublicLatticeSample();
  const board = buildGrowthBoard({
    timestampIso: SAMPLE_AS_OF
  });
  return { ...board, banner: SAMPLE_DEMO_BANNER, lattice: latticeSample.lattice };
}

export function buildPublicMapSample(): ClientMap5dBoard {
  return buildClientMap5d({ timestampIso: SAMPLE_AS_OF, season: "all", metric: "client_density", trade: "all" });
}

export function buildPublicOllamaSample(): OllamaAdviseResult {
  const growth = buildGrowthBoard({ timestampIso: SAMPLE_AS_OF });
  return previewPublicOllama(
    {
      mode: "morning_huddle",
      snapshot: snapshotFromGrowth(growth)
    },
    SAMPLE_AS_OF
  );
}

export const PUBLIC_GROWTH_SAMPLE = buildPublicGrowthSample();
export const PUBLIC_MAP_SAMPLE = buildPublicMapSample();
export const PUBLIC_LATTICE_SAMPLE = buildPublicLatticeSample();
export const PUBLIC_OLLAMA_SAMPLE = buildPublicOllamaSample();
