import { describe, expect, it } from "vitest";
import {
  API_CONTENT_SECURITY_POLICY,
  HTML_CONTENT_SECURITY_POLICY,
  HSTS_HEADER,
  PERMISSIONS_POLICY,
  handleRequest
} from "../src/index.js";
import { makeEnv } from "./helpers.js";

const ORIGIN = "https://trades-runtime.vibelock.workers.dev";

function hit(path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(new Request(`${ORIGIN}${path}`, init), makeEnv());
}

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe("polish wave 1: security headers on every response", () => {
  const routes: Array<[string, RequestInit | undefined]> = [
    ["/", undefined],
    ["/connect", undefined],
    ["/doors", undefined],
    ["/local-desk", undefined],
    ["/llms.txt", undefined],
    ["/openapi.json", undefined],
    ["/v1/health", undefined],
    ["/mcp", undefined],
    ["/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }],
    ["/ops.js", undefined],
    ["/icon.svg", undefined],
    ["/og.png", undefined],
    ["/sigil.png", undefined],
    ["/download", undefined],
    ["/cite.json", { method: "POST" }],
    ["/", { method: "OPTIONS" }],
    ["/does-not-exist", undefined]
  ];

  it("sets HSTS, Permissions-Policy, nosniff, frame deny, and no-referrer everywhere", async () => {
    for (const [path, init] of routes) {
      const res = await hit(path, init);
      const label = `${init?.method ?? "GET"} ${path} -> ${res.status}`;
      expect(res.headers.get("strict-transport-security"), label).toBe(HSTS_HEADER);
      expect(res.headers.get("permissions-policy"), label).toBe(PERMISSIONS_POLICY);
      expect(res.headers.get("x-content-type-options"), label).toBe("nosniff");
      expect(res.headers.get("x-frame-options"), label).toBe("DENY");
      expect(res.headers.get("referrer-policy"), label).toBe("no-referrer");
    }
    expect(HSTS_HEADER).toBe("max-age=31536000; includeSubDomains");
  });

  it("keeps the HTML CSP on HTML and adds the restrictive API CSP on non-HTML", async () => {
    for (const path of ["/", "/connect", "/doors", "/local-desk"]) {
      const res = await hit(path);
      expect(res.headers.get("content-type"), path).toMatch(/^text\/html/);
      expect(res.headers.get("content-security-policy"), path).toBe(HTML_CONTENT_SECURITY_POLICY);
    }
    for (const [path, init] of routes) {
      const res = await hit(path, init);
      const type = (res.headers.get("content-type") ?? "").toLowerCase();
      if (type.includes("text/html") || res.status === 204) {
        if (res.status === 204) expect(res.headers.get("content-security-policy")).toBe(API_CONTENT_SECURITY_POLICY);
        continue;
      }
      expect(res.headers.get("content-security-policy"), `${init?.method ?? "GET"} ${path}`).toBe(API_CONTENT_SECURITY_POLICY);
    }
    for (const path of ["/llms.txt", "/openapi.json", "/v1/health", "/mcp"]) {
      expect((await hit(path)).headers.get("content-security-policy"), path).toBe("default-src 'none'; frame-ancestors 'none'");
    }
    const missing = await hit("/does-not-exist");
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-security-policy")).toBe(API_CONTENT_SECURITY_POLICY);
  });
});

describe("polish wave 1: brand images and share preview", () => {
  it("serves /og.png as a 1200x630 PNG and /sigil.png as a PNG", async () => {
    const og = await hit("/og.png");
    expect(og.status).toBe(200);
    expect(og.headers.get("content-type")).toBe("image/png");
    const ogBytes = new Uint8Array(await og.arrayBuffer());
    expect([...ogBytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(pngSize(ogBytes)).toEqual({ width: 1200, height: 630 });

    const sigil = await hit("/sigil.png");
    expect(sigil.status).toBe(200);
    expect(sigil.headers.get("content-type")).toBe("image/png");
    const sigilBytes = new Uint8Array(await sigil.arrayBuffer());
    expect([...sigilBytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(pngSize(sigilBytes).width).toBe(512);

    const head = await hit("/og.png", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect((await head.arrayBuffer()).byteLength).toBe(0);
  });

  it("wires og:image, twitter:image, and summary_large_image on / and /connect", async () => {
    for (const path of ["/", "/connect"]) {
      const html = await (await hit(path)).text();
      expect(html, path).toContain(`<meta property="og:image" content="${ORIGIN}/og.png">`);
      expect(html, path).toContain(`<meta name="twitter:image" content="${ORIGIN}/og.png">`);
      expect(html, path).toContain('<meta name="twitter:card" content="summary_large_image">');
      expect(html, path).not.toContain('<meta name="twitter:card" content="summary">');
      expect(html, path).toContain('<meta property="og:image:width" content="1200">');
      expect(html, path).toContain('<meta property="og:image:height" content="630">');
    }
  });

  it("stamps the sigil and adds About Aziel with trades-runtime launch hashtags on / and /connect", async () => {
    for (const path of ["/", "/connect"]) {
      const html = await (await hit(path)).text();
      expect(html, path).toContain('class="brand-mark"');
      expect(html, path).toContain('src="/sigil.png"');
      expect(html, path).toContain('id="about-aziel"');
      expect(html, path).toContain("<h2>About Aziel</h2>");
      for (const tag of ["#TradesRuntime", "#AzielEliab", "#FieldTradesMCP", "#ShadowFirstOps", "#LocalFirstTrades"]) {
        expect(html, `${path} ${tag}`).toContain(tag);
      }
    }
  });

  it("updates /connect copy to describe the live Worker and keeps 13 read-only tools", async () => {
    const html = await (await hit("/connect")).text();
    expect(html).not.toContain("This page ships in the Worker source and is not a deploy.");
    expect(html).toContain("This page is served by the live Trades-Runtime Worker at");
    expect(html).toContain("copy the MCP URL below and paste it");
    expect(html).toContain("Thirteen tools, all read-only");
    expect(html).toContain(`${ORIGIN}/mcp`);
  });

  it("keeps public identity to Aziel Eliab and no .az public DNS", async () => {
    for (const path of ["/", "/connect"]) {
      const html = await (await hit(path)).text();
      expect(html).not.toMatch(/Collin|Horton|Indiana|Indianapolis/i);
      expect(html).not.toMatch(/https?:\/\/[^"\s]+\.az[\/"]/);
    }
  });
});
