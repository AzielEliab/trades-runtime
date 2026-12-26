import { describe, expect, it } from "vitest";
import { API_CONTENT_SECURITY_POLICY, HTML_CONTENT_SECURITY_POLICY, handleRequest } from "../src/index.js";
import { OPS_JS, renderOpsApp } from "../src/ops-ui.js";
import { makeEnv } from "./helpers.js";

const origin = "https://trades-runtime.vibelock.workers.dev";

function hit(path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(new Request(`${origin}${path}`, init), makeEnv());
}

const NEW_TOOLS = [
  "trades_runtime_inventory",
  "trades_runtime_dispatch",
  "trades_runtime_eta",
  "trades_runtime_revenue",
  "trades_runtime_tethers",
  "trades_runtime_growth",
  "trades_runtime_ollama",
  "trades_runtime_client_map_5d",
  "trades_runtime_decision_lattice"
];

describe("worker security headers", () => {
  it("sets nosniff, frame deny, and referrer policy on HTML and JSON, and CSP only on HTML", async () => {
    const html = await hit("/");
    const json = await hit("/cite.json");
    expect(html.headers.get("content-type")).toMatch(/^text\/html/);
    expect(json.headers.get("content-type")).toMatch(/^application\/json/);
    for (const response of [html, json]) {
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("x-frame-options")).toBe("DENY");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    }
    const csp = html.headers.get("content-security-policy");
    expect(csp).toBe(HTML_CONTENT_SECURITY_POLICY);
    expect(csp).toMatch(/script-src 'self'(;|$)/);
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    // Non-HTML responses now carry the restrictive API CSP (polish wave 1).
    expect(json.headers.get("content-security-policy")).toBe(API_CONTENT_SECURITY_POLICY);
  });

  it("serves /ops.js as JavaScript with nosniff", async () => {
    const script = await hit("/ops.js");
    expect(script.status).toBe(200);
    expect(script.headers.get("content-type")).toBe("application/javascript; charset=utf-8");
    expect(script.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await script.text()).toBe(OPS_JS);
  });
});

describe("ops UI regressions", () => {
  const html = renderOpsApp();

  it("uses tab semantics, currency, transfer search fields, and an external script", () => {
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('role="tabpanel"');
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain('src="/ops.js"');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/);
    const variances = [...html.matchAll(/class="goal-var">([^<]*)</g)];
    expect(variances.length).toBeGreaterThan(0);
    for (const value of variances) {
      expect(value[1]).toMatch(/^-?\$[\d,]+$/);
    }
    for (const value of html.matchAll(/class="goal-pace">([^<]*)</g)) {
      expect(value[1]).toMatch(/^-?\$[\d,]+$/);
    }
    expect(html).toContain('data-part-name="');
    expect(html).toContain('data-to-truck-name="');
    expect(html).toContain('data-from-location-id="');
    expect(html).toMatch(/<li[^>]*data-trade="/);
  });

  it("keeps search hiding and blocks Enter from submitting the filter form", () => {
    expect(OPS_JS).toContain("card.hidden = card.hidden || (horizon !== \"all\" && horizon !== id)");
    expect(OPS_JS).toContain('filters.addEventListener("submit"');
    expect(OPS_JS).toContain("event.preventDefault()");
    expect(OPS_JS).toContain('setAttribute("aria-selected"');
    expect(OPS_JS).not.toContain("aria-pressed");
    expect(OPS_JS).toContain('sign + "$"');
  });
});

describe("public metadata lists the ops tools", () => {
  it("names the five ops tools, the ops JSON routes, and the phonebook", async () => {
    const cite = await (await hit("/cite.json")).json() as {
      tenant_data: boolean;
      observed_live_worker_checked: string;
      pilot_started: boolean;
      field_claim: boolean;
      live_backends: boolean;
      pages: string;
      person_id: string;
      servicetitan_write?: boolean;
      mcp_tools: string[];
      ops_api: string[];
      agent_phonebook: string;
    };
    expect(cite.tenant_data).toBe(false);
    expect(cite.observed_live_worker_checked).toBe("2026-12-18");
    expect(cite.pilot_started).toBe(false);
    expect(cite.field_claim).toBe(false);
    expect(cite.live_backends).toBe(false);
    expect(cite.pages).toBe("off");
    expect(cite.person_id).toBe("https://www.azieleliab.com/#aziel");
    expect(cite.servicetitan_write).toBeUndefined();
    for (const name of NEW_TOOLS) expect(cite.mcp_tools).toContain(name);
    expect(cite.ops_api).toEqual([
      `${origin}/api/ops/sample.json`,
      `${origin}/api/ops/inventory.json`,
      `${origin}/api/ops/dispatch.json`,
      `${origin}/api/ops/eta.json`,
      `${origin}/api/ops/revenue.json`,
      `${origin}/api/ops/tethers.json`,
      `${origin}/api/ops/growth.json`,
      `${origin}/api/ops/ollama.json`,
      `${origin}/api/ops/client-map-5d.json`,
      `${origin}/api/ops/lattice.json`
    ]);
    expect(cite.agent_phonebook).toBe(`${origin}/.well-known/agent-phonebook.json`);

    const llms = await (await hit("/llms.txt")).text();
    const skill = await (await hit("/v1/skill")).text();
    const init = await hit("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })
    });
    const instructions = ((await init.json()) as { result: { instructions: string } }).result.instructions;
    for (const body of [llms, skill, instructions]) {
      for (const name of NEW_TOOLS) expect(body).toContain(name);
      expect(body).toContain("/api/ops/");
      expect(body).toContain("/.well-known/agent-phonebook.json");
    }

    const spec = await (await hit("/openapi.json")).json() as { paths: Record<string, unknown> };
    for (const path of ["/local-desk", "/icon.svg", "/sw.js", "/ops.js"]) {
      expect(spec.paths[path]).toBeTruthy();
    }
  });
});
