/**
 * Local Ollama advisor. Deterministic math stays in code.
 * The model, when present on a private host, writes plain-English advisements only.
 * Offline and public Worker paths return a labeled fallback. Never crash.
 */

import { sha256Canonical, sha256Hex } from "../core/sha256-hex.js";
import { appendLatticeNode, emptyDecisionLattice, type DecisionLattice } from "./decision-lattice.js";
import type { GrowthBoard } from "./growth-engine.js";

export const OLLAMA_MODES = ["morning_huddle", "promo_copy", "quote_winback", "ask_shop"] as const;
export type OllamaMode = (typeof OLLAMA_MODES)[number];

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
export const DEFAULT_OLLAMA_MODEL = "qwen2.5";
export const OLLAMA_MODELS = ["qwen2.5", "llama3.1", "mistral", "gemma3"] as const;

export interface ShopAdvisorySnapshot {
  revenuePace: string;
  truckShortages: string[];
  tightEtas: string[];
  topSoldPromos: string[];
  unclosedEstimates: string[];
  zipDemand: string[];
}

export interface OllamaStatus {
  liveOllama: boolean;
  localOnly: true;
  baseUrl: string;
  model: string;
  hostSafe: boolean;
  reachable: boolean;
  note: string;
  startInstructions: string[];
}

export interface OllamaAdviseRequest {
  mode: OllamaMode;
  question?: string;
  model?: string;
  baseUrl?: string;
  snapshot: ShopAdvisorySnapshot;
  allowPublicHost?: boolean;
}

export interface OllamaAdviseResult {
  product: "trades-runtime";
  author: "Aziel Eliab";
  banner: string;
  dataLabel: "sample-demo" | "local-shop";
  liveOllama: boolean;
  localOnly: true;
  live_backends: false;
  tenant_data: false;
  mode: OllamaMode;
  model: string;
  baseUrl: string;
  prompt: string;
  output: string;
  outputHash: string;
  fallback: boolean;
  startInstructions: string[];
  lattice: DecisionLattice;
}

export const OLLAMA_START_INSTRUCTIONS = [
  "Install Ollama from https://ollama.com/download on this machine.",
  "Start the local server: ollama serve",
  "Pull a model, for example: ollama pull qwen2.5",
  "Keep OLLAMA_BASE_URL on localhost or a private host. Default http://127.0.0.1:11434."
];

export function parseOllamaMode(value: unknown): OllamaMode {
  return typeof value === "string" && (OLLAMA_MODES as readonly string[]).includes(value) ? (value as OllamaMode) : "morning_huddle";
}

export const OLLAMA_RESPONSE_BYTE_CAP = 512 * 1024;

export function isPrivateOrLocalHost(hostname: string, allowDockerService = false): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  if (allowDockerService && host === "ollama") return true;
  return false;
}

export function assertSafeOllamaBaseUrl(
  baseUrl: string,
  allowPublicHost = false,
  allowDockerService = false
): { ok: true; url: URL } | { ok: false; reason: string } {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return { ok: false, reason: "OLLAMA_BASE_URL is not a valid URL." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "Ollama URL must be http or https." };
  }
  if (!allowPublicHost && !isPrivateOrLocalHost(url.hostname, allowDockerService)) {
    return { ok: false, reason: "Ollama host must be loopback (127.0.0.1, ::1, localhost), or the Docker service name ollama when TRADES_RUNTIME_DOCKER=1." };
  }
  return { ok: true, url };
}

export async function readCappedResponseText(response: Response, maxBytes = OLLAMA_RESPONSE_BYTE_CAP): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("Ollama response exceeded the byte cap");
  }
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      throw new Error("Ollama response exceeded the byte cap");
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    size += value.byteLength;
    if (size > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel errors after the cap trip
      }
      throw new Error("Ollama response exceeded the byte cap");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export function buildAdvisoryPrompt(mode: OllamaMode, snapshot: ShopAdvisorySnapshot, question?: string): string {
  const grounded = [
    `Revenue pace: ${snapshot.revenuePace}`,
    `Truck shortages: ${snapshot.truckShortages.join("; ") || "none listed"}`,
    `Tight ETAs: ${snapshot.tightEtas.join("; ") || "none listed"}`,
    `Top-sold seasonal promos: ${snapshot.topSoldPromos.join("; ") || "none listed"}`,
    `Unclosed estimates: ${snapshot.unclosedEstimates.join("; ") || "none listed"}`,
    `ZIP demand: ${snapshot.zipDemand.join("; ") || "none listed"}`
  ].join("\n");
  const task =
    mode === "morning_huddle"
      ? "Write a short morning huddle brief for the office."
      : mode === "promo_copy"
        ? "Write plain-English seasonal promo copy tied only to the listed top-sold items."
        : mode === "quote_winback"
          ? "Write a short win-back note for the listed unclosed estimates."
          : `Answer the shop question using only the snapshot. Question: ${question?.trim() || "What should the office watch today?"}`;
  return [
    "You advise a local trades shop. Use only the structured snapshot. Do not invent jobs, dollars, or clients.",
    "Do not compute new math. Repeat figures from the snapshot.",
    task,
    grounded
  ].join("\n\n");
}

export function deterministicFallbackBrief(mode: OllamaMode, snapshot: ShopAdvisorySnapshot, question?: string): string {
  const lines = [
    "Deterministic fallback brief. Ollama is not running, so this text is assembled from the local snapshot.",
    `Mode: ${mode}.`,
    `Revenue pace: ${snapshot.revenuePace}.`,
    `Truck shortages: ${snapshot.truckShortages.join("; ") || "none listed"}.`,
    `Tight ETAs: ${snapshot.tightEtas.join("; ") || "none listed"}.`,
    `Seasonal promos: ${snapshot.topSoldPromos.join("; ") || "none listed"}.`,
    `Unclosed estimates: ${snapshot.unclosedEstimates.join("; ") || "none listed"}.`,
    `ZIP demand: ${snapshot.zipDemand.join("; ") || "none listed"}.`
  ];
  if (mode === "ask_shop") lines.push(`Question: ${question?.trim() || "What should the office watch today?"}`);
  if (mode === "promo_copy") lines.push("Promo copy stays tied to the listed top-sold seasonal items.");
  if (mode === "quote_winback") lines.push("Win-back stays limited to the listed unclosed estimates.");
  return lines.join(" ");
}

export function snapshotFromGrowth(growth: GrowthBoard, extras?: Partial<ShopAdvisorySnapshot>): ShopAdvisorySnapshot {
  return {
    revenuePace: extras?.revenuePace ?? "Sample daily pace is behind the demo target.",
    truckShortages: extras?.truckShortages ?? ["Plumbing Van 2 capacitor below par", "Electrical Van 3 breaker uncounted"],
    tightEtas: extras?.tightEtas ?? ["Demo Tech Electrical tight on panel warm breaker"],
    topSoldPromos: extras?.topSoldPromos ?? growth.promotions.map((promo) => promo.title),
    unclosedEstimates: extras?.unclosedEstimates ?? ["Sample quote Q-204 heating tune-up", "Sample quote Q-211 panel check"],
    zipDemand: extras?.zipDemand ?? ["60614 cooling callbacks", "60607 freeze-prevention", "60601 panel checks"]
  };
}

async function fetchOllama(baseUrl: string, path: string, init?: RequestInit, timeoutMs = 2500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, { ...init, redirect: "error", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function readOllamaStatus(options?: {
  baseUrl?: string;
  model?: string;
  allowPublicHost?: boolean;
  allowDockerService?: boolean;
  publicWorker?: boolean;
}): Promise<OllamaStatus> {
  const baseUrl = options?.baseUrl || DEFAULT_OLLAMA_BASE_URL;
  const model = options?.model || DEFAULT_OLLAMA_MODEL;
  if (options?.publicWorker) {
    return {
      liveOllama: false,
      localOnly: true,
      baseUrl,
      model,
      hostSafe: true,
      reachable: false,
      note: "Public Worker preview. Live Ollama stays on the operator machine. Sample Demo Data.",
      startInstructions: OLLAMA_START_INSTRUCTIONS
    };
  }
  const safe = assertSafeOllamaBaseUrl(baseUrl, options?.allowPublicHost, options?.allowDockerService);
  if (!safe.ok) {
    return {
      liveOllama: false,
      localOnly: true,
      baseUrl,
      model,
      hostSafe: false,
      reachable: false,
      note: safe.reason,
      startInstructions: OLLAMA_START_INSTRUCTIONS
    };
  }
  try {
    const response = await fetchOllama(safe.url.origin, "/api/tags");
    if (response.ok) {
      await readCappedResponseText(response);
    }
    return {
      liveOllama: response.ok,
      localOnly: true,
      baseUrl,
      model,
      hostSafe: true,
      reachable: response.ok,
      note: response.ok ? "Local Ollama responded." : "Ollama did not return a healthy tags response.",
      startInstructions: OLLAMA_START_INSTRUCTIONS
    };
  } catch {
    return {
      liveOllama: false,
      localOnly: true,
      baseUrl,
      model,
      hostSafe: true,
      reachable: false,
      note: "Ollama is not reachable on this machine.",
      startInstructions: OLLAMA_START_INSTRUCTIONS
    };
  }
}

export async function adviseWithOllama(request: OllamaAdviseRequest, options?: {
  publicWorker?: boolean;
  timestampIso?: string;
  lattice?: DecisionLattice;
  parentHashes?: string[];
  dataLabel?: "sample-demo" | "local-shop";
  fetchImpl?: typeof fetch;
  allowDockerService?: boolean;
}): Promise<OllamaAdviseResult> {
  const mode = parseOllamaMode(request.mode);
  const model = request.model || DEFAULT_OLLAMA_MODEL;
  const baseUrl = request.baseUrl || DEFAULT_OLLAMA_BASE_URL;
  const prompt = buildAdvisoryPrompt(mode, request.snapshot, request.question);
  const timestampIso = options?.timestampIso ?? new Date().toISOString();
  let output = deterministicFallbackBrief(mode, request.snapshot, request.question);
  let liveOllama = false;
  let fallback = true;

  if (!options?.publicWorker) {
    const safe = assertSafeOllamaBaseUrl(baseUrl, request.allowPublicHost, options?.allowDockerService);
    if (safe.ok) {
      try {
        const doFetch = options?.fetchImpl ?? fetch;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const response = await doFetch(`${safe.url.origin}/api/generate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ model, prompt, stream: false }),
          redirect: "error",
          signal: controller.signal
        });
        clearTimeout(timer);
        if (response.ok) {
          const raw = await readCappedResponseText(response);
          const body = JSON.parse(raw) as { response?: string };
          if (typeof body.response === "string" && body.response.trim()) {
            output = body.response.trim();
            liveOllama = true;
            fallback = false;
          }
        }
      } catch {
        fallback = true;
        liveOllama = false;
      }
    }
  } else {
    output = `Sample Demo Data. ${deterministicFallbackBrief(mode, request.snapshot, request.question)}`;
  }

  const outputHash = sha256Hex(output);
  let lattice = options?.lattice ?? emptyDecisionLattice();
  lattice = appendLatticeNode(lattice, {
    timestampIso,
    domain: "ollama_advisor",
    actor: "ollama-advisor",
    input: { mode, model, prompt, snapshot: request.snapshot },
    originalOptions: [
      { id: "live-ollama", label: "Live local Ollama", score: liveOllama ? 1 : 0, metrics: { liveOllama }, reasons: ["Private host generate"] },
      { id: "deterministic-fallback", label: "Deterministic fallback", score: fallback ? 1 : 0, metrics: { fallback }, reasons: ["Offline or public preview"] }
    ],
    chosenOptionId: liveOllama ? "live-ollama" : "deterministic-fallback",
    choice: liveOllama ? `Advised with ${model}` : "Deterministic fallback brief",
    rationale: [
      "Build a prompt grounded only in the structured snapshot.",
      liveOllama ? "Local Ollama returned text." : "Ollama was unavailable or this is the public preview.",
      `Output hash ${outputHash}.`
    ],
    parentHashes: options?.parentHashes
  });

  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    banner: "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)",
    dataLabel: options?.dataLabel ?? (options?.publicWorker ? "sample-demo" : "local-shop"),
    liveOllama,
    localOnly: true,
    live_backends: false,
    tenant_data: false,
    mode,
    model,
    baseUrl,
    prompt,
    output,
    outputHash,
    fallback,
    startInstructions: OLLAMA_START_INSTRUCTIONS,
    lattice
  };
}

export function ollamaPromptHash(prompt: string): string {
  return sha256Canonical({ prompt });
}

export function previewPublicOllama(request: OllamaAdviseRequest, timestampIso = "2026-12-19T15:00:00.000Z"): OllamaAdviseResult {
  const mode = parseOllamaMode(request.mode);
  const model = request.model || DEFAULT_OLLAMA_MODEL;
  const baseUrl = request.baseUrl || DEFAULT_OLLAMA_BASE_URL;
  const prompt = buildAdvisoryPrompt(mode, request.snapshot, request.question);
  const output = `Sample Demo Data. ${deterministicFallbackBrief(mode, request.snapshot, request.question)}`;
  const outputHash = sha256Hex(output);
  let lattice = emptyDecisionLattice();
  lattice = appendLatticeNode(lattice, {
    timestampIso,
    domain: "ollama_advisor",
    actor: "ollama-advisor",
    input: { mode, model, prompt, snapshot: request.snapshot },
    originalOptions: [
      { id: "live-ollama", label: "Live local Ollama", score: 0, metrics: { liveOllama: false }, reasons: ["Public Worker preview"] },
      { id: "deterministic-fallback", label: "Deterministic fallback", score: 1, metrics: { fallback: true }, reasons: ["Sample Demo Data"] }
    ],
    chosenOptionId: "deterministic-fallback",
    choice: "Deterministic fallback brief",
    rationale: ["Public Worker does not call Ollama.", "Sample advisory is labeled Sample Demo Data.", `Output hash ${outputHash}.`],
    parentHashes: []
  });
  return {
    product: "trades-runtime",
    author: "Aziel Eliab",
    banner: "Sample Demo Data (local-first BYO — no tenant data stored on this Worker)",
    dataLabel: "sample-demo",
    liveOllama: false,
    localOnly: true,
    live_backends: false,
    tenant_data: false,
    mode,
    model,
    baseUrl,
    prompt,
    output,
    outputHash,
    fallback: true,
    startInstructions: OLLAMA_START_INSTRUCTIONS,
    lattice
  };
}
