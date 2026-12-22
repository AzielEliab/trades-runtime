import { describe, expect, it } from "vitest";
import {
  adviseWithOllama,
  assertSafeOllamaBaseUrl,
  buildAdvisoryPrompt,
  previewPublicOllama,
  readOllamaStatus
} from "../src/domain/ollama-advisor.js";

const snapshot = {
  revenuePace: "behind",
  truckShortages: ["Van 2 capacitor"],
  tightEtas: ["Tech Electrical tight"],
  topSoldPromos: ["Winter freeze-prevention"],
  unclosedEstimates: ["Q-204"],
  zipDemand: ["60614"]
};

describe("ollama advisor", () => {
  it("builds a grounded prompt and refuses public hosts by default", () => {
    const prompt = buildAdvisoryPrompt("ask_shop", snapshot, "What is tight?");
    expect(prompt).toContain("Van 2 capacitor");
    expect(prompt).toContain("What is tight?");
    expect(assertSafeOllamaBaseUrl("http://127.0.0.1:11434").ok).toBe(true);
    expect(assertSafeOllamaBaseUrl("http://192.168.1.20:11434").ok).toBe(false);
    expect(assertSafeOllamaBaseUrl("http://printer.local:11434").ok).toBe(false);
    expect(assertSafeOllamaBaseUrl("http://ollama:11434").ok).toBe(false);
    expect(assertSafeOllamaBaseUrl("http://ollama:11434", false, true).ok).toBe(true);
    expect(assertSafeOllamaBaseUrl("https://example.com").ok).toBe(false);
  });

  it("returns a deterministic fallback when Ollama is offline", async () => {
    const status = await readOllamaStatus({ baseUrl: "http://127.0.0.1:9" });
    expect(status.reachable).toBe(false);
    expect(status.startInstructions.join(" ")).toMatch(/ollama pull/);
    const result = await adviseWithOllama({ mode: "morning_huddle", snapshot, baseUrl: "http://127.0.0.1:9" });
    expect(result.fallback).toBe(true);
    expect(result.liveOllama).toBe(false);
    expect(result.output).toMatch(/Deterministic fallback/);
    expect(result.lattice.entries[0]?.domain).toBe("ollama_advisor");
  });

  it("labels the public preview as Sample Demo Data with liveOllama false", () => {
    const preview = previewPublicOllama({ mode: "promo_copy", snapshot });
    expect(preview.liveOllama).toBe(false);
    expect(preview.localOnly).toBe(true);
    expect(preview.output).toMatch(/Sample Demo Data/);
  });
});
