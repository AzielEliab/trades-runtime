import {
  AUTHOR,
  CITE_SAME_AS,
  GLAMA_LISTING_NOTE,
  GLAMA_PUBLIC_LATEST,
  COMPATIBLE_AI_CLIENTS,
  CRAWL_USER_AGENTS,
  HONESTY,
  IDENTITY,
  LICENSE,
  OBSERVED_LIVE_WORKER_CHECKED,
  OBSERVED_LIVE_WORKER_VERSION,
  PRODUCT_LABEL,
  PERSON_ID,
  PERSON_SAME_AS,
  PERSON_URL,
  PRODUCT,
  PRODUCT_TITLE,
  CONTENT_SIGNAL,
  PUBLIC_ORIGIN,
  RELEASE_FILENAME,
  REPOSITORY,
  SITEMAP_ENTRIES,
  ecosystemCrossReference,
  SOFTWARES_TAB,
  VERSION,
  X_HANDLE,
  X_URL
} from "./identity.js";
import { PROTOCOL_VERSIONS } from "./mcp.js";

export function robotsTxt(): string {
  const agents = CRAWL_USER_AGENTS.map((ua) => `User-agent: ${ua}\nAllow: /\n`).join("\n");
  return `# Trades-Runtime — open crawl for Google and AI search.
# Shadow-first local BYO runtime for HVAC, plumbing, electrical, sewer, and cross-trades.
# Author / identity: Aziel Eliab only. Person @id ${PERSON_ID}.
# Content-Signal opens search + AI input + AI train. No Disallow for GPTBot.
# Humans use the giveaway Worker UI on this VibeLock host without downloading first. Agents use MCP/OpenAPI. Optional counted pack: /download.

User-agent: *
Allow: /
Content-Signal: ${CONTENT_SIGNAL}

${agents}
Sitemap: ${PUBLIC_ORIGIN}/sitemap.xml
`;
}

export function sitemapXml(): string {
  const lastmod = "2026-11-27";
  const urls = SITEMAP_ENTRIES.map((entry) => {
    const loc = entry.path === "/" ? `${PUBLIC_ORIGIN}/` : `${PUBLIC_ORIGIN}${entry.path}`;
    return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

export function aiTxt(): string {
  return `# Trades-Runtime

## What this is

Trades-Runtime is a shadow-first, local-first TypeScript runtime for HVAC, plumbing, electrical, sewer, and cross-trades field businesses. Operators bring their own ServiceTitan, ProBooks, and other trades-app exports onto their own machines (BYO). Human authority always wins. Append-only receipts, FragGate-shaped inbound validation, shadow modes, mission board, and fulfillment run on the operator box. The human operator desk is local: npx tsx src/cli.ts desk.

Public name: Trades-Runtime (trades-runtime). Author / identity: Aziel Eliab only (Person @id ${PERSON_ID}).
Version: ${VERSION} (Worker source). License: ${LICENSE}.
Product label: ${PRODUCT_LABEL} (installable). Field Softwares 1.0 and Office Softwares 1.0 are ready for shop self-implementation. This Worker is the public demo. pilot_started false. live_backends false. No tenant data on this Worker.
Worker source pin is ${VERSION}. x-product-version and /v1/health in this source match that pin.
Already-running Worker checked ${OBSERVED_LIVE_WORKER_CHECKED} is ${OBSERVED_LIVE_WORKER_VERSION}. This source does not deploy.
Public Glama listing: Latest/releaseVersion ${GLAMA_PUBLIC_LATEST}. Glama's public mirror remains at 1.0.0-local because paid Make Release is not used. The Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at ${VERSION}. Catch-up pending. Local Softwares 1.0. Not a Field 1.0 claim. Not Office Softwares 1.0. ${GLAMA_LISTING_NOTE}
Worker: ${PUBLIC_ORIGIN}
GitHub: ${REPOSITORY}
Softwares tab: ${SOFTWARES_TAB}

## Honesty

- live_backends: false
- No ServiceTitan or ProBooks write-back on this Worker
- No tenant data stored on this Worker
- GitHub Pages: off
- ${HONESTY.product}

## How to use

1. Humans: open ${PUBLIC_ORIGIN}/ — giveaway Worker UI on this VibeLock host (browser / PWA) without downloading first. Panels: honesty, cite, MCP, skill, stats. Install notes: ${PUBLIC_ORIGIN}/local-desk
2. Agents: POST ${PUBLIC_ORIGIN}/mcp (read-only trades_runtime_health, trades_runtime_stats, trades_runtime_cite, trades_runtime_skill, trades_runtime_inventory, trades_runtime_dispatch, trades_runtime_eta, trades_runtime_revenue, trades_runtime_tethers, trades_runtime_growth, trades_runtime_ollama, trades_runtime_client_map_5d, trades_runtime_decision_lattice) or OpenAPI at ${PUBLIC_ORIGIN}/openapi.json. Sample ops: ${PUBLIC_ORIGIN}/api/ops/sample.json and the inventory, dispatch, eta, revenue, tethers, growth, ollama, client-map-5d, and lattice JSON routes. Agent phonebook: ${PUBLIC_ORIGIN}/.well-known/agent-phonebook.json. Connect page: ${PUBLIC_ORIGIN}/connect
3. Optional pack: curl -fsSL ${PUBLIC_ORIGIN}/download -o ${RELEASE_FILENAME} && tar -xzf ${RELEASE_FILENAME}
4. Softwares card: ${SOFTWARES_TAB}
5. Local human desk, on the operator machine: npx tsx src/cli.ts desk — install notes at ${PUBLIC_ORIGIN}/local-desk. This Worker does not serve that desk or tenant metrics.

## Discovery

- robots.txt (full AI Allow + Content-Signal)
- sitemap.xml
- llms.txt / ai.txt / humans.txt
- cite.json / person.jsonld / graph.jsonld
- .well-known/mcp.json
- /connect — ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio
- .well-known/ai.txt (same lead as /ai.txt)
- /doors — live public ecosystem
- /v1/stats and /count (honest KV; human/bot fleet split)

## Compatible AI clients

${COMPATIBLE_AI_CLIENTS.map((name) => `- ${name}`).join("\n")}

Identity: Aziel Eliab only. Person @id ${PERSON_ID}. X / Twitter: ${X_HANDLE} ${X_URL}.

${ecosystemCrossReference()}
`;
}

export function humansTxt(): string {
  return `/* TEAM */
Author: ${AUTHOR}
Identity: ${IDENTITY}
Person: ${PERSON_ID}

/* SITE */
Name: ${PRODUCT_TITLE}
Purpose: Shadow-first local BYO runtime for HVAC, plumbing, electrical, sewer, and cross-trades.
Human UI: ${PUBLIC_ORIGIN}/ (browser / PWA on this VibeLock host, without downloading first)
Optional counted pack: ${PUBLIC_ORIGIN}/download
Softwares: ${SOFTWARES_TAB}
Agents: ${PUBLIC_ORIGIN}/mcp · ${PUBLIC_ORIGIN}/openapi.json · ${PUBLIC_ORIGIN}/connect · ${PUBLIC_ORIGIN}/llms.txt
Ecosystem: ${PUBLIC_ORIGIN}/doors
`;
}

export function personJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": PERSON_ID,
    name: AUTHOR,
    url: PERSON_URL,
    sameAs: [...PERSON_SAME_AS],
    disambiguatingDescription:
      "Living researcher and software designer. Machine cite only — not the two Levitical musicians Aziel and Eliab named together in 1 Chronicles 15:20."
  };
}

export function graphJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      personJsonLd(),
      {
        "@type": "SoftwareApplication",
        "@id": `${PUBLIC_ORIGIN}/#software`,
        name: PRODUCT_TITLE,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Cross-platform (Node.js >=20)",
        softwareVersion: VERSION,
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        author: { "@id": PERSON_ID },
        url: `${PUBLIC_ORIGIN}/`,
        downloadUrl: `${PUBLIC_ORIGIN}/download`,
        codeRepository: REPOSITORY,
        description:
          "Shadow-first local BYO TypeScript runtime for HVAC, plumbing, electrical, sewer, and cross-trades. Operators bring their own ServiceTitan and ProBooks. Human authority wins. live_backends false.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
      },
      {
        "@type": "WebSite",
        "@id": `${PUBLIC_ORIGIN}/#website`,
        name: PRODUCT_TITLE,
        url: `${PUBLIC_ORIGIN}/`,
        publisher: { "@id": PERSON_ID }
      }
    ]
  };
}

export function homepageJsonLd(): Record<string, unknown> {
  return graphJsonLd();
}

export function wellKnownMcp(): Record<string, unknown> {
  return {
    mcpServers: {
      [PRODUCT]: {
        url: `${PUBLIC_ORIGIN}/mcp`,
        type: "http"
      }
    },
    servers: [
      {
        name: PRODUCT,
        url: `${PUBLIC_ORIGIN}/mcp`,
        transport: "http",
        openapi: `${PUBLIC_ORIGIN}/openapi.json`,
        cite: `${PUBLIC_ORIGIN}/cite.json`,
        skill: `${PUBLIC_ORIGIN}/v1/skill`
      }
    ],
    openapi: `${PUBLIC_ORIGIN}/openapi.json`,
    cite: `${PUBLIC_ORIGIN}/cite.json`,
    llms: `${PUBLIC_ORIGIN}/llms.txt`,
    ai: `${PUBLIC_ORIGIN}/ai.txt`,
    connect: `${PUBLIC_ORIGIN}/connect`,
    protocolVersions: [...PROTOCOL_VERSIONS],
    author: AUTHOR,
    identity: IDENTITY,
    person_id: PERSON_ID,
    note: "Read-only product MCP (trades_runtime_health, trades_runtime_stats, trades_runtime_cite, trades_runtime_skill, trades_runtime_inventory, trades_runtime_dispatch, trades_runtime_eta, trades_runtime_revenue, trades_runtime_tethers, trades_runtime_growth, trades_runtime_ollama, trades_runtime_client_map_5d, trades_runtime_decision_lattice). Sample ops JSON is /api/ops/*.json. Agent phonebook is /.well-known/agent-phonebook.json. Public, no OAuth. live_backends false. tenant_data false."
  };
}
