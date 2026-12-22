import { formatCountdown } from "../../../src/domain/eta-clock.js";
import { OPS_SAMPLE, SAMPLE_DEMO_BANNER, type OpsSample } from "../../../src/domain/ops-sample.js";
import { availableQty, isUncounted } from "../../../src/domain/shop-inventory.js";
import {
  OPS_EXPANSION_CSS,
  OPS_EXPANSION_JS,
  renderOpsExpansionChrome,
  renderOpsExpansionPanels,
  renderOpsExpansionTabs
} from "./ops-expansion-ui.js";

function esc(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const TRADES = [
  ["hvac", "HVAC"],
  ["plumbing", "Plumbing"],
  ["electrical", "Electrical"],
  ["sewer", "Sewer"]
] as const;

const STATUSES = [
  ["scheduled", "Scheduled"],
  ["en-route", "En Route"],
  ["on-site", "On Site"],
  ["completed", "Completed"],
  ["callback", "Callback"]
] as const;

const FLAGS = [
  ["emergency", "Emergency/High Priority"],
  ["warranty", "Warranty"],
  ["agreement", "Maintenance Agreement"],
  ["missing-parts", "Missing Parts"],
  ["below-par", "Below Par Stock"]
] as const;

export const OPS_CSS = `
    .wrap { max-width: 1180px; }
    .ops { margin-top: 1.2rem; }
    .ops-banner { border: 1px solid var(--accent); background: rgba(196, 122, 58, 0.12); border-radius: 12px; padding: 0.8rem 1rem; }
    .ops-nav, .ops-filters { display: flex; flex-wrap: wrap; gap: 0.45rem; margin: 0.8rem 0; }
    .ops-nav button, .ops button, .ops select, .ops input[type="search"], .ops input[type="number"] { min-height: 44px; }
    .ops-nav button[aria-selected="true"] { background: var(--accent); color: var(--accent-ink); }
    .ops-filters fieldset { border: 1px solid var(--line); border-radius: 12px; margin: 0; padding: 0.45rem 0.7rem 0.6rem; min-width: min(100%, 16rem); }
    .ops-filters legend { padding: 0 0.3rem; color: var(--muted); }
    .ops-filters label { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 44px; margin-right: 0.6rem; }
    .check-grid { display: flex; flex-wrap: wrap; }
    .kpi-grid, .goal-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(10.5rem, 1fr)); gap: 0.6rem; }
    .kpi, .goal { background: var(--bg-inset); border: 1px solid var(--line); border-radius: 12px; padding: 0.75rem; }
    .kpi b, .eta-clock { font-variant-numeric: tabular-nums; font-size: 1.35rem; }
    .goal.is-focus { border-color: var(--accent); }
    .bar { height: 8px; background: var(--line); border-radius: 99px; overflow: hidden; margin: 0.35rem 0; }
    .bar span { display: block; height: 100%; background: var(--good); }
    .bar.behind span { background: var(--accent); }
    .eta-strip { display: flex; gap: 0.5rem; overflow-x: auto; padding-bottom: 0.2rem; }
    .eta-card { min-width: 9.5rem; background: var(--bg-inset); border: 1px solid var(--line); border-radius: 12px; padding: 0.6rem 0.7rem; }
    .eta-card.on_time { box-shadow: inset 3px 0 0 var(--good); }
    .eta-card.tight { box-shadow: inset 3px 0 0 var(--accent); }
    .eta-card.behind { box-shadow: inset 3px 0 0 #c45b4a; }
    .ops table { width: 100%; border-collapse: collapse; }
    .ops th, .ops td { text-align: left; padding: 0.45rem 0.4rem; border-bottom: 1px solid var(--line); vertical-align: top; }
    .ops .table-scroll { overflow-x: auto; }
    .ops [hidden] { display: none !important; }
    .status-on_track, .status-ready, .status-on_time { color: var(--good); }
    .status-behind, .status-short { color: #e0a090; }
    @media (max-width: 40rem) {
      .ops-nav button { flex: 1 1 9rem; }
    }
    ${OPS_EXPANSION_CSS}
`;

function checks(name: string, options: readonly (readonly [string, string])[]): string {
  return options
    .map(([value, label]) => `<label><input type="checkbox" name="${esc(name)}" value="${esc(value)}" checked> ${esc(label)}</label>`)
    .join("");
}

function options(rows: Array<{ value: string; label: string }>, allLabel: string): string {
  return [`<option value="all">${esc(allLabel)}</option>`, ...rows.map((row) => `<option value="${esc(row.value)}">${esc(row.label)}</option>`)].join("");
}

function money(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return `${sign}$${abs}`;
}

function goalCards(sample: OpsSample): string {
  return sample.revenue.horizons
    .map((row) => {
      const pct = row.percentToGoal === null ? 0 : Math.max(0, Math.min(100, row.percentToGoal));
      return `<article class="goal" data-horizon="${esc(row.horizon)}" data-ops-row data-search="${esc(row.horizon)}">
        <p class="kicker">${esc(row.horizon)}</p>
        <label>Target <input class="goal-input" type="number" min="0" step="1" value="${esc(row.target)}" data-horizon="${esc(row.horizon)}" data-actual="${esc(row.actual)}" data-elapsed="${esc(row.elapsedFraction)}" aria-label="${esc(row.horizon)} revenue target"></label>
        <div class="bar ${row.status === "behind" ? "behind" : ""}"><span style="width:${pct}%"></span></div>
        <p class="goal-copy">${esc(money(row.actual))} actual · <span class="goal-pct">${row.percentToGoal === null ? "no target" : `${row.percentToGoal}%`}</span> · variance <span class="goal-var">${esc(money(row.variance))}</span></p>
        <p class="quiet">Pace <span class="goal-pace">${esc(money(row.expectedPace))}</span> · <span class="goal-status status-${esc(row.status)}">${esc(row.status.replace("_", " "))}</span></p>
        <p class="quiet">Trade ${esc(row.byTrade.map((slice) => `${slice.label} ${money(slice.actual)}`).join(" · ") || "none")}</p>
        <p class="quiet">Tech ${esc(row.byTechnician.map((slice) => `${slice.label} ${money(slice.actual)}`).join(" · ") || "none")}</p>
      </article>`;
    })
    .join("");
}

function etaStrip(sample: OpsSample): string {
  const office = sample.eta.office;
  const cards = sample.eta.clocks
    .map((clock) => `<article class="eta-card ${esc(clock.status)}" data-ops-row data-tech="${esc(clock.technicianId)}" data-search="${esc(clock.technicianName)}">
        <p class="quiet">${esc(clock.technicianName)}</p>
        <p class="eta-clock" data-seconds="${esc(clock.totalSeconds)}">${esc(formatCountdown(clock.totalSeconds))}</p>
        <p class="quiet">${esc(clock.nextCallId || "no next call")} · ${esc(clock.status.replaceAll("_", " "))}</p>
      </article>`)
    .join("");
  const officeCard = office
    ? `<article class="eta-card ${esc(office.status)}"><p class="quiet">Office next</p><p class="eta-clock" data-seconds="${esc(office.totalSeconds)}">${esc(formatCountdown(office.totalSeconds ?? 0))}</p><p class="quiet">${esc(office.technicianName)} · ${esc(office.nextCallId)}</p></article>`
    : "";
  return `<div class="eta-strip" aria-label="Live office ETA countdown">${officeCard}${cards}</div>`;
}

/** Browser script for the operations preview. Served at /ops.js so HTML CSP can omit unsafe-inline. */
export const OPS_JS = `(function () {
  var root = document.getElementById("ops");
  if (!root) return;
  var filters = document.getElementById("ops-filters");
  if (filters) filters.addEventListener("submit", function (event) { event.preventDefault(); });
  var KEY = "trades-runtime.revenue-goals.v1";
  function selected(name) {
    return Array.prototype.map.call(root.querySelectorAll('input[name="' + name + '"]:checked'), function (el) { return el.value; });
  }
  function every(name) {
    return Array.prototype.map.call(root.querySelectorAll('input[name="' + name + '"]'), function (el) { return el.value; });
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function format(total) {
    var sec = Math.max(0, Math.floor(total));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return h > 0 ? pad(h) + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
  }
  function money(value) {
    var n = Math.round(Number(value) || 0);
    var sign = n < 0 ? "-" : "";
    return sign + "$" + Math.abs(n).toLocaleString("en-US");
  }
  var started = Date.now();
  function tick() {
    var elapsed = Math.floor((Date.now() - started) / 1000);
    Array.prototype.forEach.call(root.querySelectorAll(".eta-clock"), function (el) {
      var base = Number(el.getAttribute("data-seconds") || "0");
      el.textContent = format(base - elapsed);
    });
  }
  function loadGoals() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function paintGoal(input) {
    var horizon = input.getAttribute("data-horizon");
    var card = horizon ? root.querySelector('.goal[data-horizon="' + horizon + '"]') : null;
    if (!card) return;
    var actual = Number(input.getAttribute("data-actual") || "0");
    var elapsed = Number(input.getAttribute("data-elapsed") || "0");
    var target = Number(input.value);
    if (!isFinite(target) || target < 0) target = 0;
    var expected = Math.round(target * elapsed * 100) / 100;
    var pct = target <= 0 ? null : Math.round((actual / target) * 1000) / 10;
    var variance = Math.round((actual - target) * 100) / 100;
    var status = target <= 0 ? "no_target" : actual + 0.001 >= expected ? "on_track" : "behind";
    var barWrap = card.querySelector(".bar");
    var bar = card.querySelector(".bar span");
    if (bar) bar.style.width = Math.max(0, Math.min(100, pct || 0)) + "%";
    if (barWrap) barWrap.classList.toggle("behind", status === "behind");
    var pctEl = card.querySelector(".goal-pct");
    var varEl = card.querySelector(".goal-var");
    var paceEl = card.querySelector(".goal-pace");
    if (pctEl) pctEl.textContent = pct === null ? "no target" : pct + "%";
    if (varEl) varEl.textContent = money(variance);
    if (paceEl) paceEl.textContent = money(expected);
    var statusEl = card.querySelector(".goal-status");
    if (!statusEl) return;
    statusEl.textContent = status.replace("_", " ");
    statusEl.className = "goal-status status-" + status;
  }
  function applyGoals() {
    var saved = loadGoals();
    Array.prototype.forEach.call(root.querySelectorAll(".goal-input"), function (input) {
      var horizon = input.getAttribute("data-horizon");
      if (saved[horizon] !== undefined && saved[horizon] !== "") input.value = saved[horizon];
      paintGoal(input);
    });
  }
  function applyFilters() {
    var trades = selected("trade");
    var statuses = selected("status");
    var flags = selected("flag");
    var allFlags = every("flag");
    var flagMode = flags.length === allFlags.length ? "all" : flags.length === 0 ? "none" : "some";
    var tech = document.getElementById("tech-filter").value;
    var platform = document.getElementById("platform-filter").value;
    var distributor = document.getElementById("distributor-filter").value;
    var scope = document.getElementById("inventory-scope").value;
    var horizon = document.getElementById("timeframe").value;
    var q = document.getElementById("ops-search").value.trim().toLowerCase();
    Array.prototype.forEach.call(root.querySelectorAll("[data-ops-row]"), function (row) {
      var show = true;
      if (row.hasAttribute("data-trade")) {
        var have = (row.getAttribute("data-trade") || "").split(/\\s+/).filter(Boolean);
        if (!have.some(function (item) { return trades.indexOf(item) >= 0; })) show = false;
      }
      var status = row.getAttribute("data-status") || "";
      if (status && statuses.indexOf(status) < 0) show = false;
      if (row.hasAttribute("data-flags")) {
        var rowFlags = (row.getAttribute("data-flags") || "").split(/\\s+/).filter(Boolean);
        if (flagMode === "none" && rowFlags.length) show = false;
        if (flagMode === "some" && !rowFlags.some(function (item) { return flags.indexOf(item) >= 0; })) show = false;
      }
      if (tech !== "all" && row.hasAttribute("data-tech") && row.getAttribute("data-tech") !== tech) show = false;
      if (platform !== "all" && row.hasAttribute("data-platform") && row.getAttribute("data-platform") !== platform) show = false;
      if (distributor !== "all" && row.hasAttribute("data-distributor") && row.getAttribute("data-distributor") !== distributor) show = false;
      var rowScope = row.getAttribute("data-scope") || "";
      if (scope === "warehouse" && rowScope === "truck") show = false;
      if (scope === "truck" && rowScope === "warehouse") show = false;
      var search = (row.getAttribute("data-search") || "").toLowerCase();
      if (q && row.hasAttribute("data-search") && search.indexOf(q) < 0) show = false;
      row.hidden = !show;
    });
    Array.prototype.forEach.call(root.querySelectorAll(".goal"), function (card) {
      var id = card.getAttribute("data-horizon");
      card.classList.toggle("is-focus", horizon === "all" || horizon === id);
      card.hidden = card.hidden || (horizon !== "all" && horizon !== id);
    });
  }
  root.addEventListener("click", function (event) {
    var view = event.target && event.target.getAttribute && event.target.getAttribute("data-ops-view");
    if (view) {
      Array.prototype.forEach.call(root.querySelectorAll("[data-ops-view]"), function (button) {
        button.setAttribute("aria-selected", button.getAttribute("data-ops-view") === view ? "true" : "false");
      });
      Array.prototype.forEach.call(root.querySelectorAll("[data-ops-panel]"), function (panel) {
        panel.hidden = panel.getAttribute("data-ops-panel") !== view;
      });
    }
    if (event.target && event.target.id === "ops-reset") {
      Array.prototype.forEach.call(root.querySelectorAll('input[type="checkbox"]'), function (box) { box.checked = true; });
      ["tech-filter", "platform-filter", "distributor-filter", "inventory-scope", "timeframe"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = "all";
      });
      document.getElementById("ops-search").value = "";
      applyFilters();
    }
  });
  root.addEventListener("input", function (event) {
    if (event.target && event.target.classList && event.target.classList.contains("goal-input")) {
      var saved = loadGoals();
      saved[event.target.getAttribute("data-horizon")] = event.target.value;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
      paintGoal(event.target);
      return;
    }
    applyFilters();
  });
  root.addEventListener("change", applyFilters);
  applyGoals();
  applyFilters();
  tick();
  setInterval(tick, 1000);
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }
${OPS_EXPANSION_JS}
})();
`;

export function renderOpsApp(sample: OpsSample = OPS_SAMPLE): string {
  const techOptions = options(sample.technicians.map((tech) => ({ value: tech.id, label: tech.name })), "All technicians");
  const platformOptions = options(
    sample.tethers.map((tether) => ({ value: tether.kind, label: tether.label })),
    "All platforms"
  );
  const distributorOptions = options(
    sample.distributors.map((tether) => ({ value: tether.kind, label: tether.label })),
    "All distributors"
  );
  const open = sample.jobs.filter((job) => job.status !== "completed").length;
  const below = sample.inventory.totals.belowPar;
  const today = sample.revenue.horizons.find((row) => row.horizon === "daily");
  const jobRows = sample.jobs
    .map((job) => `<tr data-ops-row data-trade="${esc(job.trade)}" data-status="${esc(job.status)}" data-tech="${esc(job.technicianId)}" data-platform="${esc(job.platform)}" data-flags="${esc(job.flags.join(" "))}" data-search="${esc(job.search)}">
        <td>${esc(job.id)}</td><td>${esc(job.label)}</td><td>${esc(job.status)}</td><td>${esc(job.trade)}</td><td>${esc(job.technicianName)}</td><td>${esc(job.platform)}</td><td>${esc(job.priority)}</td><td>${job.countdown ? `<span class="eta-clock" data-seconds="${esc(sample.eta.clocks.find((clock) => clock.nextCallId === job.id)?.totalSeconds ?? 0)}">${esc(job.countdown)}</span>` : "—"}</td><td>${esc(money(job.revenue))}</td><td>${esc(job.partsReadiness)}</td>
      </tr>`)
    .join("");
  const clientRows = sample.clients
    .map((client) => `<tr data-ops-row data-trade="${esc(client.trades.join(" "))}" data-flags="${esc(client.flags.join(" "))}" data-search="${esc([client.name, ...client.equipment, ...client.history].join(" ").toLowerCase())}">
        <td>${esc(client.name)}</td><td>${esc(client.trades.join(", "))}</td><td>${esc(client.equipment.join("; "))}</td><td>${esc(client.agreements.join("; ") || "none")}</td><td>${client.warranty ? "yes" : "no"}</td><td>${esc(money(client.lifetimeTotal))}</td><td>${esc(client.history.join(", "))}</td>
      </tr>`)
    .join("");
  const dispatchBlocks = sample.dispatch.calls
    .map((row) => {
      const job = sample.jobs.find((item) => item.id === row.call.id);
      const flags = job?.flags.join(" ") ?? "";
      const candidates = row.candidates
        .map((tech) => `<tr data-ops-row data-trade="${esc(row.call.trade)}" data-status="${esc(row.call.status)}" data-tech="${esc(tech.technicianId)}" data-platform="${esc(row.call.platform ?? "")}" data-flags="${esc(flags)}" data-search="${esc(`${row.call.label} ${tech.technicianName}`.toLowerCase())}">
            <td>${esc(tech.rank)}</td><td>${esc(tech.technicianName)}</td><td>${esc(tech.score)}</td><td>${tech.breakdown.tradeCert}</td><td>${tech.breakdown.parts}</td><td>${tech.breakdown.distance}</td><td>${tech.breakdown.sla}</td><td>${tech.miles ?? "—"}</td><td>${tech.driveMinutes ?? "—"}</td><td>${esc(tech.partsReadiness)}</td><td>${esc(tech.explanation.join(" "))}</td>
          </tr>`)
        .join("");
      return `<h3>${esc(row.call.id)} · ${esc(row.call.label)}</h3><div class="table-scroll"><table><thead><tr><th>Rank</th><th>Tech</th><th>Score</th><th>Trade</th><th>Parts</th><th>Drive</th><th>SLA</th><th>Miles</th><th>Minutes</th><th>Readiness</th><th>Why</th></tr></thead><tbody>${candidates}</tbody></table></div>`;
    })
    .join("");
  const stockRows = sample.inventory.lines
    .map((line) => {
      const available = availableQty(line);
      const belowPar = !isUncounted(line) && line.minPar !== null && available !== null && available < line.minPar;
      const flags = `${isUncounted(line) ? "uncounted" : ""} ${belowPar ? "below-par" : ""}`.trim();
      return `<tr data-ops-row data-inventory data-trade="${esc(line.trade)}" data-scope="${esc(line.locationType)}" data-distributor="${esc(line.preferredDistributor ?? "")}" data-flags="${esc(flags)}" data-below="${belowPar ? "1" : "0"}" data-search="${esc(`${line.sku} ${line.partName} ${line.truckName ?? ""} ${line.locationId}`.toLowerCase())}">
          <td>${line.locationType === "warehouse" ? "In-house" : "Truck"}</td><td>${esc(line.truckName || line.locationId)}</td><td>${esc(line.bin ?? "—")}</td><td>${esc(line.sku)}</td><td>${esc(line.partName)}</td><td>${esc(line.trade)}</td><td>${esc(line.preferredDistributor ?? "—")}</td><td>${isUncounted(line) ? "uncounted" : esc(line.onHand)}</td><td>${esc(line.reserved)}</td><td>${line.minPar ?? "—"}</td><td>${line.unitCost ?? "—"}</td><td>${line.lastCountedAt ? esc(line.lastCountedAt) : "uncounted"}</td>
        </tr>`;
    })
    .join("");
  const transferRows = sample.inventory.transfers
    .map((row) => {
      const trade = sample.inventory.lines.find((line) => line.sku === row.sku && (line.locationId === row.toLocationId || line.locationId === row.fromLocationId))?.trade
        ?? sample.inventory.lines.find((line) => line.sku === row.sku)?.trade
        ?? "";
      const search = `${row.sku} ${row.partName} ${row.toTruckName ?? ""} ${row.fromLocationId}`.toLowerCase();
      return `<li data-ops-row data-inventory data-scope="truck" data-trade="${esc(trade)}" data-part-name="${esc(row.partName)}" data-to-truck-name="${esc(row.toTruckName ?? "")}" data-from-location-id="${esc(row.fromLocationId)}" data-search="${esc(search)}">${esc(row.quantity)} ${esc(row.partName)} from ${esc(row.fromLocationId)} to ${esc(row.toTruckName || row.toLocationId)}. ${esc(row.reason)}</li>`;
    })
    .join("");
  const tetherRows = sample.tethers
    .map((tether) => `<tr data-ops-row data-platform="${esc(tether.kind)}" ${tether.role === "distributor" ? `data-distributor="${esc(tether.kind)}"` : ""} data-search="${esc(`${tether.label} ${tether.kind} ${tether.role}`.toLowerCase())}">
        <td>${esc(tether.label)}</td><td>${esc(tether.role)}</td><td><code>${esc(tether.folder)}</code></td><td>${esc(tether.mode)}</td><td>${esc(tether.mappingConfidence)}</td><td>${esc(tether.note)}</td>
      </tr>`)
    .join("");
  return `<section class="ops" id="ops" aria-label="Operations preview" data-ui-mode="simple">
    <p class="ops-banner"><strong>${esc(SAMPLE_DEMO_BANNER)}</strong> ${esc(sample.note)} live_backends false. pilot_started false. Not a live GPS feed.</p>
    ${renderOpsExpansionChrome()}
    <div class="ops-nav" role="tablist" aria-label="Operations views">
      <button type="button" role="tab" id="ops-tab-overview" aria-controls="ops-panel-overview" aria-selected="true" data-ops-view="overview">Today's Board</button>
      <button type="button" role="tab" id="ops-tab-jobs" aria-controls="ops-panel-jobs" aria-selected="false" data-ops-view="jobs">Jobs</button>
      <button type="button" role="tab" id="ops-tab-clients" aria-controls="ops-panel-clients" aria-selected="false" data-ops-view="clients">Clients</button>
      <button type="button" role="tab" id="ops-tab-dispatch" aria-controls="ops-panel-dispatch" aria-selected="false" data-ops-view="dispatch">Dispatch &amp; GPS Routing</button>
      <button type="button" role="tab" id="ops-tab-inventory" aria-controls="ops-panel-inventory" aria-selected="false" data-ops-view="inventory">Inventory (Trucks &amp; In-House)</button>
      <button type="button" role="tab" id="ops-tab-tethers" aria-controls="ops-panel-tethers" aria-selected="false" data-ops-view="tethers">Tethers &amp; Distributors</button>
      ${renderOpsExpansionTabs()}
    </div>
    <form class="ops-filters" id="ops-filters">
      <fieldset><legend>Trades</legend><div class="check-grid">${checks("trade", TRADES)}</div></fieldset>
      <fieldset><legend>Job statuses</legend><div class="check-grid">${checks("status", STATUSES)}</div></fieldset>
      <fieldset><legend>Flags</legend><div class="check-grid">${checks("flag", FLAGS)}</div></fieldset>
      <label>Technician <select id="tech-filter">${techOptions}</select></label>
      <label>Platform/Tether <select id="platform-filter">${platformOptions}</select></label>
      <label>Distributor <select id="distributor-filter">${distributorOptions}</select></label>
      <label>Inventory Scope <select id="inventory-scope"><option value="all">All</option><option value="warehouse">In-House</option><option value="truck">Trucks</option></select></label>
      <label>Timeframe <select id="timeframe"><option value="all">All</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="annual">Annual</option></select></label>
      <label>Search <input id="ops-search" type="search" placeholder="Search jobs, clients, parts" aria-label="Live text search"></label>
      <button type="button" id="ops-reset">Reset Filters</button>
    </form>
    <div role="tabpanel" id="ops-panel-overview" aria-labelledby="ops-tab-overview" data-ops-panel="overview">
      <h2>Today's Board</h2>
      <p class="quiet">Overview &amp; Metrics</p>
      <div class="kpi-grid">
        <article class="kpi"><span>Open calls</span><b>${esc(open)}</b></article>
        <article class="kpi"><span>Technicians</span><b>${esc(sample.technicians.length)}</b></article>
        <article class="kpi"><span>Below par lines</span><b>${esc(below)}</b></article>
        <article class="kpi"><span>Revenue today</span><b>${esc(money(today?.actual ?? 0))}</b></article>
      </div>
      <h3>Office ETA countdown</h3>
      ${etaStrip(sample)}
      <h3>Revenue goals</h3>
      <p class="quiet">Edit a target to pace it in this browser only. The number stays in localStorage and is not sent to this Worker.</p>
      <div class="goal-grid">${goalCards(sample)}</div>
    </div>
    <div role="tabpanel" id="ops-panel-jobs" aria-labelledby="ops-tab-jobs" data-ops-panel="jobs" hidden>
      <h2>Jobs</h2>
      <div class="table-scroll"><table><thead><tr><th>Job</th><th>Label</th><th>Status</th><th>Trade</th><th>Tech</th><th>Platform</th><th>Priority</th><th>ETA</th><th>Revenue</th><th>Parts</th></tr></thead><tbody>${jobRows}</tbody></table></div>
    </div>
    <div role="tabpanel" id="ops-panel-clients" aria-labelledby="ops-tab-clients" data-ops-panel="clients" hidden>
      <h2>Clients</h2>
      <div class="table-scroll"><table><thead><tr><th>Client</th><th>Trades</th><th>Equipment</th><th>Maintenance agreements</th><th>Warranty</th><th>Lifetime total</th><th>Service history</th></tr></thead><tbody>${clientRows}</tbody></table></div>
    </div>
    <div role="tabpanel" id="ops-panel-dispatch" aria-labelledby="ops-tab-dispatch" data-ops-panel="dispatch" hidden>
      <h2>Dispatch &amp; GPS Routing</h2>
      <p class="quiet">${esc(sample.dispatch.note)}</p>
      ${etaStrip(sample)}
      ${dispatchBlocks}
    </div>
    <div role="tabpanel" id="ops-panel-inventory" aria-labelledby="ops-tab-inventory" data-ops-panel="inventory" hidden>
      <h2>Inventory (Trucks &amp; In-House)</h2>
      <p class="quiet">${esc(sample.inventory.note)} Toggle In-House or Trucks with Inventory Scope.</p>
      ${transferRows ? `<ul>${transferRows}</ul>` : `<p>No transfer recommendation on the counted lines.</p>`}
      <div class="table-scroll"><table><thead><tr><th>Scope</th><th>Location</th><th>Bin</th><th>SKU</th><th>Part</th><th>Trade</th><th>Distributor</th><th>On hand</th><th>Reserved</th><th>Par</th><th>Unit cost</th><th>Last counted</th></tr></thead><tbody>${stockRows}</tbody></table></div>
    </div>
    <div role="tabpanel" id="ops-panel-tethers" aria-labelledby="ops-tab-tethers" data-ops-panel="tethers" hidden>
      <h2>Tethers &amp; Distributors</h2>
      <p class="quiet">Jobber, HomePro, Housecall Pro, ServiceTitan, ServiceTitan Field App, Bluon, Fieldpiece App, the existing peers, and the HVAC, plumbing, and electrical distributors. File drop always. Read-only pull only where a public API is wired. Writes off.</p>
      <div class="table-scroll"><table><thead><tr><th>Name</th><th>Role</th><th>Folder</th><th>Mode</th><th>Mapping</th><th>Honesty</th></tr></thead><tbody>${tetherRows}</tbody></table></div>
    </div>
    ${renderOpsExpansionPanels()}
  </section>
  <script src="/ops.js" defer></script>`;
}
