import { describe, expect, it } from "vitest";
import { handleRequest } from "../src/index.js";
import { makeEnv } from "./helpers.js";
import { OPS_JS, renderOpsApp } from "../src/ops-ui.js";

const origin = "https://trades-runtime.vibelock.workers.dev";

function hit(path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(new Request(`${origin}${path}`, init), makeEnv());
}

describe("expansion routes", () => {
  it("serves growth, ollama, 5D Map, and lattice samples with honesty flags", async () => {
    const growth = (await (await hit("/api/ops/growth.json")).json()) as {
      tenant_data: boolean;
      banner: string;
      shadow: { mode: string; executed: boolean; speculative: boolean; projectedLeads: number; costPerBookedJob: number | null };
      execute: { executed: boolean; writeBack: string };
      promotions: unknown[];
      adMonitor: Array<{ status: string; recommendedAction: string }>;
      channelCalibration: Array<{ channel: string; baselineCplUsd: number; calibratedCplUsd: number; cplDriftPct: number }>;
    };
    expect(growth.tenant_data).toBe(false);
    expect(growth.banner).toMatch(/Sample Demo Data/);
    expect(growth.shadow.mode).toBe("shadow");
    expect(growth.shadow.executed).toBe(false);
    expect(growth.shadow.speculative).toBe(true);
    expect(growth.shadow.projectedLeads).toBeGreaterThanOrEqual(5);
    expect(growth.shadow.projectedLeads).toBeLessThanOrEqual(15);
    expect(growth.shadow.costPerBookedJob).toBeGreaterThan(50);
    expect(growth.execute.executed).toBe(false);
    expect(growth.promotions.length).toBeGreaterThan(0);
    expect(growth.adMonitor.length).toBeGreaterThan(0);
    expect(growth.channelCalibration.some((row) => row.channel === "google_lsa")).toBe(true);

    const ollama = (await (await hit("/api/ops/ollama.json")).json()) as { liveOllama: boolean; localOnly: boolean; output: string };
    expect(ollama.liveOllama).toBe(false);
    expect(ollama.localOnly).toBe(true);
    expect(ollama.output).toMatch(/Sample Demo Data/);

    const map = (await (await hit("/api/ops/client-map-5d.json")).json()) as {
      mapName: string;
      baseModel: string;
      calibratedFor: string;
      modifiesAzielRuntime: boolean;
      cells: Array<{ zip: string }>;
    };
    expect(map.mapName).toBe("5D Map");
    expect(map.baseModel).toBe("aziel-runtime-4d-map");
    expect(map.calibratedFor).toBe("trades-runtime");
    expect(map.modifiesAzielRuntime).toBe(false);
    expect(map.cells.every((cell) => cell.zip.startsWith("606"))).toBe(true);

    const lattice = (await (await hit("/api/ops/lattice.json")).json()) as { verify: { valid: boolean }; integrityBadge: string };
    expect(lattice.verify.valid).toBe(true);
    expect(lattice.integrityBadge).toBe("Verified SHA-256 Lattice");
  });

  it("serves installers as text/plain with nosniff", async () => {
    for (const path of ["/install.sh", "/install.ps1"]) {
      const res = await hit(path);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      const body = await res.text();
      expect(body).toMatch(/8787/);
      expect(body).not.toMatch(/Indiana|Indianapolis/);
    }
  });

  it("lists the new MCP tools and keeps HTML CSP", async () => {
    const listed = await hit("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
    });
    const names = ((await listed.json()) as { result: { tools: Array<{ name: string }> } }).result.tools.map((tool) => tool.name);
    expect(names).toContain("trades_runtime_growth");
    expect(names).toContain("trades_runtime_client_map_5d");
    const html = await hit("/");
    expect(html.headers.get("content-security-policy")).toMatch(/script-src 'self'/);
    const page = await html.text();
    expect(page).toContain("5D Map");
    expect(page).toContain("Quick Setup Wizard");
    expect(page).toContain("One-Click Install");
    expect(page).toContain("Ad Performance Monitor");
    expect(page).toContain("Sample Demo Data");
    const ops = renderOpsApp();
    expect(ops).toContain("Channel calibration");
    expect(ops).toContain("health-badge");
    expect(ops).not.toMatch(/<script(?![^>]*\bsrc=)/);
    expect(ops).not.toMatch(/\son[a-z]+=/i);
    expect(OPS_JS).toContain("map5d-svg");
  });
});
