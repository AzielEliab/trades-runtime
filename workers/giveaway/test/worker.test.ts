import { describe, expect, it } from "vitest";
import type { FleetStats } from "../src/counters.js";
import { AUTHOR, COMPATIBLE_AI_CLIENTS, CONTENT_SIGNAL, INDEXNOW_KEY, RELEASE_FILENAME, VERSION, ecosystemCrossReference } from "../src/identity.js";
import { handleRequest } from "../src/index.js";
import { isGzipTarball } from "../src/release.js";
import { gzipBytes, makeEnv, MemoryKV, requestWithCf } from "./helpers.js";

const origin = "https://trades-runtime.vibelock.workers.dev";

async function hit(env: ReturnType<typeof makeEnv>, path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(new Request(`${origin}${path}`, init), env);
}

function counterFields(stats: FleetStats) {
  return {
    views: stats.views,
    downloads: stats.downloads,
    total: stats.total,
    views_human: stats.views_human,
    views_bot: stats.views_bot,
    downloads_human: stats.downloads_human,
    downloads_bot: stats.downloads_bot,
    human: stats.human,
    bot: stats.bot
  };
}

describe("agent phonebook claim", () => {
  it("serves GET /.well-known/agent-phonebook.json as the public claim file", async () => {
    const res = await hit(makeEnv(), "/.well-known/agent-phonebook.json");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
    const home = await (await hit(makeEnv(), "/")).text();
    const desk = await (await hit(makeEnv(), "/local-desk")).text();
    for (const html of [home, desk]) {
      expect(html).toContain("Sample Demo Data (local-first BYO — no tenant data stored on this Worker)");
      expect(html).toContain("Overview &amp; Metrics");
      expect(html).toContain("Dispatch &amp; GPS Routing");
      expect(html).toContain("Inventory (Trucks &amp; In-House)");
      expect(html).toContain("Tethers &amp; Distributors");
      expect(html).toContain("Reset Filters");
      expect(html).toContain("HomePro");
      expect(html).toContain("ServiceTitan Field App");
      expect(html).toContain("Fieldpiece App");
      expect(html).toContain("Grainger");
      expect(html).toContain('name="trade"');
      expect(html).toContain('value="below-par"');
      expect(html).not.toContain("SYN-");
    }
    expect(await res.json()).toEqual({
      agents: [
        {
          name: "io.github.AzielEliab/trades-runtime",
          description:
            "Local-first BYO MCP runtime for HVAC, plumbing, electrical, sewer, and cross-trades shop operations. Read-only public demo Worker with no tenant data.",
          endpoint: "https://trades-runtime.vibelock.workers.dev/mcp",
          protocol: "mcp",
          homepage: "https://github.com/AzielEliab/trades-runtime",
          tags: ["mcp", "hvac", "plumbing", "electrical", "sewer", "trades", "field-service", "local-first"]
        }
      ]
    });
  });
});

describe("giveaway Worker routes", () => {
  it("cites the local desk without hosting tenant metrics", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    const page = await hit(env, "/local-desk");
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("npx tsx src/cli.ts desk");
    expect(html).toContain("does not load company jobs");
    expect(html).toContain("Local alert rules stay on that machine");
    expect(html).toContain("npm run pilot:prep");
    expect(html).toContain("pilot_started false");
    expect(html).toContain("does not start a company pilot");
    expect(html).toContain("Aziel Eliab");
    expect(html).toContain('content="width=device-width, initial-scale=1, viewport-fit=cover"');
    expect(html).toContain("safe-area-inset-top");
    expect(html).toContain("min-height: 44px");
    expect(html).toContain("overflow-x: clip");
    expect(html).toContain(">Use on Worker<");
    expect(html).toContain("does not load company jobs");
    expect(html).not.toContain("SYN-");
    const stats = (await (await hit(env, "/v1/stats")).json()) as FleetStats;
    expect(stats.views).toBe(0);
  });

  it("serves landing HTML and increments views once per 200", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    const first = await hit(env, "/");
    expect(first.status).toBe(200);
    const html = await first.text();
    expect(html).toContain("Trades-Runtime");
    expect(html).toContain(AUTHOR);
    expect(html).toContain("BYO");
    expect(html).toContain("Use Trades-Runtime on this VibeLock Worker.");
    expect(html).toContain("Local Softwares 1.0");
    expect(html).toContain("npx tsx src/cli.ts softwares");
    expect(html).toContain("pilot_started false");
    expect(html).toContain("without downloading first");
    expect(html).toContain("local-first");
    expect(html).toContain("your machine");
    expect(html).toContain("live_backends false");
    expect(html).toContain("does not load company jobs");
    expect(html).toContain('content="width=device-width, initial-scale=1, viewport-fit=cover"');
    expect(html).toContain("safe-area-inset-top");
    expect(html).toContain("safe-area-inset-bottom");
    expect(html).toContain("safe-area-inset-left");
    expect(html).toContain("min-height: 44px");
    expect(html).toContain("overflow-x: clip");
    expect(html).toContain('id="workspace"');
    expect(html).toContain('id="honesty"');
    expect(html).toContain('id="cite"');
    expect(html).toContain('id="mcp"');
    expect(html).toContain('id="skill"');
    expect(html).toContain('id="stats"');
    const useAt = html.indexOf(">Use on Worker<");
    const notesAt = html.indexOf(">Open local-desk notes<");
    const mcpAt = html.indexOf(">Connect MCP<");
    const citeAt = html.indexOf(">Cite / docs<");
    const packAt = html.indexOf(">Optional pack<");
    expect(useAt).toBeGreaterThan(-1);
    expect(useAt).toBeLessThan(notesAt);
    expect(notesAt).toBeLessThan(mcpAt);
    expect(mcpAt).toBeLessThan(citeAt);
    expect(citeAt).toBeLessThan(packAt);
    const citePanel = html.indexOf('id="cite"');
    const fileLink = html.indexOf(`Download ${RELEASE_FILENAME}`);
    expect(fileLink).toBeGreaterThan(citePanel);
    expect(html).toContain('href="/download"');
    expect(html).toContain("Glama Latest/releaseVersion is 1.0.0-local");
    expect(html).toContain("Catch-up pending");
    expect(html).not.toContain("The badge matches the Softwares cite tip");
    expect(html).not.toContain("pre-0.4.4");

    const stats = await (await hit(env, "/v1/stats")).json() as FleetStats;
    expect(stats.views).toBe(1);
    expect(stats.downloads).toBe(0);
    expect(stats.total).toBe(0);
    expect(stats.views_human).toBe(1);
    expect(stats.views_bot).toBe(0);
    expect(stats.views).toBe(stats.views_human + stats.views_bot);
    expect(stats.downloads).toBe(stats.downloads_human + stats.downloads_bot);
    expect(stats.note).toMatch(/200 responses only/);
    expect(stats.note).toMatch(/views_human\/views_bot/);
    expect(stats.classification.note).toMatch(/Author Aziel Eliab/);
    expect(stats.project).toBe("trades-runtime");
    expect(stats.classification.bot_score_threshold).toBe(30);
    expect(stats.classification.method).toBe("ua+healthcheck");

    await hit(env, "/");
    const again = await (await hit(env, "/stats")).json() as { views: number };
    expect(again.views).toBe(2);
  });

  it("does not count health, stats, cite, or health-check bots as views", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    expect((await hit(env, "/v1/health")).status).toBe(200);
    expect((await hit(env, "/v1/stats")).status).toBe(200);
    expect((await hit(env, "/count")).status).toBe(200);
    expect((await hit(env, "/cite.json")).status).toBe(200);
    expect((await hit(env, "/llms.txt")).status).toBe(200);
    expect((await hit(env, "/ai.txt")).status).toBe(200);
    expect((await hit(env, "/humans.txt")).status).toBe(200);
    expect((await hit(env, "/robots.txt")).status).toBe(200);
    expect((await hit(env, "/sitemap.xml")).status).toBe(200);
    expect((await hit(env, "/person.jsonld")).status).toBe(200);
    expect((await hit(env, "/graph.jsonld")).status).toBe(200);
    expect((await hit(env, "/.well-known/mcp.json")).status).toBe(200);
    expect((await hit(env, "/openapi.json")).status).toBe(200);
    expect((await hit(env, "/v1/skill")).status).toBe(200);
    expect((await hit(env, "/", { headers: { "User-Agent": "kube-probe/1.0" } })).status).toBe(200);
    expect((await hit(env, "/download", { method: "HEAD" })).status).toBe(200);
    const stats = await (await hit(env, "/v1/stats")).json() as FleetStats;
    expect(stats.views).toBe(0);
    expect(stats.downloads).toBe(0);
  });

  it("increments downloads only after a verified gzip 200", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    const download = await hit(env, "/download");
    expect(download.status).toBe(200);
    const bytes = await download.arrayBuffer();
    expect(isGzipTarball(bytes)).toBe(true);
    expect(download.headers.get("Content-Disposition")).toContain(RELEASE_FILENAME);
    const stats = await (await hit(env, "/v1/stats")).json() as FleetStats;
    expect(stats.downloads).toBe(1);
    expect(stats.downloads_human).toBe(1);
    expect(stats.downloads_bot).toBe(0);
    expect(stats.total).toBe(1);
    expect(stats.views).toBe(0);
  });

  it("does not increment downloads when the tarball is missing or not gzip", async () => {
    const missing = makeEnv({ release: null });
    const missingRes = await hit(missing, "/download");
    expect(missingRes.status).toBe(503);
    expect(((await missingRes.json()) as { note: string }).note).toMatch(/not incremented/);
    expect(((await (await hit(missing, "/v1/stats")).json()) as { downloads: number }).downloads).toBe(0);

    const bogusBytes = Uint8Array.from([0x6e, 0x6f, 0x74, 0x2d, 0x67, 0x7a]);
    const bogus = makeEnv({ release: bogusBytes.buffer.slice(bogusBytes.byteOffset, bogusBytes.byteOffset + bogusBytes.byteLength) });
    const bogusRes = await hit(bogus, "/download");
    expect(bogusRes.status).toBe(503);
    expect(((await (await hit(bogus, "/v1/stats")).json()) as { downloads: number }).downloads).toBe(0);
    expect(isGzipTarball(gzipBytes())).toBe(true);
  });

  it("exposes cite, OpenAPI clients, and read-only MCP without counting", async () => {
    const env = makeEnv();
    const cite = await (await hit(env, "/cite.json")).json() as {
      identity: string;
      version: string;
      live_backends: boolean;
      pages: string;
      person_id: string;
      sameAs: string[];
      keywords: string[];
      how_to_cite: string;
      compatible_ai_clients: string[];
      honesty: string;
      not?: unknown;
    };
    expect(cite.identity).toBe(AUTHOR);
    expect(cite.version).toBe(VERSION);
    expect(cite.live_backends).toBe(false);
    expect(cite.pages).toBe("off");
    expect(cite.person_id).toBe("https://www.azieleliab.com/#aziel");
    expect(cite.sameAs).toContain("https://github.com/AzielEliab/trades-runtime");
    expect(cite.sameAs).toContain("https://x.com/AzielEliab");
    expect(cite.sameAs).toContain("https://www.azielcorpuslibrary.net/software");
    expect(cite.sameAs).not.toContain("https://glama.ai");
    expect((cite as { glama_public_version?: string }).glama_public_version).toBe("1.0.0-local");
    expect((cite as { glama_public_latest?: string }).glama_public_latest).toBe("1.0.0-local");
    expect((cite as { deployed_worker_version?: string }).deployed_worker_version).toBe("1.0.0");
    expect((cite as { observed_live_worker_version?: string }).observed_live_worker_version).toBe("1.0.0");
    expect((cite as { observed_live_worker_checked?: string }).observed_live_worker_checked).toBe("2026-11-13");
    expect((cite as { product_label?: string }).product_label).toBe("Local Softwares 1.0");
    expect((cite as { pilot_started?: boolean }).pilot_started).toBe(false);
    expect((cite as { field_softwares_1_0?: string }).field_softwares_1_0).toBe("ready");
    expect((cite as { office_softwares_1_0?: string }).office_softwares_1_0).toBe("ready");
    expect((cite as { implementation?: string }).implementation).toBe("shop-self-serve");
    expect((cite as { central_operator_pilot?: boolean }).central_operator_pilot).toBe(false);
    expect((cite as { tenant_data?: unknown }).tenant_data).toBeUndefined();
    expect((cite as { glama_listing_stale?: boolean }).glama_listing_stale).toBe(true);
    expect((cite as { glama_note?: string }).glama_note).toContain(
      "Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at 1.0.0"
    );
    expect((cite as { glama_note?: string }).glama_note).toContain(
      "Glama's public mirror remains at 1.0.0-local"
    );
    expect((cite as { glama_note?: string }).glama_note).toContain("paid Make Release is not used");
    expect((cite as { glama_note?: string }).glama_note).not.toContain("Official MCP Registry still measures");
    expect(cite.version).toBe((cite as { deployed_worker_version?: string }).deployed_worker_version);
    expect(cite.version).not.toBe((cite as { glama_public_version?: string }).glama_public_version);
    expect(cite.keywords.join(" ")).toMatch(/trades-runtime/);
    expect(cite.keywords.join(" ")).toMatch(/HVAC/);
    expect(cite.how_to_cite).toMatch(/Eliab, Aziel/);
    expect(cite.compatible_ai_clients).toEqual([...COMPATIBLE_AI_CLIENTS]);
    expect(cite.honesty).toMatch(/Local-first BYO runtime/);
    expect(cite.not).toBeUndefined();
    const suite = await (await hit(env, "/suite-card.json")).json() as {
      kind: string;
      separate_package: boolean;
      fraggate_engine: boolean;
      fraggate_call: boolean;
      pilot_started: boolean;
      live_backends: boolean;
      product_label: string;
      version: string;
      door: string;
      ui_cmd: string;
    };
    expect(suite.kind).toBe("azinterface-suite-card");
    expect(suite.separate_package).toBe(true);
    expect(suite.fraggate_engine).toBe(false);
    expect(suite.fraggate_call).toBe(false);
    expect(suite.pilot_started).toBe(false);
    expect(suite.live_backends).toBe(false);
    expect((suite as { field_softwares_1_0?: string }).field_softwares_1_0).toBe("ready");
    expect((suite as { office_softwares_1_0?: string }).office_softwares_1_0).toBe("ready");
    expect(suite.product_label).toBe("Local Softwares 1.0");
    expect(suite.version).toBe(VERSION);
    expect(suite.door).toBe("none");
    expect(suite.ui_cmd).toBe("npx tsx src/cli.ts desk");
    expect(JSON.stringify(cite)).not.toMatch(/Not aziel-runtime/);
    expect(JSON.stringify(cite)).not.toMatch(/Not a FragGate/);
    expect(JSON.stringify(cite)).not.toMatch(/Zenodo/);

    const openapi = await (await hit(env, "/openapi.json")).json() as {
      info: { "x-compatible-ai-clients": string[] };
    };
    expect(openapi.info["x-compatible-ai-clients"].length).toBeGreaterThan(10);

    const listed = await hit(env, "/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
    });
    const payload = (await listed.json()) as { result: { tools: Array<{ name: string }> } };
    expect(payload.result.tools.map((tool) => tool.name)).toContain("trades_runtime_stats");

    const stats = await (await hit(env, "/v1/stats")).json() as FleetStats;
    expect(stats.views).toBe(0);
    expect(stats.downloads).toBe(0);
  });

  it("does not bump views for health-check UA, bots increment views_bot, humans increment views_human", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    expect((await hit(env, "/", { headers: { "User-Agent": "GoogleHC/1.0" } })).status).toBe(200);
    expect((await hit(env, "/", { headers: { "User-Agent": "GPTBot/1.0" } })).status).toBe(200);
    expect((await hit(env, "/", { headers: { "User-Agent": "Mozilla/5.0" } })).status).toBe(200);
    const stats = (await (await hit(env, "/v1/stats")).json()) as FleetStats;
    expect(stats.views).toBe(2);
    expect(stats.views_human).toBe(1);
    expect(stats.views_bot).toBe(1);
    expect(stats.views).toBe(stats.views_human + stats.views_bot);
  });

  it("treats cf.botManagement verifiedBot and low score as bot views", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    const verified = requestWithCf(`${origin}/`, { headers: { "User-Agent": "Mozilla/5.0" } }, { verifiedBot: true, score: 99 });
    expect((await handleRequest(verified, env)).status).toBe(200);
    const low = requestWithCf(`${origin}/`, { headers: { "User-Agent": "Mozilla/5.0" } }, { verifiedBot: false, score: 1 });
    expect((await handleRequest(low, env)).status).toBe(200);
    const human = requestWithCf(`${origin}/`, { headers: { "User-Agent": "Mozilla/5.0" } }, { verifiedBot: false, score: 95 });
    expect((await handleRequest(human, env)).status).toBe(200);
    const stats = (await handleRequest(requestWithCf(`${origin}/v1/stats`, undefined, { verifiedBot: false, score: 95 }), env)).json();
    const body = (await stats) as FleetStats;
    expect(body.views).toBe(3);
    expect(body.views_bot).toBe(2);
    expect(body.views_human).toBe(1);
    expect(body.views).toBe(body.views_human + body.views_bot);
    expect(body.classification.method).toBe("cf.botManagement+ua");
    expect(body.classification.bot_score_threshold).toBe(30);
  });

  it("serves /count with the same counter fields as /v1/stats", async () => {
    const kv = new MemoryKV();
    const env = makeEnv({ kv });
    await hit(env, "/", { headers: { "User-Agent": "Mozilla/5.0" } });
    await hit(env, "/", { headers: { "User-Agent": "bingbot" } });
    const v1 = (await (await hit(env, "/v1/stats")).json()) as FleetStats;
    const count = (await (await hit(env, "/count")).json()) as FleetStats;
    const alias = (await (await hit(env, "/stats")).json()) as FleetStats;
    expect(counterFields(count)).toEqual(counterFields(v1));
    expect(counterFields(alias)).toEqual(counterFields(v1));
    expect(v1.views).toBe(v1.views_human + v1.views_bot);
    expect(v1.downloads).toBe(v1.downloads_human + v1.downloads_bot);
  });

  it("serves Growth-ON crawl routes with 200 and key strings", async () => {
    const env = makeEnv();
    const robots = await (await hit(env, "/robots.txt")).text();
    expect(robots).toMatch(/User-agent: \*/);
    expect(robots).toMatch(/Allow: \//);
    expect(robots).toMatch(/Content-Signal: search=yes, ai-input=yes, ai-train=yes/);
    expect(robots).toMatch(/HVAC, plumbing, electrical, sewer/);
    expect(robots).toMatch(/User-agent: GPTBot/);
    expect(robots).toMatch(/User-agent: Google-Extended/);
    expect(robots).toMatch(/User-agent: Googlebot/);
    expect(robots).toMatch(/User-agent: ClaudeBot/);
    expect(robots).toMatch(/User-agent: PerplexityBot/);
    expect(robots).toMatch(/User-agent: OAI-SearchBot/);
    expect(robots).toMatch(/User-agent: Meta-ExternalAgent/);
    expect(robots).toMatch(/User-agent: Applebot-Extended/);
    expect(robots).toMatch(/User-agent: DuckAssistBot/);
    expect(robots).toMatch(/User-agent: NeevaBot/);
    expect(robots).toMatch(/Sitemap: https:\/\/trades-runtime\.vibelock\.workers\.dev\/sitemap\.xml/);
    expect(robots).not.toMatch(/Disallow:/);

    const sitemap = await (await hit(env, "/sitemap.xml")).text();
    for (const path of [
      "/",
      "/download",
      "/local-desk",
      "/cite.json",
      "/suite-card.json",
      "/llms.txt",
      "/ai.txt",
      "/.well-known/ai.txt",
      "/doors",
      "/humans.txt",
      "/openapi.json",
      "/robots.txt",
      "/v1/health",
      "/v1/stats",
      "/count",
      "/v1/skill",
      "/mcp",
      "/.well-known/mcp.json",
      "/person.jsonld",
      "/graph.jsonld"
    ]) {
      expect(sitemap).toContain(`https://trades-runtime.vibelock.workers.dev${path === "/" ? "/" : path}`);
    }
    expect((await hit(env, "/sitemap-index.xml")).status).toBe(404);

    const ai = await (await hit(env, "/ai.txt")).text();
    expect(ai).toMatch(/HVAC/);
    expect(ai).toMatch(/live_backends: false/);
    expect(ai).toMatch(/https:\/\/www\.azieleliab\.com\/#aziel/);
    expect(ai).toMatch(/local-first TypeScript runtime/);
    expect(ai).toMatch(/POST /);
    expect(ai).toContain("/mcp");
    expect(ai).not.toMatch(/What this is not/i);
    expect(ai).not.toMatch(/Not aziel-runtime/);
    expect(ai).not.toMatch(/Not a FragGate/);
    expect(ai).not.toMatch(/Zenodo/);
    expect(ai).not.toMatch(/blocked from/i);
    expect(ai).not.toMatch(/node-meshed orchestration suite of MCP-connected software/);

    const humans = await (await hit(env, "/humans.txt")).text();
    expect(humans).toContain("Aziel Eliab");
    expect(humans).toContain("/download");
    expect(humans).toContain(AUTHOR);

    const person = await (await hit(env, "/person.jsonld")).json() as {
      "@id": string;
      disambiguatingDescription: string;
    };
    expect(person["@id"]).toBe("https://www.azieleliab.com/#aziel");
    expect(person.disambiguatingDescription).toMatch(/1 Chronicles 15:20/);

    const graph = await (await hit(env, "/graph.jsonld")).json() as {
      "@graph": Array<{ "@type": string }>;
    };
    const types = graph["@graph"].map((node) => node["@type"]);
    expect(types).toContain("Person");
    expect(types).toContain("SoftwareApplication");
    expect(types).toContain("WebSite");

    const mcp = await (await hit(env, "/.well-known/mcp.json")).json() as {
      mcpServers: { "trades-runtime": { url: string; type: string } };
      openapi: string;
      person_id: string;
    };
    expect(mcp.mcpServers["trades-runtime"].url).toBe("https://trades-runtime.vibelock.workers.dev/mcp");
    expect(mcp.openapi).toBe("https://trades-runtime.vibelock.workers.dev/openapi.json");
    expect(mcp.person_id).toBe("https://www.azieleliab.com/#aziel");

    const home = await (await hit(env, "/")).text();
    expect(home).toContain("og:title");
    expect(home).toContain("Trades-Runtime by Aziel Eliab");
    expect(home).toContain("application/ld+json");
    expect(home).toContain("Use Trades-Runtime on this VibeLock Worker.");
    expect(home).toContain("without downloading first");
    expect(home).not.toMatch(/Not a FragGate/);
    expect(home).toMatch(/1 Chronicles 15:20/);
    const visible = home.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
    expect(visible).not.toMatch(/1 Chronicles/);
    expect(visible).not.toMatch(/15:20/);

    const llms = await (await hit(env, "/llms.txt")).text();
    expect(llms).toContain("Worker source pin is 1.0.0");
    expect(llms).toContain("Already-running Worker checked 2026-11-13 is 1.0.0");
    expect(llms).toContain("without downloading first");
    expect(llms).toContain("Catch-up pending");
    expect(llms).toContain("Latest/releaseVersion 1.0.0-local");
    expect(llms).toContain("Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at 1.0.0");
    expect(llms).toContain("paid Make Release is not used");
    expect(llms).not.toContain("Official MCP Registry still measures");
    expect(ai).toContain("Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at 1.0.0");
    expect(ai).not.toContain("Official MCP Registry still measures");
    expect(llms).not.toContain("The badge matches the Softwares cite tip");
    expect(llms).not.toContain("pre-0.4.4");
    expect(llms).not.toMatch(/does not claim the public Worker is already/);
    expect(ai).toContain("Worker source pin is 1.0.0");
    expect(ai).toContain("Already-running Worker checked 2026-11-13 is 1.0.0");
    expect(ai).toContain("without downloading first");
    expect(ai).not.toMatch(/does not claim the public Worker is already/);
    expect(llms).toContain("/ai.txt");
    expect(llms).toContain("sitemap.xml");
    expect(llms).toContain("robots.txt");
    expect(llms).toContain("azielcorpuslibrary.net/software");
    expect(llms).toContain("POST ");
    expect(llms).toContain("/mcp");
    expect(llms).toContain("live_backends false");
    expect(llms).toContain("local BYO runtime");
    expect(llms).not.toMatch(/^## Not$/m);
    expect(llms).not.toMatch(/Not aziel-runtime/);
    expect(llms).not.toMatch(/Not a FragGate/);
    expect(llms).not.toMatch(/Zenodo/);
    expect(llms).not.toMatch(/blocked from/i);

    const stats = await (await hit(env, "/v1/stats")).json() as { views: number; downloads: number };
    expect(stats.views).toBe(1);
    expect(stats.downloads).toBe(0);
  });

  it("serves ecosystem doors, IndexNow, and Content-Signal without flipping the public demo", async () => {
    const env = makeEnv();
    const block = ecosystemCrossReference();
    const doors = [
      "https://www.azieleliab.com/",
      "https://www.azielcorpuslibrary.net/",
      "https://godlock.uk/",
      "https://hedidntjump.com/",
      "https://furnaceisntfree.com/",
      "https://timetounsealthebook.net/",
      "https://whitestone.vibelock.workers.dev/",
      "https://aziel-runtime.vibelock.workers.dev/",
      "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime",
      "https://trades-runtime.vibelock.workers.dev/",
      "https://glama.ai/mcp/servers/AzielEliab/trades-runtime",
      "https://miragegrid.vibelock.workers.dev/"
    ];

    const home = await hit(env, "/");
    const desk = await hit(env, "/local-desk");
    const door = await hit(env, "/doors");
    const head = await hit(env, "/doors", { method: "HEAD" });
    const llmsRes = await hit(env, "/llms.txt");
    const aiRes = await hit(env, "/ai.txt");
    const wellAiRes = await hit(env, "/.well-known/ai.txt");
    const robotsRes = await hit(env, "/robots.txt");
    const citeRes = await hit(env, "/cite.json");
    const sitemapRes = await hit(env, "/sitemap.xml");
    const keyRes = await hit(env, `/${INDEXNOW_KEY}.txt`);
    const wellKeyRes = await hit(env, "/.well-known/indexnow-key.txt");

    expect(INDEXNOW_KEY).toMatch(/^[0-9a-f]{32}$/);
    expect(keyRes.status).toBe(200);
    expect(keyRes.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(keyRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(await keyRes.text()).toBe(INDEXNOW_KEY);
    expect(wellKeyRes.status).toBe(200);
    expect(wellKeyRes.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(wellKeyRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(await wellKeyRes.text()).toBe(INDEXNOW_KEY);
    expect((await hit(env, "/0123456789abcdef0123456789abcdef.txt")).status).toBe(404);

    expect(home.headers.get("content-type")).toMatch(/^text\/html/);
    expect(home.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(desk.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(door.status).toBe(200);
    expect(door.headers.get("content-type")).toMatch(/^text\/html/);
    expect(door.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(await head.text()).toBe("");
    expect((await hit(env, "/doors", { method: "POST" })).status).toBe(405);

    expect(llmsRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(aiRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(wellAiRes.headers.get("content-type")).toMatch(/^text\/plain/);
    expect(wellAiRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(robotsRes.headers.get("content-signal")).toBe(CONTENT_SIGNAL);
    expect(citeRes.headers.get("content-signal")).toBeNull();
    expect(sitemapRes.headers.get("content-type")).toMatch(/^application\/xml/);
    expect(sitemapRes.headers.get("content-signal")).toBeNull();

    const homeHtml = await home.text();
    const deskHtml = await desk.text();
    const doorHtml = await door.text();
    const llms = await llmsRes.text();
    const ai = await aiRes.text();
    const wellAi = await wellAiRes.text();
    const robots = await robotsRes.text();
    expect(wellAi).toBe(ai);
    expect(llms).toContain(block);
    expect(ai).toContain(block);
    expect(robots).toContain(`Content-Signal: ${CONTENT_SIGNAL}`);
    expect(robots).toMatch(/Allow: \//);
    expect(robots).not.toMatch(/Disallow:/);

    for (const url of doors) {
      expect(homeHtml).toContain(`href="${url}"`);
      expect(deskHtml).toContain(`href="${url}"`);
      expect(doorHtml).toContain(`href="${url}"`);
      expect(block).toContain(url);
    }
    expect(doorHtml).toContain("Ecosystem / Doors");
    expect(doorHtml).toContain("Mesh-only");
    expect(doorHtml).toContain("public_icann: false");
    expect(doorHtml).toContain("Not an ICANN registrar");
    expect(doorHtml).toContain("pilot_started is false");
    expect(doorHtml).toContain("field_claim is false");
    expect(doorHtml).toContain("live_backends is false");
    expect(doorHtml).toContain("Pages stay off");
    const visible = doorHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
    expect(visible).not.toMatch(/1 Chronicles/);
    expect(visible).not.toMatch(/15:20/);

    for (const body of [homeHtml, deskHtml, doorHtml, llms, ai]) {
      expect(body).not.toContain("thefurnaceisntfree.com");
      expect(body).not.toContain("download-tracker.vibelock.workers.dev");
      expect(body).not.toContain("ark-private");
      expect(body).not.toMatch(/github\.com\/AzielEliab\/lumen\b/);
    }

    const cite = await citeRes.json() as { person_id: string; pilot_started: boolean; field_claim: boolean; live_backends: boolean; pages: string };
    expect(cite.person_id).toBe("https://www.azieleliab.com/#aziel");
    expect(cite.pilot_started).toBe(false);
    expect(cite.field_claim).toBe(false);
    expect(cite.live_backends).toBe(false);
    expect(cite.pages).toBe("off");

    const stats = await (await hit(env, "/v1/stats")).json() as { views: number };
    expect(stats.views).toBe(1);
  });

  it("refuses unknown routes and does not claim ST write-back", async () => {
    const env = makeEnv();
    expect((await hit(env, "/v1/servicetitan/write")).status).toBe(404);
    const health = await (await hit(env, "/v1/health")).json() as {
      person_id: string;
      pilot_started: boolean;
      field_claim: boolean;
      live_backends: boolean;
      pages: string;
      tenant_data: boolean;
      servicetitan_write: boolean;
      probooks_write: boolean;
      hosted_company_os: boolean;
    };
    expect(health.person_id).toBe("https://www.azieleliab.com/#aziel");
    expect(health.pilot_started).toBe(false);
    expect(health.field_claim).toBe(false);
    expect(health.live_backends).toBe(false);
    expect(health.pages).toBe("off");
    expect(health.tenant_data).toBe(false);
    expect(health.servicetitan_write).toBe(false);
    expect(health.probooks_write).toBe(false);
    expect(health.hosted_company_os).toBe(false);
  });
});
