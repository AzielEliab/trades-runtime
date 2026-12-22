import {
  AUTHOR,
  CITE_SAME_AS,
  COMPATIBLE_AI_CLIENTS,
  HONESTY,
  IDENTITY,
  KEYWORDS,
  DEPLOYED_WORKER_VERSION,
  GLAMA_LISTING_NOTE,
  OBSERVED_LIVE_WORKER_CHECKED,
  OBSERVED_LIVE_WORKER_VERSION,
  PRODUCT_LABEL,
  GLAMA_LISTING_STALE,
  GLAMA_PUBLIC_LATEST,
  GLAMA_PUBLIC_VERSION,
  LICENSE,
  PERSON_ID,
  PERSON_URL,
  PRODUCT,
  PRODUCT_TITLE,
  PUBLIC_ORIGIN,
  RELEASE_FILENAME,
  REPOSITORY,
  SOFTWARES_TAB,
  VERSION,
  X_HANDLE,
  X_URL,
  ecosystemCrossReference
} from "./identity.js";
import { STATS_NOTE, type FleetStats } from "./counters.js";
import { DISTRIBUTOR_PEERS, FIELD_TETHERS, LOCAL_CATALOG_NOTE, LOCAL_MODULES, LOCAL_PLATFORM_PEERS } from "./local-catalog.js";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2) + "\n", {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

export function jsonLd(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2) + "\n", {
    status,
    headers: {
      "Content-Type": "application/ld+json; charset=utf-8",
      "Cache-Control": status === 200 ? "public, max-age=300" : "no-store",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

export function text(body: string, type: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": type,
      "Cache-Control": status === 200 ? "public, max-age=300" : "no-store"
    }
  });
}

export function healthBody(releaseReady: boolean, releaseBytes: number | null): Record<string, unknown> {
  return {
    ok: true,
    product: PRODUCT,
    title: PRODUCT_TITLE,
    version: VERSION,
    product_label: PRODUCT_LABEL,
    author: AUTHOR,
    identity: IDENTITY,
    person_id: PERSON_ID,
    license: LICENSE,
    live_backends: false,
    pilot_started: false,
    field_claim: false,
    field_softwares_1_0: "ready",
    office_softwares_1_0: "ready",
    implementation: "shop-self-serve",
    central_operator_pilot: false,
    hosted_company_os: false,
    tenant_data: false,
    servicetitan_write: false,
    probooks_write: false,
    pages: "off",
    role: "public-giveaway",
    worker: PUBLIC_ORIGIN,
    download: `${PUBLIC_ORIGIN}/download`,
    release: RELEASE_FILENAME,
    release_ready: releaseReady,
    release_bytes: releaseBytes,
    honesty: HONESTY.product
  };
}

export function citeBody(): Record<string, unknown> {
  return {
    product: PRODUCT,
    name: PRODUCT_TITLE,
    title: PRODUCT_TITLE,
    version: VERSION,
    product_label: PRODUCT_LABEL,
    track: "L",
    author: AUTHOR,
    identity: IDENTITY,
    person_id: PERSON_ID,
    license: LICENSE,
    live_backends: false,
    pilot_started: false,
    field_claim: false,
    field_softwares_1_0: "ready",
    office_softwares_1_0: "ready",
    implementation: "shop-self-serve",
    central_operator_pilot: false,
    hosted_company_os: false,
    pages: "off",
    tenant_data: false,
    glama_listing: false,
    glama_public_version: GLAMA_PUBLIC_VERSION,
    glama_public_latest: GLAMA_PUBLIC_LATEST,
    glama_listing_stale: GLAMA_LISTING_STALE,
    deployed_worker_version: DEPLOYED_WORKER_VERSION,
    observed_live_worker_version: OBSERVED_LIVE_WORKER_VERSION,
    observed_live_worker_checked: OBSERVED_LIVE_WORKER_CHECKED,
    suite_card: `${PUBLIC_ORIGIN}/suite-card.json`,
    glama_note: GLAMA_LISTING_NOTE,
    repository: REPOSITORY,
    worker: PUBLIC_ORIGIN,
    download: `${PUBLIC_ORIGIN}/download`,
    health: `${PUBLIC_ORIGIN}/v1/health`,
    stats: `${PUBLIC_ORIGIN}/v1/stats`,
    count: `${PUBLIC_ORIGIN}/count`,
    openapi: `${PUBLIC_ORIGIN}/openapi.json`,
    mcp: `${PUBLIC_ORIGIN}/mcp`,
    skill: `${PUBLIC_ORIGIN}/v1/skill`,
    llms: `${PUBLIC_ORIGIN}/llms.txt`,
    agent_phonebook: `${PUBLIC_ORIGIN}/.well-known/agent-phonebook.json`,
    mcp_tools: [
      "trades_runtime_health",
      "trades_runtime_stats",
      "trades_runtime_cite",
      "trades_runtime_skill",
      "trades_runtime_inventory",
      "trades_runtime_dispatch",
      "trades_runtime_eta",
      "trades_runtime_revenue",
      "trades_runtime_tethers",
      "trades_runtime_growth",
      "trades_runtime_ollama",
      "trades_runtime_client_map_5d",
      "trades_runtime_decision_lattice"
    ],
    ops_api: [
      `${PUBLIC_ORIGIN}/api/ops/sample.json`,
      `${PUBLIC_ORIGIN}/api/ops/inventory.json`,
      `${PUBLIC_ORIGIN}/api/ops/dispatch.json`,
      `${PUBLIC_ORIGIN}/api/ops/eta.json`,
      `${PUBLIC_ORIGIN}/api/ops/revenue.json`,
      `${PUBLIC_ORIGIN}/api/ops/tethers.json`,
      `${PUBLIC_ORIGIN}/api/ops/growth.json`,
      `${PUBLIC_ORIGIN}/api/ops/ollama.json`,
      `${PUBLIC_ORIGIN}/api/ops/client-map-5d.json`,
      `${PUBLIC_ORIGIN}/api/ops/lattice.json`
    ],
    ai: `${PUBLIC_ORIGIN}/ai.txt`,
    humans: `${PUBLIC_ORIGIN}/humans.txt`,
    robots: `${PUBLIC_ORIGIN}/robots.txt`,
    sitemap: `${PUBLIC_ORIGIN}/sitemap.xml`,
    person_jsonld: `${PUBLIC_ORIGIN}/person.jsonld`,
    graph_jsonld: `${PUBLIC_ORIGIN}/graph.jsonld`,
    mcp_discovery: `${PUBLIC_ORIGIN}/.well-known/mcp.json`,
    software_tab: SOFTWARES_TAB,
    compatible_ai_clients: [...COMPATIBLE_AI_CLIENTS],
    sameAs: [...CITE_SAME_AS],
    keywords: [...KEYWORDS],
    honesty: HONESTY.product,
    counters: HONESTY.counters,
    local_package: {
      runs_here: false,
      note: LOCAL_CATALOG_NOTE,
      modules: LOCAL_MODULES.map((m) => ({ ...m })),
      platform_peers: LOCAL_PLATFORM_PEERS.map((p) => ({ ...p })),
      field_tethers: FIELD_TETHERS.map((tether) => ({ ...tether })),
      distributors: DISTRIBUTOR_PEERS.map((tether) => ({ ...tether }))
    },
    how_to_cite: `Eliab, Aziel. (2026). ${PRODUCT_TITLE} ${VERSION} [Software]. ${LICENSE}. ${REPOSITORY} · ${PUBLIC_ORIGIN}/`
  };
}

export function llmsTxt(): string {
  return `# Trades-Runtime
> Shadow-first local BYO runtime for HVAC, plumbing, electrical, sewer, and cross-trades.
> Author / identity: Aziel Eliab only. Person @id ${PERSON_ID}
> X / Twitter: ${X_HANDLE} ${X_URL}
> Version: ${VERSION} (Worker source in this repo)
> Product label: ${PRODUCT_LABEL} (installable). Field Softwares 1.0 and Office Softwares 1.0 are ready for shop self-implementation. This Worker is the public demo. pilot_started false. live_backends false. No tenant data on this Worker.
> Worker source pin is ${VERSION}. x-product-version and /v1/health in this source match that pin.
> Already-running Worker checked ${OBSERVED_LIVE_WORKER_CHECKED} is ${OBSERVED_LIVE_WORKER_VERSION}. This source does not deploy.
> Public Glama listing: Latest/releaseVersion ${GLAMA_PUBLIC_LATEST}. Glama's public mirror remains at 1.0.0-local because paid Make Release is not used. The Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at ${VERSION}. Catch-up pending. Local Softwares 1.0. Not a Field 1.0 claim. Not Office Softwares 1.0.
> License: ${LICENSE}
> Worker: ${PUBLIC_ORIGIN}

${HONESTY.product}

## Dual surface
- Humans: ${PUBLIC_ORIGIN}/ — giveaway Worker UI on this VibeLock host (browser / PWA) without downloading first
- Plain commands on the installed package: help, softwares, version, health
- Suite shell card: ${PUBLIC_ORIGIN}/suite-card.json
- Agents: POST ${PUBLIC_ORIGIN}/mcp · ${PUBLIC_ORIGIN}/openapi.json · ${PUBLIC_ORIGIN}/connect · ${PUBLIC_ORIGIN}/llms.txt · ${PUBLIC_ORIGIN}/ai.txt
- Optional pack: counted GET ${PUBLIC_ORIGIN}/download (${RELEASE_FILENAME}). The operator desk with your own ServiceTitan and ProBooks installs locally from that pack.

## Discovery (Growth-ON)
- robots.txt — full AI Allow + Content-Signal (search/ai-input/ai-train)
- sitemap.xml
- cite.json · person.jsonld · graph.jsonld
- .well-known/mcp.json
- Connect clients: ${PUBLIC_ORIGIN}/connect
- .well-known/ai.txt
- /doors — live public ecosystem
- Softwares tab: ${SOFTWARES_TAB}
- Stats: ${PUBLIC_ORIGIN}/v1/stats · ${PUBLIC_ORIGIN}/count

## Install
\`\`\`
curl -fsSL ${PUBLIC_ORIGIN}/download -o ${RELEASE_FILENAME}
tar -xzf ${RELEASE_FILENAME}
\`\`\`

## In the local package (runs on the operator machine, not on this Worker)
${LOCAL_CATALOG_NOTE}
Modules: ${LOCAL_MODULES.map((m) => m.slug).join(", ")}
Platform peers: ${LOCAL_PLATFORM_PEERS.map((p) => `${p.label} (${p.mode}, mapping ${p.mappingConfidence})`).join("; ")}
Field tethers: ${FIELD_TETHERS.map((tether) => tether.label).join(", ")}
Distributors: ${DISTRIBUTOR_PEERS.map((tether) => tether.label).join(", ")}

## MCP tools
Read-only tools: trades_runtime_health, trades_runtime_stats, trades_runtime_cite, trades_runtime_skill, trades_runtime_inventory, trades_runtime_dispatch, trades_runtime_eta, trades_runtime_revenue, trades_runtime_tethers, trades_runtime_growth, trades_runtime_ollama, trades_runtime_client_map_5d, trades_runtime_decision_lattice.
Sample ops JSON: ${PUBLIC_ORIGIN}/api/ops/sample.json, ${PUBLIC_ORIGIN}/api/ops/inventory.json, ${PUBLIC_ORIGIN}/api/ops/dispatch.json, ${PUBLIC_ORIGIN}/api/ops/eta.json, ${PUBLIC_ORIGIN}/api/ops/revenue.json, ${PUBLIC_ORIGIN}/api/ops/tethers.json, ${PUBLIC_ORIGIN}/api/ops/growth.json, ${PUBLIC_ORIGIN}/api/ops/ollama.json, ${PUBLIC_ORIGIN}/api/ops/client-map-5d.json, ${PUBLIC_ORIGIN}/api/ops/lattice.json.
Installers: ${PUBLIC_ORIGIN}/install.sh and ${PUBLIC_ORIGIN}/install.ps1.
Agent phonebook: ${PUBLIC_ORIGIN}/.well-known/agent-phonebook.json

## AI clients
${COMPATIBLE_AI_CLIENTS.map((name) => `- ${name}`).join("\n")}

${ecosystemCrossReference()}
`;
}

export function skillMarkdown(): string {
  return `# Trades-Runtime skill

Product: Trades-Runtime ${VERSION}
${GLAMA_LISTING_NOTE}
Author / identity: Aziel Eliab only
Person @id: ${PERSON_ID}
X / Twitter: ${X_HANDLE} ${X_URL}
License: ${LICENSE}
Worker: ${PUBLIC_ORIGIN}
Connect: ${PUBLIC_ORIGIN}/connect

## What it is

Local-first BYO TypeScript runtime for HVAC, plumbing, electrical, sewer, and cross-trades.
People bring their own ServiceTitan and ProBooks. Humans use the giveaway Worker UI on this VibeLock host (browser / PWA) without downloading first. Agents use OpenAPI and MCP. The optional counted pack is GET /download. The operator desk still installs on the operator machine.
Thin OpenAPI/MCP for health, stats, cite, skill, inventory, dispatch, eta, revenue, tethers, growth, ollama, 5D Map, and the decision lattice.
Tools: trades_runtime_health, trades_runtime_stats, trades_runtime_cite, trades_runtime_skill, trades_runtime_inventory, trades_runtime_dispatch, trades_runtime_eta, trades_runtime_revenue, trades_runtime_tethers, trades_runtime_growth, trades_runtime_ollama, trades_runtime_client_map_5d, trades_runtime_decision_lattice.
Sample ops JSON: ${PUBLIC_ORIGIN}/api/ops/sample.json, ${PUBLIC_ORIGIN}/api/ops/inventory.json, ${PUBLIC_ORIGIN}/api/ops/dispatch.json, ${PUBLIC_ORIGIN}/api/ops/eta.json, ${PUBLIC_ORIGIN}/api/ops/revenue.json, ${PUBLIC_ORIGIN}/api/ops/tethers.json, ${PUBLIC_ORIGIN}/api/ops/growth.json, ${PUBLIC_ORIGIN}/api/ops/ollama.json, ${PUBLIC_ORIGIN}/api/ops/client-map-5d.json, ${PUBLIC_ORIGIN}/api/ops/lattice.json.
5D Map: baseModel aziel-runtime-4d-map, calibratedFor trades-runtime, modifiesAzielRuntime false.
Agent phonebook: ${PUBLIC_ORIGIN}/.well-known/agent-phonebook.json.

## In the local package (not on this Worker)

${LOCAL_CATALOG_NOTE}

Modules:
${LOCAL_MODULES.map((m) => `- ${m.slug}: ${m.summary}`).join("\n")}

Platform peers (folder data/inbound/<kind>/):
${LOCAL_PLATFORM_PEERS.map((p) => `- ${p.label}: ${p.mode === "file-drop" ? "file drop only" : "file drop + optional read-only pull"}; mapping ${p.mappingConfidence}`).join("\n")}

Field tethers: ${FIELD_TETHERS.map((tether) => tether.label).join(", ")}
Distributors: ${DISTRIBUTOR_PEERS.map((tether) => tether.label).join(", ")}

## Honest counters

${HONESTY.counters}

## Install

curl -fsSL ${PUBLIC_ORIGIN}/download -o ${RELEASE_FILENAME}
tar -xzf ${RELEASE_FILENAME} && cd package && npm install && npm test
npx tsx src/cli.ts desk
`;
}

export function openApiSpec(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: {
      title: PRODUCT_TITLE,
      version: VERSION,
      summary: "Public giveaway Worker for Trades-Runtime. Read-only distribution surface.",
      description: `${HONESTY.product} Counters: ${STATS_NOTE}`,
      contact: { name: AUTHOR, url: PERSON_URL },
      license: { name: LICENSE },
      "x-identity": IDENTITY,
      "x-person-id": PERSON_ID,
      "x-compatible-ai-clients": [...COMPATIBLE_AI_CLIENTS]
    },
    servers: [{ url: PUBLIC_ORIGIN }],
    paths: {
      "/": {
        get: {
          summary: "Human landing HTML",
          description: "Increments views once on HTML 200. Health-check user-agents are excluded."
        }
      },
      "/download": {
        get: {
          summary: "Counted release tarball",
          description: "Increments downloads once after gzip verify on 200. Failed responses do not increment."
        }
      },
      "/download.sha256": {
        get: {
          summary: "SHA-256 of the bundled release tarball. Does not increment counters."
        }
      },
      "/v1/health": { get: { summary: "Health JSON. Does not increment counters." } },
      "/v1/stats": {
        get: {
          summary: "Honest KV views/downloads + human/bot fleet split. Does not increment counters."
        }
      },
      "/stats": { get: { summary: "Alias of /v1/stats." } },
      "/count": { get: { summary: "Alias of /v1/stats (fleet download-tracker shape)." } },
      "/cite.json": {
        get: {
          summary: "Public cite. Does not increment counters.",
          description: "Includes local_package: the local runtime's modules and platform peers (mode and mappingConfidence). They run only on the operator machine, never on this Worker."
        }
      },
      "/suite-card.json": {
        get: {
          summary: "AZInterface suite shell entry for this separate package. Does not increment counters."
        }
      },
      "/llms.txt": { get: { summary: "LLM-oriented product text." } },
      "/ai.txt": { get: { summary: "Honest trades product lead for agents and crawlers." } },
      "/.well-known/ai.txt": { get: { summary: "Same lead as /ai.txt, including the live public ecosystem." } },
      "/doors": { get: { summary: "Ecosystem / Doors. Clickable sister sites and runtimes. HTML." } },
      "/humans.txt": { get: { summary: "Short human pointer to the Worker UI, with the optional counted pack at /download." } },
      "/robots.txt": { get: { summary: "Open crawl Allow list + Content-Signal." } },
      "/sitemap.xml": { get: { summary: "Absolute URLs for this Worker." } },
      "/person.jsonld": { get: { summary: "Person JSON-LD. Machine 15:20 disambiguation. No HTML chrome." } },
      "/graph.jsonld": { get: { summary: "SoftwareApplication + WebSite + Person JSON-LD." } },
      "/.well-known/mcp.json": { get: { summary: "MCP discovery for POST /mcp + OpenAPI." } },
      "/.well-known/mcp/server-card.json": {
        get: { summary: "MCP server card. Public streamable HTTP remote. No authentication." }
      },
      "/.well-known/oauth-protected-resource": {
        get: {
          summary: "OAuth protected resource metadata. Public server. authorization_servers is empty."
        }
      },
      "/connect": { get: { summary: "HTML connect page for ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio." } },
      "/mcp.json": { get: { summary: "Generic mcpServers document for the public HTTP MCP." } },
      "/install/cursor.json": { get: { summary: "Cursor mcp.json snippet. URL only. No authentication." } },
      "/install/vscode.json": { get: { summary: "VS Code mcp.json snippet. servers + type http." } },
      "/install/claude-desktop.json": { get: { summary: "Claude desktop mcpServers snippet. URL only. No authentication." } },
      "/v1/skill": { get: { summary: "Agent skill markdown, including what the local package carries (modules, platform peers, mapping confidence)." } },
      "/.well-known/agent-phonebook.json": {
        get: { summary: "Agent Phonebook claim file. application/json. No tenant data." }
      },
      "/api/ops/sample.json": { get: { summary: "Sample demo operations snapshot. Not tenant data." } },
      "/api/ops/inventory.json": { get: { summary: "Sample truck and in-house inventory. Not tenant data." } },
      "/api/ops/dispatch.json": { get: { summary: "Sample right-tech GPS routing ranks. Not a live GPS feed." } },
      "/api/ops/eta.json": { get: { summary: "Sample office ETA clocks. Not a live vehicle track." } },
      "/api/ops/revenue.json": { get: { summary: "Sample daily through annual revenue goals." } },
      "/api/ops/tethers.json": { get: { summary: "Field tethers and distributor peers, including Jobber, HomePro, ServiceTitan, Bluon, and Fieldpiece." } },
      "/api/ops/growth.json": { get: { summary: "Sample top-sold items, seasonal promos, shadow campaign projections, ad monitor, and channel calibration. executed false." } },
      "/api/ops/ollama.json": { get: { summary: "Sample Ollama advisor preview. liveOllama false. localOnly true." } },
      "/api/ops/client-map-5d.json": { get: { summary: "Sample 5D Map by Chicago-area 606xx ZIP boundaries. modifiesAzielRuntime false." } },
      "/api/ops/lattice.json": { get: { summary: "Sample SHA-256 decision lattice and verify result." } },
      "/install.sh": { get: { summary: "macOS/Linux installer script. text/plain. nosniff." } },
      "/install.ps1": { get: { summary: "Windows PowerShell installer script. text/plain. nosniff." } },
      "/manifest.webmanifest": { get: { summary: "PWA manifest. No external fonts or scripts." } },
      "/local-desk": {
        get: { summary: "Install notes for the local operator desk. HTML. This Worker does not host tenant metrics." }
      },
      "/icon.svg": { get: { summary: "PWA icon. image/svg+xml." } },
      "/sw.js": { get: { summary: "Service worker. Network-only fetch. text/javascript." } },
      "/ops.js": {
        get: { summary: "Operations preview script. application/javascript. No inline script. nosniff." }
      },
      "/home.js": { get: { summary: "Homepage counter refresh script. application/javascript." } },
      "/connect.js": { get: { summary: "Connect page copy-button script. application/javascript." } },
      "/openapi.json": { get: { summary: "This OpenAPI document." } },
      "/mcp": {
        get: { summary: "MCP transport note. Use POST for JSON-RPC." },
        post: {
          summary: "Read-only MCP JSON-RPC (initialize, tools/list, tools/call)",
          description:
            "Tools: trades_runtime_health, trades_runtime_stats, trades_runtime_cite, trades_runtime_skill, trades_runtime_inventory, trades_runtime_dispatch, trades_runtime_eta, trades_runtime_revenue, trades_runtime_tethers, trades_runtime_growth, trades_runtime_ollama, trades_runtime_client_map_5d, trades_runtime_decision_lattice. Each tool sets readOnlyHint true. Public, no OAuth. Sample ops JSON is /api/ops/*.json. Agent phonebook is /.well-known/agent-phonebook.json. initialize echoes 2025-11-25 when the client requests it, and still echoes 2024-11-05, 2025-03-26, and 2025-06-18. Does not increment counters. cite and skill describe the local package's modules and platform peers; none of them runs here."
        }
      }
    }
  };
}

export function statsBody(stats: FleetStats): Record<string, unknown> {
  return { ...stats };
}
