import { PUBLIC_GROWTH_SAMPLE, PUBLIC_LATTICE_SAMPLE, PUBLIC_MAP_SAMPLE, PUBLIC_OLLAMA_SAMPLE } from "../../../src/domain/ops-expansion-sample.js";

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function money(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}$${Math.abs(rounded).toLocaleString("en-US")}`;
}

export const OPS_EXPANSION_CSS = `
    .ops-topbar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.6rem 0; }
    .ops-topbar button[aria-selected="true"] { background: var(--accent); color: var(--accent-ink); }
    .preset-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.5rem 0; }
    .wizard { border: 1px solid var(--line); border-radius: 12px; padding: 0.8rem; background: var(--bg-inset); }
    .map5d { width: 100%; max-width: 720px; background: #0d0f0c; border: 1px solid var(--line); border-radius: 12px; }
    .map5d text { pointer-events: none; }
    .lattice-badge { display: inline-block; padding: 0.2rem 0.55rem; border-radius: 999px; border: 1px solid var(--good); color: var(--good); }
    .lattice-badge.bad { border-color: #c45b4a; color: #e0a090; }
    .health-badge { display: inline-block; padding: 0.15rem 0.5rem; border-radius: 999px; border: 1px solid var(--line); }
    .health-badge.outperforming { border-color: var(--good); color: var(--good); }
    .health-badge.on_target { border-color: var(--accent); color: var(--accent); }
    .health-badge.underperforming { border-color: #c45b4a; color: #e0a090; }
    .health-badge.insufficient_data { color: var(--quiet, #b7b1a6); }
    .trace-card { border: 1px solid var(--line); border-radius: 12px; padding: 0.7rem; margin: 0.5rem 0; background: var(--bg-inset); }
    .simple-only { display: none; }
    #ops[data-ui-mode="simple"] .simple-only { display: flex; }
    #ops[data-ui-mode="simple"] .pro-only { display: none !important; }
    #ops[data-ui-mode="simple"] .ops-filters { display: none; }
`;

export function renderOpsExpansionChrome(): string {
  return `<div class="ops-topbar" role="toolbar" aria-label="Desk mode">
      <button type="button" id="ui-mode-simple" aria-selected="true">Simple</button>
      <button type="button" id="ui-mode-pro" aria-selected="false">Pro</button>
      <button type="button" id="wizard-open">Quick Setup Wizard</button>
      <span class="quiet">Sample Demo Data. liveOllama false on this Worker.</span>
    </div>
    <div class="preset-chips simple-only" role="group" aria-label="Preset filters">
      <button type="button" data-preset="emergency">Emergencies</button>
      <button type="button" data-preset="below-par">Low Truck Stock</button>
      <button type="button" data-preset="quotes">Unclosed Quotes</button>
      <button type="button" data-preset="zips">High-Value ZIPs</button>
    </div>
    <div class="wizard" id="setup-wizard" hidden>
      <h2>2-Minute First-Run Wizard</h2>
      <p class="quiet">Parsed in this browser for preview. Nothing is stored on this Worker.</p>
      <section data-wizard-step="1">
        <h3>Step 1. Load shop data</h3>
        <p>Drop a Jobber, ServiceTitan, HomePro, or CSV/JSON export. Preview stays in this browser.</p>
        <label>Export file <input id="wizard-file" type="file" accept=".json,.csv,application/json,text/csv"></label>
        <button type="button" id="wizard-sample">Try Sample Shop</button>
        <p id="wizard-file-status" class="quiet">No file loaded. Sample Demo Data is already on this page.</p>
      </section>
      <section data-wizard-step="2">
        <h3>Step 2. Trade and revenue goals</h3>
        <label><input type="checkbox" name="wizard-trade" value="hvac" checked> HVAC</label>
        <label><input type="checkbox" name="wizard-trade" value="plumbing" checked> Plumbing</label>
        <label><input type="checkbox" name="wizard-trade" value="electrical" checked> Electrical</label>
        <label><input type="checkbox" name="wizard-trade" value="sewer" checked> Sewer</label>
        <label>Daily goal <input id="wizard-daily" type="number" min="0" step="1" value="4000"></label>
        <label>Monthly goal <input id="wizard-monthly" type="number" min="0" step="1" value="80000"></label>
        <label>Annual goal <input id="wizard-annual" type="number" min="0" step="1" value="960000"></label>
      </section>
      <section data-wizard-step="3">
        <h3>Step 3. Local Ollama</h3>
        <label>Base URL <input id="wizard-ollama-url" type="text" value="http://127.0.0.1:11434"></label>
        <label>Model <select id="wizard-ollama-model"><option>qwen2.5</option><option>llama3.1</option><option>mistral</option><option>gemma3</option></select></label>
        <button type="button" id="wizard-skip-ollama">Skip for deterministic-only mode</button>
      </section>
      <button type="button" id="wizard-close">Close wizard</button>
    </div>`;
}

export function renderOpsExpansionTabs(): string {
  return `<button type="button" role="tab" id="ops-tab-growth" aria-controls="ops-panel-growth" aria-selected="false" data-ops-view="growth">Goals &amp; Growth</button>
      <button type="button" role="tab" id="ops-tab-map5d" aria-controls="ops-panel-map5d" aria-selected="false" data-ops-view="map5d">5D Map</button>
      <button type="button" role="tab" id="ops-tab-ollama" aria-controls="ops-panel-ollama" aria-selected="false" data-ops-view="ollama">Ask AI (Ollama)</button>
      <button type="button" role="tab" id="ops-tab-lattice" aria-controls="ops-panel-lattice" aria-selected="false" data-ops-view="lattice" class="pro-only">Audit Lattice</button>`;
}

export function renderOpsExpansionPanels(): string {
  const growth = PUBLIC_GROWTH_SAMPLE;
  const map = PUBLIC_MAP_SAMPLE;
  const ollama = PUBLIC_OLLAMA_SAMPLE;
  const lattice = PUBLIC_LATTICE_SAMPLE;
  const topRows = growth.topSold.slice(0, 8).map((item) => `<tr data-ops-row data-trade="${esc(item.trade)}" data-search="${esc(`${item.sku} ${item.name}`.toLowerCase())}"><td>${esc(item.name)}</td><td>${esc(item.trade)}</td><td>${esc(item.count)}</td><td>${esc(money(item.revenue))}</td><td>${esc(money(item.averageTicket))}</td><td>${esc(item.repeatRate)}</td><td>${esc(item.topSeason)}</td></tr>`).join("");
  const promoCards = growth.promotions.map((promo) => `<article class="goal" data-ops-row data-trade="${esc(promo.trade)}" data-search="${esc(promo.title.toLowerCase())}"><p class="kicker">${esc(promo.season)} · ${esc(promo.trade)}</p><h3>${esc(promo.title)}</h3><p>${esc(promo.offer)}</p><p class="quiet">${esc(promo.reason)}</p></article>`).join("");
  const zipButtons = map.cells.map((cell) => `<button type="button" class="zip-cell" data-zip="${esc(cell.zip)}" data-z="${esc(cell.z)}">${esc(cell.zip)} ${esc(cell.label)}</button>`).join("");
  const traces = lattice.lattice.entries.map((node) => `<details class="trace-card" data-lattice-domain="${esc(node.domain)}"><summary>seq ${esc(node.seq)} · ${esc(node.domain)} · ${esc(node.choice)}</summary><p><strong>Choice:</strong> ${esc(node.chosenOptionId)} — ${esc(node.choice)}</p><p><strong>Original options:</strong></p><ul>${node.originalOptions.map((option) => `<li>${esc(option.id)} · ${esc(option.label)} · score ${esc(option.score)} · ${esc(option.reasons.join("; "))}</li>`).join("")}</ul><p><strong>Rationale:</strong> ${esc(node.rationale.join(" "))}</p><p class="quiet">prev ${esc(node.prevHash.slice(0, 12))} · entry ${esc(node.entryHash.slice(0, 12))} · parents ${esc(node.parentHashes.map((hash) => hash.slice(0, 12)).join(", ") || "none")}</p></details>`).join("");
  const calibrationRows = growth.channelCalibration.map((row) => `<tr data-ops-row data-search="${esc(row.channel)}"><td>${esc(row.channel)}</td><td>${esc(row.calibrationSource)}</td><td>${esc(row.observedLeads)}</td><td>${esc(money(row.baselineCplUsd))}</td><td>${esc(row.observedCplUsd == null ? "n/a" : money(row.observedCplUsd))}</td><td>${esc(money(row.calibratedCplUsd))}</td><td>${esc(row.cplDriftPct)}%</td><td>${esc(row.calibratedCloseRate)}</td></tr>`).join("");
  const monitorRows = growth.adMonitor.map((row) => `<tr data-ops-row data-search="${esc(`${row.campaignId} ${row.channel} ${row.status}`.toLowerCase())}"><td>${esc(row.name)}</td><td>${esc(row.channel)}</td><td>${esc(row.actualCplUsd == null ? "n/a" : money(row.actualCplUsd))}</td><td>${esc(row.actualCostPerBookedJobUsd == null ? "n/a" : money(row.actualCostPerBookedJobUsd))}</td><td>${esc(row.actualRoas ?? "n/a")}</td><td><span class="health-badge ${esc(row.status)}">${esc(row.status)}</span></td><td>${esc(row.recommendedAction)}</td></tr>`).join("");
  return `<div role="tabpanel" id="ops-panel-growth" aria-labelledby="ops-tab-growth" data-ops-panel="growth" hidden>
      <h2>Goals &amp; Growth</h2>
      <p class="ops-banner"><strong>${esc(growth.banner)}</strong> Shadow mode only on this Worker. executed false. writeBack refused.</p>
      <h3>Top-sold items</h3>
      <div class="table-scroll"><table><thead><tr><th>Item</th><th>Trade</th><th>Count</th><th>Revenue</th><th>Avg ticket</th><th>Repeat rate</th><th>Top season</th></tr></thead><tbody>${topRows}</tbody></table></div>
      <h3>Season-aware promotion suggestions</h3>
      <label>Season <select id="growth-season"><option value="spring">Spring</option><option value="summer">Summer</option><option value="fall">Fall</option><option value="winter" selected>Winter</option></select></label>
      <div class="goal-grid" id="growth-promos">${promoCards}</div>
      <h3>Shadow counterfactual</h3>
      <p>Channel ${esc(growth.shadow.channel)} · budget ${esc(money(growth.shadow.budgetUsd))} · CPL ${esc(money(growth.shadow.cplUsd))} · leads ${esc(growth.shadow.projectedLeads)} · booked ${esc(growth.shadow.bookedJobs)} · cost/booked ${esc(growth.shadow.costPerBookedJob == null ? "n/a" : money(growth.shadow.costPerBookedJob))} · ROI ${esc(growth.shadow.roi)} · pace ${esc(growth.shadow.pace)}</p>
      <p class="quiet">${esc(growth.shadow.paceReason)} mode ${esc(growth.shadow.mode)}. speculative true. executed false. calibration ${esc(growth.shadow.calibrationSource)}. ${esc(growth.priorsNote)}</p>
      <h3>Ad Performance Monitor</h3>
      <p class="ops-banner"><strong>Sample Demo Data</strong> on this public Worker. Campaign actions are advisory only and never auto-execute.</p>
      <div class="table-scroll"><table><thead><tr><th>Campaign</th><th>Channel</th><th>Actual CPL</th><th>Cost / booked</th><th>ROAS</th><th>Health</th><th>Advisory action</th></tr></thead><tbody>${monitorRows}</tbody></table></div>
      <h3>Channel calibration</h3>
      <p class="quiet">Baseline HVAC / plumbing / electrical priors versus shop-observed and shrinkage-calibrated CPL. Sample Demo Data.</p>
      <div class="table-scroll"><table><thead><tr><th>Channel</th><th>Source</th><th>Observed leads</th><th>Baseline CPL</th><th>Observed CPL</th><th>Calibrated CPL</th><th>Drift</th><th>Calibrated close</th></tr></thead><tbody>${calibrationRows}</tbody></table></div>
      <h3>Execute gate</h3>
      <p>${esc(growth.execute.reason)}</p>
      <p class="quiet">Campaign pack is a draft export. This Worker never sends ads, SMS, or vendor writes.</p>
    </div>
    <div role="tabpanel" id="ops-panel-map5d" aria-labelledby="ops-tab-map5d" data-ops-panel="map5d" hidden>
      <h2>5D Map</h2>
      <p class="ops-banner"><strong>${esc(map.banner)}</strong> ${esc(map.note)}</p>
      <p class="quiet">baseModel ${esc(map.baseModel)}. calibratedFor ${esc(map.calibratedFor)}. modifiesAzielRuntime false.</p>
      <label>Z metric <select id="map-metric"><option value="client_density">Client density</option><option value="revenue">Revenue</option><option value="avg_ticket">Avg ticket</option><option value="top_item_volume">Top item volume</option><option value="open_capacity_opportunity">Open capacity opportunity</option><option value="promo_roi">Promo ROI</option></select></label>
      <label>T season <input id="map-season" type="range" min="0" max="4" value="0" aria-label="Season scrubber"> <span id="map-season-label">All Year</span></label>
      <label>5th dimension trade <select id="map-trade"><option value="all">All trades</option><option value="hvac">HVAC</option><option value="plumbing">Plumbing</option><option value="electrical">Electrical</option><option value="sewer">Sewer</option></select></label>
      <svg class="map5d" id="map5d-svg" viewBox="0 0 720 420" role="img" aria-label="5D Map ZIP boundaries"></svg>
      <div class="preset-chips" id="map-zip-list">${zipButtons}</div>
      <article class="trace-card" id="map-zip-inspect"><p>Click a ZIP to inspect top-sold items, sample clients, and the seasonal promo.</p></article>
    </div>
    <div role="tabpanel" id="ops-panel-ollama" aria-labelledby="ops-tab-ollama" data-ops-panel="ollama" hidden>
      <h2>Ask AI (Ollama)</h2>
      <p class="ops-banner"><strong>${esc(ollama.banner)}</strong> liveOllama false. localOnly true. Sample Demo Data.</p>
      <p id="ollama-preview">${esc(ollama.output)}</p>
      <ol>${ollama.startInstructions.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
      <label>Mode <select id="ollama-mode"><option value="morning_huddle">Morning huddle</option><option value="promo_copy">Promo copy</option><option value="quote_winback">Quote win-back</option><option value="ask_shop">Ask the shop</option></select></label>
      <label>Question <input id="ollama-question" type="text" value="What should the office watch today?"></label>
      <button type="button" id="ollama-preview-btn">Update sample preview</button>
      <p class="quiet">This public page shows the labeled fallback. Live Ollama stays on the operator machine at /api/ollama/advise.</p>
    </div>
    <div role="tabpanel" id="ops-panel-lattice" aria-labelledby="ops-tab-lattice" data-ops-panel="lattice" hidden>
      <h2>Audit Decision Lattice</h2>
      <p><span class="lattice-badge ${lattice.verify.valid ? "" : "bad"}" id="lattice-badge">${esc(lattice.integrityBadge)}</span></p>
      <label>Domain <select id="lattice-domain"><option value="all">All domains</option><option value="gps_dispatch">GPS dispatch</option><option value="inventory_transfer">Inventory transfer</option><option value="seasonal_promo">Seasonal promo</option><option value="ad_calibration">Ad calibration</option><option value="growth_shadow">Growth shadow</option><option value="growth_execute">Growth execute</option><option value="ollama_advisor">Ollama advisor</option><option value="operator_override">Operator override</option></select></label>
      <div id="lattice-traces">${traces}</div>
    </div>`;
}

export const OPS_EXPANSION_JS = `
  var MODE_KEY = "trades-runtime.ui-mode.v1";
  var SEASONS = ["all", "spring", "summer", "fall", "winter"];
  var SEASON_LABELS = ["All Year", "Spring", "Summer", "Fall", "Winter"];
  function setMode(mode) {
    root.setAttribute("data-ui-mode", mode);
    var simpleBtn = document.getElementById("ui-mode-simple");
    var proBtn = document.getElementById("ui-mode-pro");
    if (simpleBtn) simpleBtn.setAttribute("aria-selected", mode === "simple" ? "true" : "false");
    if (proBtn) proBtn.setAttribute("aria-selected", mode === "pro" ? "true" : "false");
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    Array.prototype.forEach.call(root.querySelectorAll("[data-ops-view]"), function (button) {
      var view = button.getAttribute("data-ops-view");
      var simpleViews = { overview: 1, growth: 1, map5d: 1, ollama: 1 };
      button.hidden = mode === "simple" && !simpleViews[view];
    });
  }
  function loadMap() {
    return fetch("/api/ops/client-map-5d.json").then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function paintMap(board) {
    var svg = document.getElementById("map5d-svg");
    if (!svg || !board || !board.cells) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var maxZ = 1;
    board.cells.forEach(function (cell) { if (cell.z > maxZ) maxZ = cell.z; });
    board.cells.forEach(function (cell) {
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      var poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      var height = 8 + Math.round((cell.z / maxZ) * 36);
      var points = cell.polygon.map(function (pt) {
        var x = 40 + pt[0] * 640;
        var y = 360 - pt[1] * 280 - height;
        return x + "," + y;
      }).join(" ");
      poly.setAttribute("points", points);
      poly.setAttribute("fill", "rgba(196,122,58," + (0.25 + (cell.z / maxZ) * 0.6) + ")");
      poly.setAttribute("stroke", "#ece7dc");
      poly.setAttribute("data-zip", cell.zip);
      var label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("x", String(40 + cell.x * 640));
      label.setAttribute("y", String(360 - cell.y * 280 - height - 6));
      label.setAttribute("fill", "#ece7dc");
      label.setAttribute("font-size", "12");
      label.setAttribute("data-zip", cell.zip);
      label.setAttribute("pointer-events", "none");
      label.textContent = cell.zip;
      g.appendChild(poly);
      g.appendChild(label);
      svg.appendChild(g);
    });
    svg._board = board;
  }
  function inspectZip(board, zip) {
    var box = document.getElementById("map-zip-inspect");
    if (!box || !board) return;
    var cell = null;
    board.cells.forEach(function (row) { if (row.zip === zip) cell = row; });
    if (!cell) { box.textContent = "No sample rows for that ZIP in this scrub."; return; }
    box.innerHTML = "";
    var title = document.createElement("p");
    title.textContent = cell.zip + " " + cell.label + " · clients " + cell.clientCount + " · revenue $" + Math.round(cell.revenue);
    var items = document.createElement("p");
    items.textContent = "Top-sold: " + (cell.topItems.map(function (item) { return item.name + " ×" + item.quantity; }).join(", ") || "none");
    var clients = document.createElement("p");
    clients.textContent = "Sample clients: " + (cell.clients.map(function (client) { return client.label; }).join(", ") || "none");
    var promo = document.createElement("p");
    promo.textContent = "Seasonal promo: " + (cell.recommendedPromo || "none");
    box.appendChild(title); box.appendChild(items); box.appendChild(clients); box.appendChild(promo);
  }
  function refreshMap() {
    var metric = (document.getElementById("map-metric") || {}).value || "client_density";
    var seasonIdx = Number((document.getElementById("map-season") || {}).value || "0");
    var trade = (document.getElementById("map-trade") || {}).value || "all";
    var season = SEASONS[seasonIdx] || "all";
    var label = document.getElementById("map-season-label");
    if (label) label.textContent = SEASON_LABELS[seasonIdx] || "All Year";
    fetch("/api/ops/client-map-5d.json?metric=" + encodeURIComponent(metric) + "&season=" + encodeURIComponent(season) + "&trade=" + encodeURIComponent(trade))
      .then(function (r) { return r.json(); })
      .then(function (board) { paintMap(board); })
      .catch(function () {});
  }
  var savedMode = "simple";
  try { savedMode = localStorage.getItem(MODE_KEY) || "simple"; } catch (e) {}
  setMode(savedMode === "pro" ? "pro" : "simple");
  root.addEventListener("click", function (event) {
    var target = event.target;
    if (!target) return;
    if (target.id === "ui-mode-simple") setMode("simple");
    if (target.id === "ui-mode-pro") setMode("pro");
    if (target.id === "wizard-open") {
      var wiz = document.getElementById("setup-wizard");
      if (wiz) wiz.hidden = false;
    }
    if (target.id === "wizard-close" || target.id === "wizard-skip-ollama") {
      saveWizardPrefs();
      var wizClose = document.getElementById("setup-wizard");
      if (wizClose) wizClose.hidden = true;
    }
    if (target.id === "wizard-sample") {
      var status = document.getElementById("wizard-file-status");
      if (status) status.textContent = "Sample shop loaded. 14 sample rows previewed. Sample Demo Data. Nothing stored on this Worker.";
      saveWizardPrefs();
    }
    if (target.id === "ollama-preview-btn") updateOllamaPreview();
    var preset = target.getAttribute && target.getAttribute("data-preset");
    if (preset === "emergency") {
      Array.prototype.forEach.call(root.querySelectorAll('input[name="flag"]'), function (box) { box.checked = box.value === "emergency"; });
      applyFilters();
    }
    if (preset === "below-par") {
      Array.prototype.forEach.call(root.querySelectorAll('input[name="flag"]'), function (box) { box.checked = box.value === "below-par"; });
      applyFilters();
    }
    if (preset === "quotes") {
      var search = document.getElementById("ops-search");
      if (search) search.value = "quote";
      applyFilters();
    }
    if (preset === "zips") {
      var mapTab = root.querySelector('[data-ops-view="map5d"]');
      if (mapTab) mapTab.click();
    }
    var zip = target.getAttribute && target.getAttribute("data-zip");
    if (zip) {
      var svg = document.getElementById("map5d-svg");
      inspectZip(svg && svg._board, zip);
    }
  });
  root.addEventListener("change", function (event) {
    if (event.target && (event.target.id === "map-metric" || event.target.id === "map-season" || event.target.id === "map-trade")) refreshMap();
    if (event.target && event.target.id === "lattice-domain") {
      var domain = event.target.value;
      Array.prototype.forEach.call(root.querySelectorAll("[data-lattice-domain]"), function (card) {
        card.hidden = domain !== "all" && card.getAttribute("data-lattice-domain") !== domain;
      });
    }
    if (event.target && (event.target.id === "ollama-mode" || event.target.id === "ollama-question")) updateOllamaPreview();
    if (event.target && (event.target.id === "wizard-daily" || event.target.id === "wizard-monthly" || event.target.id === "wizard-annual" || event.target.id === "wizard-ollama-url" || event.target.name === "wizard-trade")) saveWizardPrefs();
    if (event.target && event.target.id === "growth-season") {
      fetch("/api/ops/growth.json?season=" + encodeURIComponent(event.target.value)).then(function (r) { return r.json(); }).then(function (board) {
        var host = document.getElementById("growth-promos");
        if (!host || !board.promotions) return;
        host.innerHTML = "";
        board.promotions.forEach(function (promo) {
          var article = document.createElement("article");
          article.className = "goal";
          article.textContent = promo.season + " · " + promo.title + " — " + promo.offer;
          host.appendChild(article);
        });
      }).catch(function () {});
    }
  });
  var file = document.getElementById("wizard-file");
  if (file) file.addEventListener("change", function () {
    var status = document.getElementById("wizard-file-status");
    var chosen = file.files && file.files[0];
    if (!chosen || !status) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = parseWizardExport(chosen.name, String(reader.result || ""));
      status.textContent = parsed.ok
        ? ("Parsed " + parsed.count + " rows from " + chosen.name + " in this browser only. Preview: " + parsed.preview + ". Not uploaded to this Worker.")
        : ("Could not parse " + chosen.name + ": " + parsed.error);
    };
    reader.onerror = function () {
      status.textContent = "Could not read " + chosen.name + ".";
    };
    reader.readAsText(chosen);
  });
  ["wizard-daily", "wizard-monthly", "wizard-annual"].forEach(function (id) {
    var input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("input", function () {
      var n = Number(input.value);
      if (!isFinite(n) || n < 0) input.value = "0";
    });
  });
  function parseWizardExport(name, text) {
    var trimmed = String(text || "").trim();
    if (!trimmed) return { ok: false, error: "file is empty" };
    try {
      if (/\\.json$/i.test(name) || trimmed.charAt(0) === "{" || trimmed.charAt(0) === "[") {
        var data = JSON.parse(trimmed);
        var rows = Array.isArray(data) ? data : (data.jobs || data.rows || data.entries || data.lines || []);
        if (!Array.isArray(rows)) rows = [data];
        var preview = rows.slice(0, 3).map(function (row) {
          if (!row || typeof row !== "object") return String(row);
          return row.id || row.jobId || row.sku || row.name || "row";
        }).join(", ");
        return { ok: true, count: rows.length, preview: preview || "object" };
      }
      var lines = trimmed.split(/\\r?\\n/).filter(function (line) { return line.trim(); });
      if (lines.length < 2) return { ok: false, error: "CSV needs a header and at least one row" };
      return { ok: true, count: lines.length - 1, preview: lines[1].slice(0, 80) };
    } catch (err) {
      return { ok: false, error: "invalid JSON or CSV" };
    }
  }
  function saveWizardPrefs() {
    var trades = Array.prototype.map.call(root.querySelectorAll('input[name="wizard-trade"]:checked'), function (box) { return box.value; });
    var payload = {
      trades: trades,
      daily: (document.getElementById("wizard-daily") || {}).value || "",
      monthly: (document.getElementById("wizard-monthly") || {}).value || "",
      annual: (document.getElementById("wizard-annual") || {}).value || "",
      ollamaUrl: (document.getElementById("wizard-ollama-url") || {}).value || ""
    };
    try { localStorage.setItem("trades-runtime.wizard.v1", JSON.stringify(payload)); } catch (e) {}
  }
  function loadWizardPrefs() {
    try {
      var raw = localStorage.getItem("trades-runtime.wizard.v1");
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved.daily) { var daily = document.getElementById("wizard-daily"); if (daily) daily.value = saved.daily; }
      if (saved.monthly) { var monthly = document.getElementById("wizard-monthly"); if (monthly) monthly.value = saved.monthly; }
      if (saved.annual) { var annual = document.getElementById("wizard-annual"); if (annual) annual.value = saved.annual; }
      if (saved.ollamaUrl) { var ollamaUrl = document.getElementById("wizard-ollama-url"); if (ollamaUrl) ollamaUrl.value = saved.ollamaUrl; }
      if (Array.isArray(saved.trades)) {
        Array.prototype.forEach.call(root.querySelectorAll('input[name="wizard-trade"]'), function (box) {
          box.checked = saved.trades.indexOf(box.value) >= 0;
        });
      }
    } catch (e) {}
  }
  function updateOllamaPreview() {
    var preview = document.getElementById("ollama-preview");
    if (!preview) return;
    var mode = (document.getElementById("ollama-mode") || {}).value || "morning_huddle";
    var question = (document.getElementById("ollama-question") || {}).value || "What should the office watch today?";
    preview.textContent = "Sample Demo Data. Deterministic fallback brief. Mode: " + mode + ". Question: " + question + ". Live Ollama stays on the operator machine.";
  }
  var question = document.getElementById("ollama-question");
  if (question) question.addEventListener("input", updateOllamaPreview);
  loadWizardPrefs();
  loadMap().then(function (board) { paintMap(board); });
`;
