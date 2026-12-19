/**
 * Labeled sample for the public Worker preview.
 * Figures are invented for the demo. They are not a shop, not a tenant, and not a live GPS feed.
 */

import { buildDispatchBoard, haversineRoutingProvider, type DispatchCall, type DispatchTech } from "./gps-dispatch.js";
import { buildEtaBoard, buildEtaClock } from "./eta-clock.js";
import { buildRevenueBoard, type RevenueEntry, type RevenueTarget } from "./revenue-goals.js";
import { analyzeInventory, type InventoryLine, type JobPartNeed } from "./shop-inventory.js";
import { allTetherCards, distributorCards, fieldTetherCards, type TetherCard } from "../spine/platforms/tether-roster.js";

export const SAMPLE_DEMO_BANNER = "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)";

export const SAMPLE_AS_OF = "2026-12-19T15:00:00.000Z";

const provider = haversineRoutingProvider();

const lines: InventoryLine[] = [
  { locationType: "warehouse", locationId: "WH-1", bin: "A-12", truckName: null, sku: "CAP-455", partName: "Capacitor 45/5", trade: "hvac", preferredDistributor: "johnstone", onHand: 14, reserved: 2, minPar: 6, unitCost: 18.4, lastCountedAt: "2026-12-18T18:00:00.000Z" },
  { locationType: "warehouse", locationId: "WH-1", bin: "B-02", truckName: null, sku: "CONT-40", partName: "Contactor 40A", trade: "hvac", preferredDistributor: "re-michel", onHand: 9, reserved: 1, minPar: 4, unitCost: 22, lastCountedAt: "2026-12-18T18:00:00.000Z" },
  { locationType: "warehouse", locationId: "WH-1", bin: "P-4", truckName: null, sku: "TRAP-150", partName: "1.5 in trap", trade: "plumbing", preferredDistributor: "ferguson", onHand: 6, reserved: 0, minPar: 4, unitCost: 7.25, lastCountedAt: "2026-12-18T18:00:00.000Z" },
  { locationType: "warehouse", locationId: "WH-1", bin: "E-1", truckName: null, sku: "BRK-20", partName: "20A breaker", trade: "electrical", preferredDistributor: "graybar", onHand: null, reserved: 0, minPar: 8, unitCost: 6.1, lastCountedAt: null },
  { locationType: "truck", locationId: "truck-1", bin: null, truckName: "HVAC Van 1", sku: "CAP-455", partName: "Capacitor 45/5", trade: "hvac", preferredDistributor: "johnstone", onHand: 2, reserved: 0, minPar: 2, unitCost: 18.4, lastCountedAt: "2026-12-19T11:00:00.000Z" },
  { locationType: "truck", locationId: "truck-1", bin: null, truckName: "HVAC Van 1", sku: "CONT-40", partName: "Contactor 40A", trade: "hvac", preferredDistributor: "re-michel", onHand: 1, reserved: 0, minPar: 1, unitCost: 22, lastCountedAt: "2026-12-19T11:00:00.000Z" },
  { locationType: "truck", locationId: "truck-2", bin: null, truckName: "Plumbing Van 2", sku: "CAP-455", partName: "Capacitor 45/5", trade: "hvac", preferredDistributor: "johnstone", onHand: 0, reserved: 0, minPar: 2, unitCost: 18.4, lastCountedAt: "2026-12-19T11:10:00.000Z" },
  { locationType: "truck", locationId: "truck-2", bin: null, truckName: "Plumbing Van 2", sku: "TRAP-150", partName: "1.5 in trap", trade: "plumbing", preferredDistributor: "ferguson", onHand: 3, reserved: 1, minPar: 2, unitCost: 7.25, lastCountedAt: "2026-12-19T11:10:00.000Z" },
  { locationType: "truck", locationId: "truck-3", bin: null, truckName: "Electrical Van 3", sku: "BRK-20", partName: "20A breaker", trade: "electrical", preferredDistributor: "graybar", onHand: 4, reserved: 0, minPar: 6, unitCost: 6.1, lastCountedAt: "2026-12-19T10:40:00.000Z" },
  { locationType: "truck", locationId: "truck-4", bin: null, truckName: "Sewer Van 4", sku: "CABLE-100", partName: "100 ft cable", trade: "sewer", preferredDistributor: "hajoca", onHand: null, reserved: 0, minPar: 1, unitCost: 84, lastCountedAt: null }
];

const technicians: DispatchTech[] = [
  { id: "demo-tech-hvac", name: "Demo Tech HVAC", trades: ["hvac"], certs: ["epa-608"], truckId: "truck-1", lat: 39.07, lng: -86.15, currentJobRemainingSeconds: 600 },
  { id: "demo-tech-plumb", name: "Demo Tech Plumbing", trades: ["plumbing"], certs: [], truckId: "truck-2", lat: 39.052, lng: -86.15, currentJobRemainingSeconds: 0 },
  { id: "demo-tech-elec", name: "Demo Tech Electrical", trades: ["electrical"], certs: [], truckId: "truck-3", lat: 39.2, lng: -86.15, currentJobRemainingSeconds: 1200 },
  { id: "demo-tech-sewer", name: "Demo Tech Sewer", trades: ["sewer", "plumbing"], certs: [], truckId: "truck-4", lat: 39.09, lng: -86.2, currentJobRemainingSeconds: 0 }
];

const calls: DispatchCall[] = [
  { id: "demo-job-1042", label: "No cool, upstairs", trade: "hvac", status: "scheduled", priority: "emergency", requiredCerts: ["epa-608"], slaEnd: "2026-12-19T16:30:00.000Z", lat: 39.05, lng: -86.15, parts: [{ sku: "CAP-455", partName: "Capacitor 45/5", quantity: 1 }], platform: "jobber", clientName: "Demo Client North", revenue: 480 },
  { id: "demo-job-1048", label: "Kitchen drain slow", trade: "plumbing", status: "en-route", priority: "routine", requiredCerts: [], slaEnd: "2026-12-19T17:00:00.000Z", lat: 39.06, lng: -86.16, parts: [{ sku: "TRAP-150", partName: "1.5 in trap", quantity: 1 }], platform: "housecallpro", clientName: "Demo Client East", revenue: 220 },
  { id: "demo-job-1055", label: "Panel warm breaker", trade: "electrical", status: "on-site", priority: "high", requiredCerts: [], slaEnd: "2026-12-19T16:00:00.000Z", lat: 39.18, lng: -86.14, parts: [{ sku: "BRK-20", partName: "20A breaker", quantity: 2 }], platform: "servicetitan", clientName: "Demo Client South", revenue: 640 },
  { id: "demo-job-1060", label: "Main line backup", trade: "sewer", status: "scheduled", priority: "high", requiredCerts: [], slaEnd: "2026-12-19T18:00:00.000Z", lat: 39.08, lng: -86.22, parts: [{ sku: "CABLE-100", partName: "100 ft cable", quantity: 1 }], platform: "homepro", clientName: "Demo Client West", revenue: 890 },
  { id: "demo-job-990", label: "Maintenance tune-up", trade: "hvac", status: "completed", priority: "routine", requiredCerts: ["epa-608"], slaEnd: null, lat: 39.04, lng: -86.14, parts: [], platform: "jobber", clientName: "Demo Client North", revenue: 189 },
  { id: "demo-job-1010", label: "Callback, same capacitor", trade: "hvac", status: "callback", priority: "high", requiredCerts: ["epa-608"], slaEnd: "2026-12-19T19:00:00.000Z", lat: 39.055, lng: -86.148, parts: [{ sku: "CAP-455", partName: "Capacitor 45/5", quantity: 1 }], platform: "servicetitan-field-app", clientName: "Demo Client North", revenue: 0 }
];

const needs: JobPartNeed[] = calls
  .filter((call) => !/complete/i.test(call.status))
  .flatMap((call) => {
    const tech = technicians.find((row) => row.trades.includes(call.trade));
    return call.parts.map((part) => ({ jobId: call.id, truckId: tech?.truckId ?? null, sku: part.sku, partName: part.partName, quantity: part.quantity }));
  });

const targets: RevenueTarget[] = [
  { horizon: "daily", amount: 4000 },
  { horizon: "weekly", amount: 20000 },
  { horizon: "monthly", amount: 80000 },
  { horizon: "quarterly", amount: 240000 },
  { horizon: "annual", amount: 960000 }
];

const entries: RevenueEntry[] = [
  { at: "2026-12-19T14:10:00.000Z", amount: 189, trade: "hvac", technicianId: "demo-tech-hvac", technicianName: "Demo Tech HVAC" },
  { at: "2026-12-19T13:00:00.000Z", amount: 640, trade: "electrical", technicianId: "demo-tech-elec", technicianName: "Demo Tech Electrical" },
  { at: "2026-12-19T12:20:00.000Z", amount: 220, trade: "plumbing", technicianId: "demo-tech-plumb", technicianName: "Demo Tech Plumbing" },
  { at: "2026-12-17T16:00:00.000Z", amount: 2100, trade: "hvac", technicianId: "demo-tech-hvac", technicianName: "Demo Tech HVAC" },
  { at: "2026-12-02T15:00:00.000Z", amount: 8400, trade: "plumbing", technicianId: "demo-tech-plumb", technicianName: "Demo Tech Plumbing" },
  { at: "2026-11-12T15:00:00.000Z", amount: 18600, trade: "electrical", technicianId: "demo-tech-elec", technicianName: "Demo Tech Electrical" },
  { at: "2026-08-04T15:00:00.000Z", amount: 42000, trade: "sewer", technicianId: "demo-tech-sewer", technicianName: "Demo Tech Sewer" },
  { at: "2026-03-18T15:00:00.000Z", amount: 61000, trade: "hvac", technicianId: "demo-tech-hvac", technicianName: "Demo Tech HVAC" }
];

function nextCallFor(tech: DispatchTech): DispatchCall | undefined {
  return calls.find((call) => call.status !== "completed" && call.trade === tech.trades[0]);
}

function flagList(call: DispatchCall, readiness: string): string[] {
  const flags: string[] = [];
  if (call.priority === "emergency" || call.priority === "high") flags.push("emergency");
  if (call.status === "callback" || call.id === "demo-job-1010") flags.push("warranty");
  if (call.label.toLowerCase().includes("maintenance")) flags.push("agreement");
  if (readiness === "short" || readiness === "warehouse-stop" || readiness === "uncounted") flags.push("missing-parts");
  if (readiness === "short" || readiness === "warehouse-stop") flags.push("below-par");
  return flags;
}

export interface SampleJob {
  id: string;
  label: string;
  trade: string;
  status: string;
  priority: string;
  technicianId: string;
  technicianName: string;
  platform: string;
  clientName: string;
  revenue: number;
  etaStatus: string | null;
  countdown: string | null;
  partsReadiness: string;
  flags: string[];
  search: string;
}

export interface SampleClient {
  id: string;
  name: string;
  trades: string[];
  equipment: string[];
  agreements: string[];
  warranty: boolean;
  lifetimeTotal: number;
  history: string[];
  flags: string[];
}

export interface OpsSample {
  banner: typeof SAMPLE_DEMO_BANNER;
  dataLabel: "sample-demo";
  asOf: string;
  liveGps: false;
  live_backends: false;
  tenant_data: false;
  pilot_started: false;
  field_claim: false;
  pages: "off";
  servicetitan_write: false;
  probooks_write: false;
  note: string;
  technicians: Array<{ id: string; name: string; trades: string[]; truckId: string; truckName: string }>;
  jobs: SampleJob[];
  clients: SampleClient[];
  inventory: ReturnType<typeof analyzeInventory>;
  dispatch: ReturnType<typeof buildDispatchBoard>;
  eta: ReturnType<typeof buildEtaBoard>;
  revenue: ReturnType<typeof buildRevenueBoard>;
  fieldTethers: TetherCard[];
  distributors: TetherCard[];
  tethers: TetherCard[];
}

function build(): OpsSample {
  const inventory = analyzeInventory(lines, needs);
  const dispatch = buildDispatchBoard({ calls, technicians, lines, provider, nowIso: SAMPLE_AS_OF });
  const clocks = technicians.map((tech) => {
    const call = nextCallFor(tech);
    const ranked = call ? dispatch.calls.find((row) => row.call.id === call.id)?.candidates.find((row) => row.technicianId === tech.id) : undefined;
    const driveMinutes = ranked?.driveMinutes ?? null;
    return buildEtaClock(
      {
        technicianId: tech.id,
        technicianName: tech.name,
        nextCallId: call?.id ?? null,
        currentJobRemainingSeconds: tech.currentJobRemainingSeconds,
        estimatedDriveSeconds: driveMinutes === null ? 0 : Math.round(driveMinutes * 60),
        slaEnd: call?.slaEnd ?? null
      },
      SAMPLE_AS_OF
    );
  });
  const eta = buildEtaBoard(clocks, SAMPLE_AS_OF);
  const revenue = buildRevenueBoard(targets, entries, SAMPLE_AS_OF);
  const jobs: SampleJob[] = calls.map((call) => {
    const tech = technicians.find((row) => row.trades[0] === call.trade) ?? technicians[0]!;
    const ranked = dispatch.calls.find((row) => row.call.id === call.id)?.candidates[0];
    const readiness = inventory.readiness.find((row) => row.jobId === call.id)?.status ?? (call.parts.length ? "uncounted" : "ready");
    const clock = eta.clocks.find((row) => row.nextCallId === call.id);
    const flags = flagList(call, readiness);
    return {
      id: call.id,
      label: call.label,
      trade: call.trade,
      status: call.status,
      priority: call.priority,
      technicianId: tech.id,
      technicianName: tech.name,
      platform: call.platform ?? "",
      clientName: call.clientName ?? "",
      revenue: call.revenue ?? 0,
      etaStatus: clock?.status ?? ranked?.etaStatus ?? null,
      countdown: clock?.countdown ?? null,
      partsReadiness: readiness,
      flags,
      search: [call.id, call.label, call.trade, call.status, tech.name, call.platform, call.clientName, ...call.parts.map((part) => part.partName)].join(" ").toLowerCase()
    };
  });
  const clients: SampleClient[] = [
    { id: "demo-client-north", name: "Demo Client North", trades: ["hvac"], equipment: ["Condenser, sample model"], agreements: ["Cooling maintenance"], warranty: true, lifetimeTotal: 4280, history: ["demo-job-1042", "demo-job-990", "demo-job-1010"], flags: ["warranty", "agreement"] },
    { id: "demo-client-east", name: "Demo Client East", trades: ["plumbing"], equipment: ["Kitchen stack"], agreements: [], warranty: false, lifetimeTotal: 960, history: ["demo-job-1048"], flags: [] },
    { id: "demo-client-south", name: "Demo Client South", trades: ["electrical"], equipment: ["200A panel"], agreements: [], warranty: false, lifetimeTotal: 1540, history: ["demo-job-1055"], flags: ["emergency"] },
    { id: "demo-client-west", name: "Demo Client West", trades: ["sewer", "plumbing"], equipment: ["Main cleanout"], agreements: ["Drain maintenance"], warranty: false, lifetimeTotal: 2310, history: ["demo-job-1060"], flags: ["agreement"] }
  ];
  return {
    banner: SAMPLE_DEMO_BANNER,
    dataLabel: "sample-demo",
    asOf: SAMPLE_AS_OF,
    liveGps: false,
    live_backends: false,
    tenant_data: false,
    pilot_started: false,
    field_claim: false,
    pages: "off",
    servicetitan_write: false,
    probooks_write: false,
    note: "Invented preview figures so the office UI can be tried on this Worker. Drop your own exports on your machine. Nothing here is stored as tenant data.",
    technicians: technicians.map((tech) => ({
      id: tech.id,
      name: tech.name,
      trades: tech.trades,
      truckId: tech.truckId,
      truckName: lines.find((line) => line.locationId === tech.truckId)?.truckName || tech.truckId
    })),
    jobs,
    clients,
    inventory,
    dispatch,
    eta,
    revenue,
    fieldTethers: fieldTetherCards(),
    distributors: distributorCards(),
    tethers: allTetherCards()
  };
}

export const OPS_SAMPLE: OpsSample = build();

export function opsSample(): OpsSample {
  return OPS_SAMPLE;
}
