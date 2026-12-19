export const PRODUCT = "trades-runtime";
export const PRODUCT_TITLE = "Trades-Runtime";
export const VERSION = "1.0.0";
export const PRODUCT_LABEL = "Local Softwares 1.0";
/** Public Glama Latest. Still 1.0.0-local because paid Make Release is not used. Not a Field or Office claim. */
export const GLAMA_PUBLIC_VERSION = "1.0.0-local";
export const GLAMA_PUBLIC_LATEST = "1.0.0-local";
/** Glama public badge still measures 1.0.0-local. The Official MCP Registry is live at 1.0.0. */
export const GLAMA_LISTING_STALE = true;
/** Giveaway Worker source pin. Moves with this repo. Not the Glama listing and not a deploy claim. */
export const DEPLOYED_WORKER_VERSION = "1.0.0";
/** Already-running Worker /v1/health. Checked 2026-12-18. This source does not deploy. */
export const OBSERVED_LIVE_WORKER_VERSION = "1.0.0";
export const OBSERVED_LIVE_WORKER_CHECKED = "2026-12-18";
export const GLAMA_LISTING_NOTE =
  "Checked 2026-12-17: the Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at 1.0.0. Glama's public mirror remains at 1.0.0-local because paid Make Release is not used. Checked 2026-10-02 on https://glama.ai/mcp/servers/@AzielEliab/trades-runtime: Glama Latest/releaseVersion is 1.0.0-local (latestRelease.version). Catch-up pending. The public badge does not match this cite tip yet. Local Softwares 1.0. That gap is not a Field 1.0 claim and not Office Softwares 1.0. The version field above is this repo and the Worker source pin 1.0.0. glama.json version is the in-repo claim file at 1.0.0 and does not yet match the public badge. The giveaway Worker source pin in this repo is 1.0.0 and matches the package and the manifest. Checked 2026-11-13: the already-running Worker /v1/health is 1.0.0. This cite does not deploy. This cut does not Make Release. pilot_started false. live_backends false.";
export const AUTHOR = "Aziel Eliab";
export const IDENTITY = "Aziel Eliab";
export const LICENSE = "Apache-2.0";
export const WORKER_NAME = "trades-runtime";
export const PUBLIC_ORIGIN = "https://trades-runtime.vibelock.workers.dev";
export const REPOSITORY = "https://github.com/AzielEliab/trades-runtime";
export const RELEASE_FILENAME = `trades-runtime-${VERSION}.tgz`;

export const PERSON_ID = "https://www.azieleliab.com/#aziel";
export const PERSON_URL = "https://www.azieleliab.com/";
export const SOFTWARES_TAB = "https://www.azielcorpuslibrary.net/software";
export const SISTER_CORPUS = "https://www.azielcorpuslibrary.net/";
export const SISTER_GODLOCK = "https://godlock.uk/";
/** IndexNow key. Served at /<key>.txt and /.well-known/indexnow-key.txt. */
export const INDEXNOW_KEY = "8d576bf227418cff6c81f59ed9df598b";
/** HTTP Content-Signal on HTML and text responses. Same value as robots.txt. */
export const CONTENT_SIGNAL = "search=yes, ai-input=yes, ai-train=yes";

export interface EcosystemDoor {
  name: string;
  role: string;
  url: string;
  glama?: string;
}

/** Live public ecosystem. Canonical URLs only. No download-tracker hosts. */
export const ECOSYSTEM_DOORS: readonly EcosystemDoor[] = [
  { name: "Aziel Eliab", role: "Identity Hub", url: "https://www.azieleliab.com/" },
  { name: "Aziel Corpus Library", role: "Public corpus", url: "https://www.azielcorpuslibrary.net/" },
  { name: "GodLock", role: "Public site", url: "https://godlock.uk/" },
  { name: "He Didn't Jump", role: "Marion Zioncheck Archive", url: "https://hedidntjump.com/" },
  { name: "Furnace Isn't Free", role: "Public site", url: "https://furnaceisntfree.com/" },
  { name: "Time to Unseal the Book", role: "Public site", url: "https://timetounsealthebook.net/" },
  { name: "Whitestone", role: "Live pro se web app", url: "https://whitestone.vibelock.workers.dev/" },
  {
    name: "Aziel Runtime",
    role: "MCP/Softwares",
    url: "https://aziel-runtime.vibelock.workers.dev/",
    glama: "https://glama.ai/mcp/servers/AzielEliab/aziel-runtime"
  },
  {
    name: "Trades Runtime",
    role: "Public MCP runtime",
    url: PUBLIC_ORIGIN + "/",
    glama: "https://glama.ai/mcp/servers/AzielEliab/trades-runtime"
  },
  {
    name: "MirageGrid",
    role: "Cap-7 mesh DNS factory Worker. Mesh-only. public_icann: false. Not an ICANN registrar",
    url: "https://miragegrid.vibelock.workers.dev/"
  }
];

function punctuate(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

export function ecosystemCrossReference(): string {
  const lines = ECOSYSTEM_DOORS.map((door) => {
    const glama = door.glama ? ` Glama: ${door.glama}.` : "";
    return `- ${door.name}: ${door.url} — ${punctuate(door.role)}${glama}`;
  });
  return [
    "## Ecosystem / Doors",
    "",
    "Part of the Aziel Eliab ecosystem. Live public sites and runtimes. Canonical URLs only.",
    `Doors page: ${PUBLIC_ORIGIN}/doors`,
    "The same list is on /ai.txt and /.well-known/ai.txt.",
    "This public Worker stays the 1.0.0 demo: pilot_started false, field_claim false, live_backends false, Pages off.",
    "MirageGrid is a Cap-7 mesh DNS factory Worker. It is mesh-only. public_icann: false. It is not an ICANN registrar.",
    "",
    ...lines
  ].join("\n");
}

export const GITHUB_AUTHOR = "https://github.com/AzielEliab";
export const X_URL = "https://x.com/AzielEliab";
export const X_HANDLE = "@AzielEliab";

export const PAGE_TITLE = `${PRODUCT_TITLE} · public giveaway · ${VERSION}`;
export const PAGE_DESCRIPTION =
  "Trades-Runtime — Local Softwares 1.0 (installable). Use the giveaway Worker UI on this VibeLock host without downloading first. Shadow-first local BYO runtime for HVAC, plumbing, electrical, sewer, and cross-trades. Author Aziel Eliab. live_backends false. pilot_started false.";
export const OG_TITLE = "Trades-Runtime by Aziel Eliab";
export const OG_DESCRIPTION =
  "Use the giveaway UI on this VibeLock Worker. Local-first BYO field-trades runtime. The operator desk still installs on your machine.";

export const COMPATIBLE_AI_CLIENTS = [
  "ChatGPT (GPT Actions / OpenAI)",
  "Grok (xAI)",
  "Venice",
  "Claude (Anthropic Desktop / custom tools)",
  "Cursor (MCP)",
  "Glama (Install Server / MCP)",
  "Perplexity",
  "Microsoft Copilot / Bing",
  "Google Gemini / Vertex AI",
  "Mistral",
  "Meta AI",
  "Apple Intelligence / Applebot surfaces",
  "Amazon Q / Amazonbot tooling",
  "DuckAssist / DuckDuckGo AI",
  "You.com",
  "Cohere",
  "plus other MCP/OpenAPI-capable assistants"
] as const;

export const KEYWORDS = [
  "Trades-Runtime",
  "trades-runtime",
  "Aziel Eliab",
  "HVAC",
  "plumbing",
  "electrical",
  "sewer",
  "cross-trades",
  "BYO",
  "ServiceTitan",
  "ProBooks",
  "shadow-first",
  "local-first"
] as const;

/** cite.json sameAs — product + sister hubs. No fake Glama listing. */
export const CITE_SAME_AS = [
  REPOSITORY,
  `${PUBLIC_ORIGIN}/`,
  SOFTWARES_TAB,
  PERSON_URL,
  PERSON_ID,
  SISTER_CORPUS,
  GITHUB_AUTHOR,
  X_URL
] as const;

/** Person / graph JSON-LD sameAs. Includes godlock.uk as a sister hub. */
export const PERSON_SAME_AS = [
  PERSON_URL,
  GITHUB_AUTHOR,
  REPOSITORY,
  `${PUBLIC_ORIGIN}/`,
  SOFTWARES_TAB,
  SISTER_CORPUS,
  SISTER_GODLOCK,
  X_URL
] as const;

export const SAME_AS = CITE_SAME_AS;

/** Explicit Allow set copied from live aziel-runtime robots.txt (2026-09-19). No invented UAs. */
export const CRAWL_USER_AGENTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "Google-Extended",
  "Googlebot",
  "GoogleOther",
  "Google-CloudVertexBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "bingbot",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "Meta-WebIndexer",
  "FacebookBot",
  "facebookexternalhit",
  "Meta-ExternalAds",
  "Applebot",
  "Applebot-Extended",
  "Amazonbot",
  "DuckDuckBot",
  "DuckAssistBot",
  "MistralAI-User",
  "YouBot",
  "CCBot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "AI2Bot",
  "AI2Bot-Dolma",
  "Timpibot",
  "Petalbot",
  "Bytespider",
  "Omgili",
  "Omgilibot",
  "FirecrawlAgent",
  "ImagesiftBot",
  "Cloudflare-AI-Search",
  "TikTokSpider",
  "Baiduspider",
  "Baiduspider-render",
  "Baiduspider-ai",
  "YandexBot",
  "PanguBot",
  "Kangaroo Bot",
  "Cotoyogi",
  "aiHitBot",
  "webzio-extended",
  "ICC-Crawler",
  "DataForSeoBot",
  "AwarioBot",
  "AwarioSmartBot",
  "AwarioRssBot",
  "Sentibot",
  "peer39_crawler",
  "Seekr",
  "Meltwater",
  "TurnitinBot",
  "Factset_spyderbot",
  "NeevaBot"
] as const;

export const SITEMAP_ENTRIES = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/download", changefreq: "daily", priority: "0.95" },
  { path: "/local-desk", changefreq: "weekly", priority: "0.8" },
  { path: "/doors", changefreq: "weekly", priority: "0.8" },
  { path: "/cite.json", changefreq: "daily", priority: "0.9" },
  { path: "/suite-card.json", changefreq: "daily", priority: "0.85" },
  { path: "/llms.txt", changefreq: "daily", priority: "0.9" },
  { path: "/ai.txt", changefreq: "daily", priority: "0.9" },
  { path: "/.well-known/ai.txt", changefreq: "daily", priority: "0.85" },
  { path: "/humans.txt", changefreq: "weekly", priority: "0.7" },
  { path: "/openapi.json", changefreq: "daily", priority: "0.9" },
  { path: "/robots.txt", changefreq: "weekly", priority: "0.6" },
  { path: "/sitemap.xml", changefreq: "weekly", priority: "0.5" },
  { path: "/v1/health", changefreq: "daily", priority: "0.5" },
  { path: "/v1/stats", changefreq: "hourly", priority: "0.7" },
  { path: "/count", changefreq: "hourly", priority: "0.7" },
  { path: "/v1/skill", changefreq: "daily", priority: "0.85" },
  { path: "/mcp", changefreq: "daily", priority: "0.9" },
  { path: "/connect", changefreq: "weekly", priority: "0.9" },
  { path: "/mcp.json", changefreq: "weekly", priority: "0.8" },
  { path: "/install/cursor.json", changefreq: "weekly", priority: "0.7" },
  { path: "/install/vscode.json", changefreq: "weekly", priority: "0.7" },
  { path: "/install/claude-desktop.json", changefreq: "weekly", priority: "0.7" },
  { path: "/.well-known/mcp.json", changefreq: "daily", priority: "0.85" },
  { path: "/.well-known/agent-phonebook.json", changefreq: "weekly", priority: "0.7" },
  { path: "/.well-known/mcp/server-card.json", changefreq: "weekly", priority: "0.8" },
  { path: "/.well-known/oauth-protected-resource", changefreq: "weekly", priority: "0.6" },
  { path: "/person.jsonld", changefreq: "weekly", priority: "0.8" },
  { path: "/graph.jsonld", changefreq: "weekly", priority: "0.8" }
] as const;

export const SITEMAP_PATHS = SITEMAP_ENTRIES.map((entry) => entry.path);

export const FIELD_SOFTWARES_1_0 = "ready" as const;
export const OFFICE_SOFTWARES_1_0 = "ready" as const;
export const SHOP_IMPLEMENTATION = "shop-self-serve" as const;

export const HONESTY = {
  product:
    "Local-first BYO runtime. People bring their own ServiceTitan and ProBooks. Field Softwares 1.0 and Office Softwares 1.0 are ready for a shop to implement on its own machine. Humans use this giveaway Worker UI on the VibeLock host (browser / PWA) without downloading first. Agents use OpenAPI and MCP. The optional counted pack is GET /download. Trades-app drop-in and the operator desk run on the operator machine. No tenant data on this Worker. No ST/ProBooks write-back. live_backends false unless a shop configures local backends on its own machine, which this Worker does not hold. Writes on a shop machine require operator approval and are off by default.",
  counters:
    "Honest Workers KV counts. views increments exactly once per successful GET / HTML homepage 200. Health-check user-agents and non-GET / requests are not counted. downloads increments exactly once per successful GET /download 200 after the release tarball is verified as gzip. Assets, /v1/health, /v1/stats, /openapi.json, /mcp, /cite.json, /llms.txt, /robots.txt, and /v1/skill do not increment. No sampling. No inflation. No estimated unique visitors. Start at 0. Each increment writes one unique COUNTS key (views:<uuid> or downloads:<uuid>) and also does value = (parseInt(await kv.get(name))||0)+1 with put on the name key. GET /v1/stats lists the unique keys (source of truth) and never seeds or rounds up. KV list is eventually consistent — a just-written key may take up to ~60s to appear in another colo. Failed downloads never increment."
} as const;

export const HEALTH_UA_RE =
  /healthcheck|health-check|kube-probe|googlehc|cloudflare-health|uptimerobot|pingdom|statuscake|betteruptime|better-uptime|aws-health|elb-health|watchdog|synthetic-monitor/i;
