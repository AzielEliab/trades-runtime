import { citeBody, healthBody, json, jsonLd, llmsTxt, openApiSpec, skillMarkdown, statsBody, text } from "./catalog.js";
import { OPS_SAMPLE } from "../../../src/domain/ops-sample.js";
import { PUBLIC_GROWTH_SAMPLE, PUBLIC_LATTICE_SAMPLE, PUBLIC_MAP_SAMPLE, PUBLIC_OLLAMA_SAMPLE } from "../../../src/domain/ops-expansion-sample.js";
import { buildGrowthBoard, parseSeason } from "../../../src/domain/growth-engine.js";
import { buildClientMap5d, parseMapMetric, parseMapSeason } from "../../../src/domain/client-map-5d.js";
import { INSTALL_PS1, INSTALL_SH } from "../../../src/install/public-scripts.js";
import { agentPhonebook } from "./phonebook.js";
import { appIconSvg, serviceWorkerJs, webManifest } from "./pwa.js";
import {
  claudeDesktopInstallDocument,
  cursorInstallDocument,
  mcpJsonDocument,
  oauthProtectedResource,
  serverCard,
  vscodeInstallDocument
} from "./connect.js";
import { suiteCardBody } from "./suite-card.js";
import {
  aiTxt,
  graphJsonLd,
  humansTxt,
  personJsonLd,
  robotsTxt,
  sitemapXml,
  wellKnownMcp
} from "./crawl.js";
import {
  classifyRequest,
  classificationMethodForRequest,
  incrementClassified,
  readFleetStats,
  shouldCountDownload,
  shouldCountHomepageView,
  type CountStore
} from "./counters.js";
import { CONTENT_SIGNAL, INDEXNOW_KEY, RELEASE_FILENAME, VERSION } from "./identity.js";
import { CONNECT_COPY_JS, HOME_STATS_JS, renderConnect, renderDoors, renderLanding, renderLocalDesk } from "./landing.js";
import { OPS_JS } from "./ops-ui.js";
import { handleMcp } from "./mcp.js";
import { loadReleaseBytes, releaseHeaders } from "./release.js";
import { ogPngBytes, pngResponse, sigilPngBytes } from "./brand-assets.js";

export interface Env {
  COUNTS: KVNamespace;
  ASSETS: Fetcher;
  PRODUCT_VERSION: string;
  RELEASE_FILENAME: string;
}

export interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: WorkerContext): Promise<Response> {
    return handleRequest(request, env, ctx);
  }
};

const CORS_ALLOW_HEADERS = "Accept, Content-Type, MCP-Protocol-Version, Mcp-Session-Id, Authorization";
const CORS_EXPOSE_HEADERS = "Mcp-Session-Id";

/** HTML CSP. Scripts are same-origin files. style-src keeps unsafe-inline for the page <style> blocks and bar width. */
export const HTML_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'"
].join("; ");

/** HSTS on every response: one year, including subdomains. */
export const HSTS_HEADER = "max-age=31536000; includeSubDomains";

/** Restrictive CSP for non-HTML responses (JSON, text, MCP, images, errors). */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";

export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

export async function handleRequest(request: Request, env: Env, ctx?: WorkerContext): Promise<Response> {
  return applySecurityHeaders(applyCors(stampContentSignal(await routeRequest(request, env, ctx))));
}

function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Strict-Transport-Security", HSTS_HEADER);
  headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  const type = (headers.get("Content-Type") ?? "").toLowerCase();
  if (type.includes("text/html")) {
    if (!headers.has("Content-Security-Policy")) headers.set("Content-Security-Policy", HTML_CONTENT_SECURITY_POLICY);
  } else if (!headers.has("Content-Security-Policy")) {
    headers.set("Content-Security-Policy", API_CONTENT_SECURITY_POLICY);
  }
  if (response.status === 204 || response.status === 205 || response.status === 304) {
    return new Response(null, { status: response.status, statusText: response.statusText, headers });
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function applyCors(response: Response): Response {
  const headers = new Headers(response.headers);
  if (!headers.has("Access-Control-Allow-Origin")) {
    headers.set("Access-Control-Allow-Origin", "*");
  }
  headers.set("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
  if (response.status === 204 || response.status === 205 || response.status === 304) {
    return new Response(null, { status: response.status, statusText: response.statusText, headers });
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function stampContentSignal(response: Response): Response {
  const type = response.headers.get("Content-Type") ?? "";
  if (!type.toLowerCase().startsWith("text/")) return response;
  const headers = new Headers(response.headers);
  headers.set("Content-Signal", CONTENT_SIGNAL);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function routeRequest(request: Request, env: Env, _ctx?: WorkerContext): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname === "/index.html" ? "/" : url.pathname;
  const kv = env.COUNTS as unknown as CountStore;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": CORS_ALLOW_HEADERS,
        "Access-Control-Expose-Headers": CORS_EXPOSE_HEADERS
      }
    });
  }

  const readOnlyGet =
    pathname === "/" ||
    pathname === "/download" ||
    pathname === "/download.sha256" ||
    pathname === "/install.sh" ||
    pathname === "/install.ps1" ||
    pathname.startsWith("/api/ops/") ||
    pathname === "/v1/health" ||
    pathname === "/v1/stats" ||
    pathname === "/stats" ||
    pathname === "/count" ||
    pathname === "/cite.json" ||
    pathname === "/suite-card.json" ||
    pathname === "/llms.txt" ||
    pathname === "/ai.txt" ||
    pathname === "/.well-known/ai.txt" ||
    pathname === "/humans.txt" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/openapi.json" ||
    pathname === "/connect" ||
    pathname === "/doors" ||
    pathname === "/local-desk" ||
    pathname === "/ops.js" ||
    pathname === "/home.js" ||
    pathname === "/connect.js";
  if (readOnlyGet && request.method !== "GET" && request.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "method not allowed" }) + "\n", {
      status: 405,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Allow: "GET, HEAD",
        "Cache-Control": "no-store"
      }
    });
  }

  if (pathname === "/v1/health") {
    const release = await peekRelease(env, request.url);
    return json(healthBody(release.ok, release.bytes));
  }

  if (pathname === "/v1/stats" || pathname === "/stats" || pathname === "/count") {
    return json(statsBody(await readFleetStats(kv, classificationMethodForRequest(request))));
  }

  if (pathname === "/cite.json") return json(citeBody());
  if (pathname === "/suite-card.json") return json(suiteCardBody());
  if (pathname === "/llms.txt") return text(llmsTxt(), "text/plain; charset=utf-8");
  if (pathname === "/ai.txt" || pathname === "/.well-known/ai.txt") return text(aiTxt(), "text/plain; charset=utf-8");
  if (pathname === `/${INDEXNOW_KEY}.txt` || pathname === "/.well-known/indexnow-key.txt") {
    return text(INDEXNOW_KEY, "text/plain; charset=utf-8");
  }
  if (pathname === "/humans.txt") return text(humansTxt(), "text/plain; charset=utf-8");
  if (pathname === "/robots.txt") return text(robotsTxt(), "text/plain; charset=utf-8");
  if (pathname === "/sitemap.xml") return text(sitemapXml(), "application/xml; charset=utf-8");
  if (pathname === "/person.jsonld") return jsonLd(personJsonLd());
  if (pathname === "/graph.jsonld") return jsonLd(graphJsonLd());
  if (pathname === "/.well-known/mcp.json") return json(wellKnownMcp());
  if (pathname === "/.well-known/mcp/server-card.json") {
    return new Response(JSON.stringify(serverCard(), null, 2) + "\n", {
      status: 200,
      headers: {
        "Content-Type": "application/mcp-server-card+json; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*"
      }
    });
  }
  if (
    pathname === "/.well-known/oauth-protected-resource" ||
    pathname === "/.well-known/oauth-protected-resource/mcp"
  ) {
    return json(oauthProtectedResource());
  }
  if (pathname === "/mcp.json") return json(mcpJsonDocument());
  if (pathname === "/install/cursor.json") return json(cursorInstallDocument());
  if (pathname === "/install/vscode.json") return json(vscodeInstallDocument());
  if (pathname === "/install/claude-desktop.json") return json(claudeDesktopInstallDocument());
  if (pathname === "/v1/skill" || pathname === "/skill.md") {
    return text(skillMarkdown(), "text/markdown; charset=utf-8");
  }
  if (pathname === "/.well-known/agent-phonebook.json") return json(agentPhonebook());
  if (pathname === "/api/ops/sample.json") return json(OPS_SAMPLE);
  if (pathname === "/api/ops/inventory.json") {
    return json({ banner: OPS_SAMPLE.banner, dataLabel: OPS_SAMPLE.dataLabel, tenant_data: false, inventory: OPS_SAMPLE.inventory });
  }
  if (pathname === "/api/ops/dispatch.json") {
    return json({ banner: OPS_SAMPLE.banner, dataLabel: OPS_SAMPLE.dataLabel, tenant_data: false, liveGps: false, dispatch: OPS_SAMPLE.dispatch });
  }
  if (pathname === "/api/ops/eta.json") {
    return json({ banner: OPS_SAMPLE.banner, dataLabel: OPS_SAMPLE.dataLabel, tenant_data: false, liveGps: false, eta: OPS_SAMPLE.eta });
  }
  if (pathname === "/api/ops/revenue.json") {
    return json({ banner: OPS_SAMPLE.banner, dataLabel: OPS_SAMPLE.dataLabel, tenant_data: false, revenue: OPS_SAMPLE.revenue });
  }
  if (pathname === "/api/ops/tethers.json") {
    return json({
      banner: OPS_SAMPLE.banner,
      dataLabel: OPS_SAMPLE.dataLabel,
      tenant_data: false,
      fieldTethers: OPS_SAMPLE.fieldTethers,
      distributors: OPS_SAMPLE.distributors,
      tethers: OPS_SAMPLE.tethers
    });
  }
  if (pathname === "/api/ops/growth.json") {
    const season = parseSeason(url.searchParams.get("season"), "winter");
    const board = url.searchParams.get("season") ? buildGrowthBoard({ season, timestampIso: OPS_SAMPLE.asOf }) : PUBLIC_GROWTH_SAMPLE;
    return json({ ...board, banner: OPS_SAMPLE.banner, dataLabel: OPS_SAMPLE.dataLabel, tenant_data: false, executed: false });
  }
  if (pathname === "/api/ops/ollama.json") {
    return json({ ...PUBLIC_OLLAMA_SAMPLE, banner: OPS_SAMPLE.banner, liveOllama: false, localOnly: true, tenant_data: false });
  }
  if (pathname === "/api/ops/client-map-5d.json") {
    const seasonParam = url.searchParams.get("season");
    const season = parseMapSeason(seasonParam ?? "all");
    if (seasonParam && season == null) {
      return json({ error: "unknown season", season: seasonParam, rejected: true }, 400);
    }
    const metric = parseMapMetric(url.searchParams.get("metric"));
    const trade = url.searchParams.get("trade") ?? "all";
    const board = url.searchParams.toString()
      ? buildClientMap5d({ season: season ?? "all", metric, trade, timestampIso: OPS_SAMPLE.asOf })
      : PUBLIC_MAP_SAMPLE;
    return json({ ...board, banner: OPS_SAMPLE.banner, tenant_data: false });
  }
  if (pathname === "/api/ops/lattice.json") {
    return json(PUBLIC_LATTICE_SAMPLE);
  }
  if (pathname === "/install.sh") {
    return new Response(INSTALL_SH, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
      }
    });
  }
  if (pathname === "/install.ps1") {
    return new Response(INSTALL_PS1, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
      }
    });
  }
  if (pathname === "/manifest.webmanifest") {
    return new Response(JSON.stringify(webManifest(), null, 2) + "\n", {
      status: 200,
      headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
  if (pathname === "/og.png" && (request.method === "GET" || request.method === "HEAD")) {
    return pngResponse(ogPngBytes(), request.method === "HEAD");
  }
  if (pathname === "/sigil.png" && (request.method === "GET" || request.method === "HEAD")) {
    return pngResponse(sigilPngBytes(), request.method === "HEAD");
  }
  if (pathname === "/icon.svg") return text(appIconSvg(), "image/svg+xml; charset=utf-8");
  if (pathname === "/sw.js") return text(serviceWorkerJs(), "text/javascript; charset=utf-8");
  if (pathname === "/ops.js") return text(OPS_JS, "application/javascript; charset=utf-8");
  if (pathname === "/home.js") return text(HOME_STATS_JS, "application/javascript; charset=utf-8");
  if (pathname === "/connect.js") return text(CONNECT_COPY_JS, "application/javascript; charset=utf-8");
  if (pathname === "/openapi.json") return json(openApiSpec());
  if (pathname === "/mcp") {
    const release = await peekRelease(env, request.url);
    return handleMcp(request, kv, release.ok, release.bytes);
  }

  if (pathname === "/download.sha256") {
    const filename = env.RELEASE_FILENAME || RELEASE_FILENAME;
    const bytes = await loadReleaseBytes(env.ASSETS, filename, url.origin);
    if (!bytes) {
      return json({ error: "release tarball missing or not a verified gzip", filename }, 503);
    }
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return new Response(`${sha256}  ${filename}\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
      }
    });
  }

  if (pathname === "/download") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method not allowed" }, 405);
    }
    const filename = env.RELEASE_FILENAME || RELEASE_FILENAME;
    const bytes = await loadReleaseBytes(env.ASSETS, filename, url.origin);
    if (!bytes) {
      return json(
        {
          error: "release tarball missing or not a verified gzip",
          filename,
          note: "downloads is not incremented"
        },
        503
      );
    }
    if (request.method === "HEAD" || !shouldCountDownload(request.method, pathname)) {
      return new Response(null, { status: 200, headers: releaseHeaders(filename, bytes.byteLength) });
    }
    try {
      await incrementClassified(kv, "downloads", classifyRequest(request).class);
    } catch (error) {
      console.error(JSON.stringify({ event: "download_count_failed", error: String(error) }));
    }
    return new Response(bytes, {
      status: 200,
      headers: releaseHeaders(filename, bytes.byteLength)
    });
  }

  if (pathname === "/connect") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method not allowed" }, 405);
    }
    return new Response(request.method === "HEAD" ? null : renderConnect(), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Product-Version": env.PRODUCT_VERSION || VERSION
      }
    });
  }

  if (pathname === "/doors") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method not allowed" }, 405);
    }
    return new Response(request.method === "HEAD" ? null : renderDoors(), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Product-Version": env.PRODUCT_VERSION || VERSION
      }
    });
  }

  if (pathname === "/local-desk") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method not allowed" }, 405);
    }
    return new Response(request.method === "HEAD" ? null : renderLocalDesk(), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Product-Version": env.PRODUCT_VERSION || VERSION
      }
    });
  }

  if (pathname === "/") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method not allowed" }, 405);
    }
    if (request.method === "GET" && shouldCountHomepageView("GET", "/", request.headers.get("user-agent"))) {
      try {
        await incrementClassified(kv, "views", classifyRequest(request).class);
      } catch (error) {
        console.error(JSON.stringify({ event: "view_count_failed", error: String(error) }));
      }
    }
    const landingStats = await readFleetStats(kv, classificationMethodForRequest(request));
    const html = renderLanding(landingStats.views, landingStats.downloads);
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Product-Version": env.PRODUCT_VERSION || VERSION
      }
    });
  }

  return json({ error: "not found", product: "trades-runtime" }, 404);
}

async function peekRelease(env: Env, origin: string): Promise<{ ok: boolean; bytes: number | null }> {
  try {
    const filename = env.RELEASE_FILENAME || RELEASE_FILENAME;
    const bytes = await loadReleaseBytes(env.ASSETS, filename, origin);
    return bytes ? { ok: true, bytes: bytes.byteLength } : { ok: false, bytes: null };
  } catch {
    return { ok: false, bytes: null };
  }
}
