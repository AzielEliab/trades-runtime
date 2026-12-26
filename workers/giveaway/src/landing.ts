import {
  AI_STUDIO_URL,
  claudeConnectorLink,
  claudeDesktopInstallDocument,
  CONNECT_URL,
  cursorInstallDocument,
  cursorInstallLink,
  GEMINI_CLI_URL,
  GROK_CONNECTORS_URL,
  lmStudioInstallDocument,
  MCP_URL,
  OPENAPI_URL,
  vscodeInstallDocument,
  vscodeInstallLink
} from "./connect.js";
import { homepageJsonLd } from "./crawl.js";
import {
  AUTHOR,
  COMPATIBLE_AI_CLIENTS,
  GLAMA_LISTING_NOTE,
  HONESTY,
  LICENSE,
  OG_DESCRIPTION,
  OG_TITLE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  PRODUCT_LABEL,
  PRODUCT_TITLE,
  PUBLIC_ORIGIN,
  RELEASE_FILENAME,
  REPOSITORY,
  VERSION,
  ECOSYSTEM_DOORS
} from "./identity.js";
import { OPS_CSS, renderOpsApp } from "./ops-ui.js";
import { PWA_HEAD } from "./pwa.js";

const GIVEAWAY_CSS = `
    :root {
      --bg: #121410;
      --bg-raised: #1a1d17;
      --bg-inset: #0d0f0c;
      --ink: #ece7dc;
      --muted: #a39b8c;
      --line: #2c3128;
      --accent: #c47a3a;
      --accent-ink: #1a1208;
      --good: #8fb56a;
      --display: Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif;
      --sans: "Segoe UI", Helvetica, Arial, sans-serif;
      --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
    }
    * { box-sizing: border-box; }
    html { overflow-x: clip; max-width: 100%; }
    body {
      margin: 0;
      max-width: 100%;
      overflow-x: clip;
      min-height: 100vh;
      font-family: var(--sans);
      background: radial-gradient(1200px 500px at 10% -10%, rgba(196, 122, 58, 0.12), transparent 50%), var(--bg);
      color: var(--ink);
      line-height: 1.55;
    }
    a { color: var(--accent); }
    .skip {
      position: absolute;
      left: -999px;
      top: auto;
      width: 1px;
      height: 1px;
      overflow: hidden;
    }
    .skip:focus {
      position: static;
      width: auto;
      height: auto;
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      margin: max(0.4rem, env(safe-area-inset-top)) 0.6rem 0;
      padding: 0.4rem 0.8rem;
      background: var(--accent);
      color: var(--accent-ink);
    }
    .wrap {
      max-width: 880px;
      margin: 0 auto;
      min-width: 0;
      padding:
        max(1.4rem, env(safe-area-inset-top))
        max(1.15rem, env(safe-area-inset-right))
        max(2.6rem, calc(1.6rem + env(safe-area-inset-bottom)))
        max(1.15rem, env(safe-area-inset-left));
    }
    .brand-mark { display: flex; align-items: center; gap: 0.75rem; margin: 0 0 0.6rem; }
    .brand-mark img { width: 72px; height: 72px; object-fit: contain; border-radius: 12px; border: 1px solid var(--line); background: var(--bg-inset); }
    .brand-mark span { font-family: var(--display); font-size: 1.15rem; color: var(--ink); }
    .brand-mark small { display: block; font-family: var(--sans); font-size: 0.8rem; color: var(--muted); }
    .hashtags { display: flex; flex-wrap: wrap; gap: 0.4rem; padding: 0; margin: 0.6rem 0 0; list-style: none; }
    .hashtags li { font-family: var(--mono); font-size: 0.85rem; color: var(--accent); border: 1px solid var(--line); border-radius: 999px; padding: 0.2rem 0.65rem; }
    .footer-sigil { width: 40px; height: 40px; object-fit: contain; vertical-align: middle; margin-right: 0.5rem; border-radius: 8px; }
    .kicker { letter-spacing: 0.08em; text-transform: uppercase; font-size: 0.78rem; color: var(--muted); overflow-wrap: anywhere; }
    h1 { font-family: var(--display); font-weight: 500; font-size: clamp(1.8rem, 4vw, 2.6rem); line-height: 1.15; overflow-wrap: anywhere; }
    h2 { font-family: var(--display); font-weight: 500; margin-top: 0; }
    .lede { font-size: 1.08rem; color: var(--muted); overflow-wrap: anywhere; }
    .panel {
      background: var(--bg-raised);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 1.1rem 1.2rem;
      margin: 1rem 0;
      min-width: 0;
      max-width: 100%;
    }
    .notice { color: var(--muted); overflow-wrap: anywhere; }
    .counts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem; }
    .count { background: var(--bg-inset); border-radius: 12px; padding: 1rem; min-width: 0; }
    .count b { display: block; font-family: var(--mono); font-size: 1.8rem; color: var(--good); }
    .human-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0 0 1.2rem;
      min-width: 0;
      max-width: 100%;
    }
    .human-nav a, .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0.55rem 0.95rem;
      border-radius: 10px;
      text-decoration: none;
      font-weight: 700;
      touch-action: manipulation;
      max-width: 100%;
      overflow-wrap: anywhere;
      text-align: center;
    }
    .nav-primary, .btn {
      background: var(--accent);
      color: var(--accent-ink);
    }
    .human-nav a:not(.nav-primary):not(.nav-secondary) {
      background: var(--bg-inset);
      color: var(--ink);
      border: 1px solid var(--line);
      font-weight: 600;
    }
    .nav-secondary, .btn-quiet {
      background: transparent;
      color: var(--muted);
      border: 1px solid var(--line);
      font-weight: 600;
    }
    pre, code { max-width: 100%; }
    pre {
      background: var(--bg-inset);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 0.9rem 1rem;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      font-family: var(--mono);
      font-size: 0.86rem;
    }
    code { overflow-wrap: anywhere; }
    .badge { display: inline-block; border: 1px solid var(--line); border-radius: 999px; padding: 0.15rem 0.6rem; margin: 0.15rem; font-size: 0.8rem; color: var(--muted); }
    footer { color: var(--muted); margin-top: 2.5rem; font-size: 0.92rem; overflow-wrap: anywhere; }
    .eco { list-style: none; padding: 0; margin: 0.4rem 0 0; }
    .eco li { margin: 0.1rem 0; }
    .eco a { display: inline-flex; align-items: center; min-height: 44px; margin-right: 0.35rem; }
    .eco span { color: var(--muted); }
    footer nav p { margin: 0.8rem 0 0; }
    input, select, textarea { font-size: 1rem; min-height: 44px; max-width: 100%; }
    .copy-line { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.7rem 0; min-width: 0; }
    .copy-line code { flex: 1 1 16rem; background: var(--bg-inset); border: 1px solid var(--line); border-radius: 10px; padding: 0.55rem 0.75rem; min-height: 44px; display: flex; align-items: center; overflow-wrap: anywhere; }
    button.btn { border: 0; font: inherit; cursor: pointer; }
    @media (max-width: 40rem) {
      .counts { grid-template-columns: minmax(0, 1fr); }
      .wrap { padding-top: max(1.1rem, env(safe-area-inset-top)); }
    }
`;

/** Share preview tags: 1200x630 /og.png card. */
function shareMeta(pageUrl: string): string {
  const image = `${PUBLIC_ORIGIN}/og.png`;
  return `<meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(OG_TITLE)} share card with the everblooming rose-star sigil">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  <meta name="twitter:image:alt" content="${escapeHtml(OG_TITLE)} share card with the everblooming rose-star sigil">`;
}

function brandMark(): string {
  return `<div class="brand-mark">
    <img src="/sigil.png" width="72" height="72" alt="" aria-hidden="true" decoding="async">
    <span>${escapeHtml(PRODUCT_TITLE)}<small>by ${escapeHtml(AUTHOR)}</small></span>
  </div>`;
}

function humanNav(current: "home" | "desk" | "doors" | "connect"): string {
  const onDesk = current === "desk";
  const onDoors = current === "doors";
  const onConnect = current === "connect";
  const offHome = current !== "home";
  const skipHref = onDesk ? "#notes" : onDoors ? "#doors-list" : onConnect ? "#mcp-url" : "#workspace";
  const skipLabel = onDesk ? "local-desk notes" : onDoors ? "ecosystem doors" : onConnect ? "the MCP URL" : "the Worker UI";
  return `<a class="skip" href="${skipHref}">Skip to ${skipLabel}</a>
  <nav class="human-nav" aria-label="Human giveaway">
    <a class="nav-primary" href="${offHome ? "/#workspace" : "#workspace"}">Use on Worker</a>
    <a class="nav-primary" href="${onDesk ? "#notes" : "/local-desk"}"${onDesk ? ' aria-current="page"' : ""}>Open local-desk notes</a>
    <a href="${offHome ? "/#mcp" : "#mcp"}">Connect MCP</a>
    <a href="/connect"${onConnect ? ' aria-current="page"' : ""}>Connect clients</a>
    <a href="${offHome ? "/#cite" : "#cite"}">Cite / docs</a>
    <a href="/doors"${onDoors ? ' aria-current="page"' : ""}>Ecosystem</a>
    <a class="nav-secondary" href="/download">Optional pack</a>
  </nav>`;
}

function ecosystemItems(): string {
  return ECOSYSTEM_DOORS.map((door) => {
    const glama = door.glama ? ` <a href="${escapeHtml(door.glama)}">Glama</a>` : "";
    return `<li><a href="${escapeHtml(door.url)}">${escapeHtml(door.name)}</a> <span>${escapeHtml(door.role)}</span>${glama}</li>`;
  }).join("");
}

/** Homepage counter refresh. Served at /home.js so the page CSP can omit script unsafe-inline. */
export const HOME_STATS_JS = `fetch("/v1/stats").then((r) => r.json()).then((s) => {
  if (typeof s.views === "number") document.getElementById("views").textContent = String(s.views);
  if (typeof s.downloads === "number") document.getElementById("downloads").textContent = String(s.downloads);
}).catch(() => {});
`;

/** Connect-page copy buttons. Served at /connect.js. */
export const CONNECT_COPY_JS = `document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const value = btn.getAttribute("data-copy") || "";
    const previous = btn.textContent;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch (err) {
      copied = false;
    }
    if (!copied) {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      copied = document.execCommand("copy");
      area.remove();
    }
    btn.textContent = copied ? "Copied" : "Copy failed";
    setTimeout(() => { btn.textContent = previous; }, 1600);
  });
});
`;

function sisterFooter(): string {
  return `<footer class="wrap">
    <p><img class="footer-sigil" src="/sigil.png" width="40" height="40" alt="" aria-hidden="true" loading="lazy" decoding="async">© ${new Date().getUTCFullYear()} ${escapeHtml(AUTHOR)} · ${escapeHtml(PRODUCT_TITLE)} ${escapeHtml(VERSION)} · ${escapeHtml(LICENSE)} · identity ${escapeHtml(AUTHOR)} only</p>
    <nav aria-label="Ecosystem">
      <p><a href="/doors">Ecosystem / Doors</a></p>
      <ul class="eco">${ecosystemItems()}</ul>
    </nav>
  </footer>`;
}

export function renderLanding(views: number, downloads: number): string {
  const clients = COMPATIBLE_AI_CLIENTS.map((name) => `<li>${escapeHtml(name)}</li>`).join("");
  const jsonLd = JSON.stringify(homepageJsonLd());
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#121410">
  ${PWA_HEAD}
  <meta name="author" content="${escapeHtml(AUTHOR)}">
  <title>${escapeHtml(PAGE_TITLE)}</title>
  <meta name="description" content="${escapeHtml(PAGE_DESCRIPTION)}">
  <link rel="canonical" href="${escapeHtml(PUBLIC_ORIGIN)}/">
  <link rel="sitemap" type="application/xml" href="/sitemap.xml">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(PRODUCT_TITLE)}">
  <meta property="og:title" content="${escapeHtml(OG_TITLE)}">
  <meta property="og:description" content="${escapeHtml(OG_DESCRIPTION)}">
  <meta property="og:url" content="${escapeHtml(PUBLIC_ORIGIN)}/">
  ${shareMeta(`${PUBLIC_ORIGIN}/`)}
  <meta name="twitter:title" content="${escapeHtml(OG_TITLE)}">
  <meta name="twitter:description" content="${escapeHtml(OG_DESCRIPTION)}">
  <script type="application/ld+json">${jsonLd}</script>
  <style>${GIVEAWAY_CSS}${OPS_CSS}</style>
</head>
<body>
  <main class="wrap">
    ${brandMark()}
    <p class="kicker">Public giveaway · v${escapeHtml(VERSION)} · ${escapeHtml(AUTHOR)} · Apache-2.0</p>
    ${humanNav("home")}
    <h1>Use ${escapeHtml(PRODUCT_TITLE)} on this VibeLock Worker.</h1>
    <p class="lede">
      Humans can use this giveaway Worker UI on this VibeLock host (browser / PWA) without downloading first.
      Agents use OpenAPI and MCP.
      Trades-Runtime stays local-first: the operator desk with your own ServiceTitan and ProBooks still installs on your machine from the optional pack.
      live_backends is false. This Worker does not load company jobs.
    </p>
    <p>
      <span class="badge">Aziel Eliab only</span>
      <span class="badge">BYO inbound</span>
      <span class="badge">live_backends false</span>
      <span class="badge">pilot_started false</span>
      <span class="badge">${escapeHtml(PRODUCT_LABEL)}</span>
      <span class="badge">${escapeHtml(LICENSE)}</span>
    </p>

    <section class="panel" id="softwares">
      <h2>Local Softwares</h2>
      <p>
        ${escapeHtml(PRODUCT_LABEL)} is the installable product on your machine.
        This page is the VibeLock Worker UI. You can use it without downloading first.
        The plain command list is help, softwares, version, and health.
        pilot_started is false. live_backends is false.
        Field Softwares 1.0 and Office Softwares 1.0 are ready for a shop to implement on its own machine. This Worker holds no tenant data.
      </p>
      <pre>npx tsx src/cli.ts help
npx tsx src/cli.ts softwares
npx tsx src/cli.ts version
npx tsx src/cli.ts health</pre>
      <p class="notice">Suite shell entry for this separate package: <a href="/suite-card.json">/suite-card.json</a>.</p>
    </section>

    <section id="workspace">
      <div class="panel" id="honesty">
        <h2>Honesty</h2>
        <p>${escapeHtml(HONESTY.product)}</p>
        <p class="notice">${escapeHtml(GLAMA_LISTING_NOTE)}</p>
        <p class="notice">${escapeHtml(HONESTY.counters)}</p>
        <ul>
          <li>No central ServiceTitan dump ingestion</li>
          <li>No write API to ServiceTitan or ProBooks</li>
          <li>No tenant store and no phone-home</li>
          <li>No GitHub Pages surface</li>
          <li>No production company-OS claim</li>
        </ul>
      </div>

      <div class="counts" id="stats">
        <div class="count"><span>Views</span><b id="views">${views}</b><small>GET / HTML 200 only</small></div>
        <div class="count"><span>Downloads</span><b id="downloads">${downloads}</b><small>GET /download 200 only</small></div>
      </div>

      <div class="panel" id="mcp">
        <h2>Connect MCP</h2>
        <p>Thin read-only surface for agents: <a href="/openapi.json">/openapi.json</a> and <a href="/mcp"><code>POST /mcp</code></a> (health, stats, cite, skill, inventory, dispatch, eta, revenue, tethers, growth, ollama, 5D Map, decision lattice). Public, no OAuth. Discover at <a href="/.well-known/mcp.json"><code>/.well-known/mcp.json</code></a>.</p>
        <p><a class="btn" href="/connect">Connect ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio</a></p>
        <ul>${clients}</ul>
      </div>

      <div class="panel" id="skill">
        <h2>Skill</h2>
        <p>The agent skill is readable here: <a href="/v1/skill">/v1/skill</a>. It describes the local-first runtime, the counted pack, and the local desk command. It does not run company jobs on this Worker.</p>
      </div>

      ${renderOpsApp()}
      <div class="panel" id="cite">
        <h2>Cite / docs</h2>
        <p>
          <a href="/v1/health">/v1/health</a> ·
          <a href="/v1/stats">/v1/stats</a> ·
          <a href="/count">/count</a> ·
          <a href="/cite.json">/cite.json</a> ·
          <a href="/llms.txt">/llms.txt</a> ·
          <a href="/ai.txt">/ai.txt</a> ·
          <a href="/humans.txt">/humans.txt</a> ·
          <a href="/robots.txt">/robots.txt</a> ·
          <a href="/sitemap.xml">/sitemap.xml</a> ·
          <a href="/doors">/doors</a> ·
          <a href="/v1/skill">/v1/skill</a> ·
          <a href="${escapeHtml(REPOSITORY)}">GitHub</a>
        </p>
      </div>
    </section>

    <section class="panel" id="one-click-install">
      <h2>One-Click Install</h2>
      <p>Install the local desk on your machine. The public Worker stays a read-only demo.</p>
      <div class="copy-line">
        <code>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh | sh</code>
      </div>
      <div class="copy-line">
        <code>irm ${escapeHtml(PUBLIC_ORIGIN)}/install.ps1 | iex</code>
      </div>
      <p>Download and inspect first:</p>
      <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh -o install.sh
less install.sh
sh install.sh
curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/download.sha256</pre>
      <p>
        <a href="/install.sh">/install.sh</a> ·
        <a href="/install.ps1">/install.ps1</a> ·
        macOS launcher <code>scripts/install/Start-TradesRuntime.command</code> ·
        Windows launcher <code>scripts/install/Start-TradesRuntime.bat</code>
      </p>
      <pre>docker compose up --build
docker compose --profile ollama up --build</pre>
      <p>Cursor and Claude Desktop MCP snippets stay on <a href="/connect">/connect</a>.</p>
    </section>

    <section id="pack">
      <h2>Optional pack</h2>
      <p>
        The counted tarball is optional. Download it when you want the operator desk on your own machine.
        <code>GET /download</code> stays the real pack and increments only after a verified gzip 200.
      </p>
      <p>
        <a class="btn btn-quiet" href="/download">Download ${escapeHtml(RELEASE_FILENAME)}</a>
      </p>
      <p class="notice">Counted once after the gzip tarball is verified and the 200 response starts. Failed downloads do not increment.</p>
      <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/download -o ${escapeHtml(RELEASE_FILENAME)}
tar -xzf ${escapeHtml(RELEASE_FILENAME)}
cd package
npm install
npm test
npm run demo</pre>
      <p>
        The archive is the npm-packable source (src, docs, tests, README, IDENTITY, LICENSE).
        Implementer specs stay in the git repo and are not dumped on this page. GitHub Pages stays off.
        Credentials stay on your machine. Place your own exports under
        <code>data/inbound/servicetitan/</code>, <code>data/inbound/probooks/</code>,
        and <code>data/inbound/trades-app/</code>.
      </p>
    </section>

    <h2>Human desk (your machine)</h2>
    <p>
      After install, the operator desk is a local page: charts, metrics, alerts, scores, call reasons, and a morning huddle, with a live refresh from that machine's inbound folders.
      This Worker does not host that desk, the huddle, or tenant metrics.
    </p>
    <pre>npx tsx src/cli.ts desk
# http://127.0.0.1:4174/</pre>
    <p><a class="btn" href="/local-desk">Open local-desk notes</a></p>
    <p class="notice">Install notes only: <a href="/local-desk">/local-desk</a>. Option C pilot is not started. Option D is not started.</p>

    <section class="panel" id="about-aziel">
      <h2>About Aziel</h2>
      <p>
        ${escapeHtml(PRODUCT_TITLE)} is built by ${escapeHtml(AUTHOR)}, a software engineer, researcher, and author who publishes open software and MCP servers.
        ${escapeHtml(AUTHOR)} is the author, not the operator: this Worker is a public read-only demo, and each shop runs the local desk on its own machine.
      </p>
      <p>
        Source: <a href="${escapeHtml(REPOSITORY)}">${escapeHtml(REPOSITORY)}</a> ·
        Ecosystem: <a href="/doors">/doors</a> ·
        Brand mark: <a href="/sigil.png">/sigil.png</a>
      </p>
      <ul class="hashtags" aria-label="Trades-Runtime launch hashtags">
        <li>#TradesRuntime</li>
        <li>#AzielEliab</li>
        <li>#FieldTradesMCP</li>
        <li>#ShadowFirstOps</li>
        <li>#LocalFirstTrades</li>
      </ul>
    </section>
  </main>
  ${sisterFooter()}
  <script src="/home.js" defer></script>
</body>
</html>`;
}

export function renderLocalDesk(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#121410">
  ${PWA_HEAD}
  <title>Local operator desk · Trades-Runtime</title>
  <meta name="description" content="Install notes for the local Trades-Runtime operator desk. Author: Aziel Eliab. This Worker does not host tenant metrics.">
  <meta name="author" content="${escapeHtml(AUTHOR)}">
  <link rel="canonical" href="${escapeHtml(PUBLIC_ORIGIN)}/local-desk">
  <style>${GIVEAWAY_CSS}${OPS_CSS}</style>
</head>
<body>
  <main class="wrap">
    <p class="kicker">Public giveaway · v${escapeHtml(VERSION)} · ${escapeHtml(AUTHOR)} · install notes only</p>
    ${humanNav("desk")}
    <h1 id="notes">The operator desk runs on your machine.</h1>
    <p>This page cites the local install path. It does not load company jobs, scores, or tenant metrics. live_backends is false. The giveaway UI on this VibeLock Worker is usable in the browser without this pack.</p>
    <p class="notice">Optional pack. Counted <code>GET /download</code> is the tarball. Failed downloads do not increment.</p>
    <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/download -o ${escapeHtml(RELEASE_FILENAME)}
tar -xzf ${escapeHtml(RELEASE_FILENAME)}
cd package
npm install
npx tsx src/cli.ts desk</pre>
    <p>Drop your own exports in <code>data/inbound/servicetitan/</code>, <code>data/inbound/probooks/</code>, or <code>data/inbound/trades-app/</code>. The desk binds to 127.0.0.1:4174 and labels synthetic demo data until a local file is admitted. Local alert rules stay on that machine. Copy <code>data/runtime/alerts.json.example</code>. Webhook hooks accept loopback only. This page does not receive them.</p>
    <p class="notice">A clone can try the local shadow with fixtures already in the repo: <code>npm run shadow:office</code> and <code>npm run shadow:field</code> on sample branch <code>sample-shop</code>. That fixture is not the shop start. Field Softwares 1.0 and Office Softwares 1.0 are ready when that shop runs <code>npm run pilot:start -- --branch &lt;branchId&gt;</code> on its own machine. Field flags stay under <code>data/runtime/&lt;instanceId&gt;/field-flags/</code> on that machine. This Worker does not receive them and is not an alert bus. Merging the repo does not start a pilot. Aziel Eliab is the author, not the operator.</p>
    <p class="notice">On that machine the desk can switch a light or dark theme and open a printable snapshot. Both stay local. The lane view counts slots or a known trade token. It does not draw a map. Call filters, <code>/api/calls/week.json</code>, and <code>/api/huddle</code> also stay on that machine. This page still does not load company jobs.</p>
    <p>Option C prep on that machine is <code>npm run pilot:prep</code>. The receipt keeps <code>pilot_started false</code>. It does not start a company pilot. After prep is green, that shop runs <code>npm run pilot:start -- --branch &lt;branchId&gt;</code> on its own machine. This Worker does not run that prep and does not hold the shop's exports or credentials.</p>
    <p class="notice">Writes require operator approval and are off by default. They run only on the shop machine, and only with that shop's local backends. The public demo keeps live_backends false. Option D is not started.</p>
    <section class="panel" id="one-click-install">
      <h2>One-Click Install</h2>
      <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh | sh
irm ${escapeHtml(PUBLIC_ORIGIN)}/install.ps1 | iex</pre>
      <p>Download and inspect first:</p>
      <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh -o install.sh
less install.sh
sh install.sh
curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/download.sha256</pre>
      <p><a href="/install.sh">/install.sh</a> · <a href="/install.ps1">/install.ps1</a> · <a href="/download.sha256">/download.sha256</a></p>
    </section>
    ${renderOpsApp()}
    <p><a class="btn" href="/#workspace">Use on Worker</a></p>
  </main>
  ${sisterFooter()}
</body>
</html>`;
}

export function renderDoors(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#121410">
  <title>Ecosystem / Doors · ${escapeHtml(PRODUCT_TITLE)}</title>
  <meta name="description" content="Live public doors in the Aziel Eliab ecosystem. This Trades-Runtime Worker stays the 1.0.0 demo: pilot_started false, field_claim false, live_backends false, Pages off.">
  <meta name="author" content="${escapeHtml(AUTHOR)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(PUBLIC_ORIGIN)}/doors">
  <style>${GIVEAWAY_CSS}${OPS_CSS}</style>
</head>
<body>
  <main class="wrap">
    <p class="kicker">Public giveaway · v${escapeHtml(VERSION)} · ${escapeHtml(AUTHOR)} · sister sites</p>
    ${humanNav("doors")}
    <h1 id="doors-list">Ecosystem / Doors</h1>
    <p class="lede">These are the live public sites and runtimes in the Aziel Eliab ecosystem. Each name links to its canonical URL.</p>
    <p>This public Worker stays the 1.0.0 demo. pilot_started is false. field_claim is false. live_backends is false. Pages stay off.</p>
    <ul class="eco">${ecosystemItems()}</ul>
    <p class="notice">MirageGrid is a Cap-7 mesh DNS factory Worker. It is mesh-only. public_icann: false. It is not an ICANN registrar.</p>
  </main>
  ${sisterFooter()}
</body>
</html>`;
}

export function renderConnect(): string {
  const cursorSnippet = JSON.stringify(cursorInstallDocument(), null, 2);
  const vscodeSnippet = JSON.stringify(vscodeInstallDocument(), null, 2);
  const claudeSnippet = JSON.stringify(claudeDesktopInstallDocument(), null, 2);
  const lmSnippet = JSON.stringify(lmStudioInstallDocument(), null, 2);
  const cursorLink = cursorInstallLink();
  const vscodeLink = vscodeInstallLink();
  const claudeLink = claudeConnectorLink();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#121410">
  <title>Connect · ${escapeHtml(PRODUCT_TITLE)}</title>
  <meta name="description" content="Connect the public Trades-Runtime MCP to ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio. No authentication. Author: Aziel Eliab.">
  <meta name="author" content="${escapeHtml(AUTHOR)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(CONNECT_URL)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(PRODUCT_TITLE)}">
  <meta property="og:title" content="Connect · ${escapeHtml(OG_TITLE)}">
  <meta property="og:description" content="Connect the public Trades-Runtime MCP to ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio. No authentication. Author: Aziel Eliab.">
  <meta property="og:url" content="${escapeHtml(CONNECT_URL)}">
  ${shareMeta(CONNECT_URL)}
  <meta name="twitter:title" content="Connect · ${escapeHtml(OG_TITLE)}">
  <meta name="twitter:description" content="Connect the public Trades-Runtime MCP to ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio. No authentication. Author: Aziel Eliab.">
  <style>${GIVEAWAY_CSS}${OPS_CSS}</style>
</head>
<body>
  <main class="wrap">
    ${brandMark()}
    <p class="kicker">Public giveaway · v${escapeHtml(VERSION)} · ${escapeHtml(AUTHOR)} · no authentication</p>
    ${humanNav("connect")}
    <h1>Connect a client</h1>
    <p class="lede">Public MCP for ChatGPT, Claude, Grok, Gemini, Cursor, VS Code, and LM Studio. Paste the URL. No authentication.</p>
    <p class="notice">initialize answers 2025-11-25 when the client requests it, and still answers 2024-11-05, 2025-03-26, and 2025-06-18. Thirteen tools, all read-only: health, stats, cite, skill, inventory, dispatch, eta, revenue, tethers, growth, ollama, client_map_5d, decision_lattice. This page is served by the live ${escapeHtml(PRODUCT_TITLE)} Worker at <a href="${escapeHtml(PUBLIC_ORIGIN)}/">${escapeHtml(PUBLIC_ORIGIN)}/</a>. To tether a client, copy the MCP URL below and paste it into that client's MCP or connector settings with no authentication.</p>

    <div class="panel" id="mcp-url">
      <h2>MCP URL</h2>
      <div class="copy-line">
        <code>${escapeHtml(MCP_URL)}</code>
        <button type="button" class="btn" data-copy="${escapeHtml(MCP_URL)}">Copy MCP URL</button>
      </div>
      <h2>OpenAPI</h2>
      <div class="copy-line">
        <code>${escapeHtml(OPENAPI_URL)}</code>
        <button type="button" class="btn" data-copy="${escapeHtml(OPENAPI_URL)}">Copy OpenAPI URL</button>
      </div>
    </div>

    <div class="panel" id="chatgpt">
      <h2>ChatGPT</h2>
      <p>Plugins → Add custom MCP server → No authentication. Paste the MCP URL.</p>
    </div>

    <div class="panel" id="claude">
      <h2>Claude</h2>
      <p>Connectors → Add custom connector. Paste the MCP URL. No authentication.</p>
      <p><a class="btn" href="${escapeHtml(claudeLink)}">Add custom connector</a></p>
      <p class="notice">The same URL in a desktop <code>mcpServers</code> block: <a href="/install/claude-desktop.json">/install/claude-desktop.json</a>.</p>
      <pre>${escapeHtml(claudeSnippet)}</pre>
      <button type="button" class="btn" data-copy="${escapeHtml(claudeSnippet)}">Copy Claude snippet</button>
    </div>

    <div class="panel" id="grok">
      <h2>Grok</h2>
      <p><a href="${escapeHtml(GROK_CONNECTORS_URL)}">grok.com/connectors</a>. Add the MCP URL. No authentication.</p>
    </div>

    <div class="panel" id="gemini">
      <h2>Gemini</h2>
      <p>AI Studio, Enterprise, and CLI only. Paste the MCP URL with no authentication.</p>
      <p>
        <a href="${escapeHtml(AI_STUDIO_URL)}">Google AI Studio</a> ·
        Gemini Enterprise ·
        <a href="${escapeHtml(GEMINI_CLI_URL)}">Gemini CLI</a>
      </p>
    </div>

    <div class="panel" id="cursor">
      <h2>Cursor</h2>
      <p><a class="btn" href="${escapeHtml(cursorLink)}">Add to Cursor</a></p>
      <p class="notice">cursor:// deep link, plus the <code>mcp.json</code> snippet. Config file: <a href="/install/cursor.json">/install/cursor.json</a>.</p>
      <pre>${escapeHtml(cursorSnippet)}</pre>
      <button type="button" class="btn" data-copy="${escapeHtml(cursorSnippet)}">Copy Cursor snippet</button>
    </div>

    <div class="panel" id="vscode">
      <h2>VS Code</h2>
      <p><a class="btn" href="${escapeHtml(vscodeLink)}">Add to VS Code</a></p>
      <p class="notice">vscode:mcp/install link. Workspace or user <code>mcp.json</code> uses <code>servers</code>. File: <a href="/install/vscode.json">/install/vscode.json</a>.</p>
      <pre>${escapeHtml(vscodeSnippet)}</pre>
      <button type="button" class="btn" data-copy="${escapeHtml(vscodeSnippet)}">Copy VS Code snippet</button>
    </div>

    <div class="panel" id="lmstudio">
      <h2>LM Studio</h2>
      <p>Paste this into LM Studio's <code>mcp.json</code>. No authentication.</p>
      <pre>${escapeHtml(lmSnippet)}</pre>
      <button type="button" class="btn" data-copy="${escapeHtml(lmSnippet)}">Copy LM Studio snippet</button>
    </div>

    <div class="panel" id="one-click-install">
      <h2>One-Click Install</h2>
      <div class="copy-line">
        <code>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh | sh</code>
        <button type="button" class="btn" data-copy="curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh | sh">Copy macOS/Linux one-liner</button>
      </div>
      <div class="copy-line">
        <code>irm ${escapeHtml(PUBLIC_ORIGIN)}/install.ps1 | iex</code>
        <button type="button" class="btn" data-copy="irm ${escapeHtml(PUBLIC_ORIGIN)}/install.ps1 | iex">Copy Windows one-liner</button>
      </div>
      <p>Download and inspect first:</p>
      <pre>curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/install.sh -o install.sh
less install.sh
sh install.sh
irm ${escapeHtml(PUBLIC_ORIGIN)}/install.ps1 -OutFile install.ps1
Get-Content .\\install.ps1
curl -fsSL ${escapeHtml(PUBLIC_ORIGIN)}/download.sha256</pre>
      <p>Double-click launchers: <code>Start-TradesRuntime.command</code> and <code>Start-TradesRuntime.bat</code>. Docker: <code>docker compose up --build</code>. Optional Ollama: <code>docker compose --profile ollama up --build</code>.</p>
      <p>Cursor: <a href="/install/cursor.json">/install/cursor.json</a>. Claude Desktop: <a href="/install/claude-desktop.json">/install/claude-desktop.json</a>.</p>
    </div>

    <div class="panel" id="discovery">
      <h2>Discovery</h2>
      <p>
        <a href="/mcp.json">/mcp.json</a> ·
        <a href="/.well-known/mcp.json">/.well-known/mcp.json</a> ·
        <a href="/.well-known/mcp/server-card.json">/.well-known/mcp/server-card.json</a> ·
        <a href="/.well-known/oauth-protected-resource">/.well-known/oauth-protected-resource</a>
      </p>
      <p class="notice">The OAuth metadata lists <code>authorization_servers: []</code>. This is a public server with no authorization server.</p>
    </div>

    <section class="panel" id="about-aziel">
      <h2>About Aziel</h2>
      <p>
        ${escapeHtml(PRODUCT_TITLE)} is built by ${escapeHtml(AUTHOR)}, a software engineer, researcher, and author who publishes open software and MCP servers.
        ${escapeHtml(AUTHOR)} is the author, not the operator: this Worker is a public read-only demo, and each shop runs the local desk on its own machine.
      </p>
      <p>
        Source: <a href="${escapeHtml(REPOSITORY)}">${escapeHtml(REPOSITORY)}</a> ·
        Ecosystem: <a href="/doors">/doors</a> ·
        Brand mark: <a href="/sigil.png">/sigil.png</a>
      </p>
      <ul class="hashtags" aria-label="Trades-Runtime launch hashtags">
        <li>#TradesRuntime</li>
        <li>#AzielEliab</li>
        <li>#FieldTradesMCP</li>
        <li>#ShadowFirstOps</li>
        <li>#LocalFirstTrades</li>
      </ul>
    </section>
  </main>
  ${sisterFooter()}
  <script src="/connect.js" defer></script>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
