import { callFilterLabel, type CallDeskFilter } from "../domain/call-class.js";
import { RUNTIME_MANIFEST } from "../manifest.js";
import { explainMissionPace } from "../domain/mission-board.js";
import { capacityChart, countBars, coverageMap, jobsChart, milesChart, positionMap, rankedBars } from "./charts.js";
import type { OperatorSnapshot } from "./snapshot.js";
import { deskViewClientScript } from "./view-prefs.js";
import { deskHintClientScript } from "./hint-prefs.js";
import { aztradesActionScript, renderAztrades, renderDriveLongAlerts, renderPropertyCard } from "./aztrades-render.js";
import { PLATFORM_KINDS } from "../spine/platforms/catalog.js";

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderBanner(snapshot: OperatorSnapshot): string {
  return `<p class="banner" data-label="${esc(snapshot.dataLabel)}">${esc(snapshot.honesty)}</p>`;
}

export function renderRuleBanner(snapshot: OperatorSnapshot): string {
  const pending = snapshot.ruleAlerts.filter((alert) => !alert.acknowledgedAt);
  if (!pending.length) return "";
  return pending
    .map(
      (alert) => `<p class="rule-banner ${esc(alert.severity)}" data-rule="${esc(alert.rule)}" data-view="alert:${esc(alert.rule)}" data-label="${esc(alert.dataLabel)}">
        <strong>${esc(alert.severity)} · ${esc(alert.rule)}</strong>
        <span class="banner-title">${esc(alert.title)}</span>
        <span class="banner-detail">${esc(alert.detail)}</span>
      </p>`
    )
    .join("");
}

const METRIC_CARDS: [string, string][] = [
  ["jobs", "Jobs in view"],
  ["appointments", "Appointments"],
  ["customers", "Customers"],
  ["pricebook", "Pricebook rows"],
  ["invoices", "Invoices"],
  ["admitted", "Admitted packets"],
  ["unverified", "Unverified"],
  ["receipts", "Receipt lines"],
  ["callback-calls", "Callback calls"],
  ["warranty-calls", "Warranty calls"],
  ["not-classified", "Not classified"]
];

export function renderMetrics(snapshot: OperatorSnapshot): string {
  const values: Record<string, number> = {
    jobs: snapshot.metrics.jobs,
    appointments: snapshot.metrics.appointments,
    customers: snapshot.metrics.customers,
    pricebook: snapshot.metrics.pricebookItems,
    invoices: snapshot.metrics.invoices,
    admitted: snapshot.metrics.admittedPackets,
    unverified: snapshot.metrics.unverified,
    receipts: snapshot.metrics.receiptLines,
    "callback-calls": snapshot.metrics.callbackCalls,
    "warranty-calls": snapshot.metrics.warrantyCalls,
    "not-classified": snapshot.metrics.callsNotClassified
  };
  return METRIC_CARDS.map(
    ([id, label]) =>
      `<article class="metric" data-view="metric:${esc(id)}"><span>${esc(label)}</span><strong>${values[id] ?? 0}</strong></article>`
  ).join("");
}

export function renderCharts(snapshot: OperatorSnapshot): string {
  const goal = snapshot.mission.goals[0];
  return `<section class="chart-card" data-view="chart:jobs">
      <header><h2>Jobs and completions</h2><p>Amber is jobs. Green is completed. ${esc(snapshot.capacityFormula)}</p></header>
      ${jobsChart(snapshot.series)}
      <p class="legend"><i class="swatch jobs"></i> Jobs <i class="swatch done"></i> Completed</p>
    </section>
    <section class="chart-card" data-view="chart:capacity">
      <header><h2>Capacity</h2><p>Booking block ${esc(snapshot.bookingBlock)}. ${goal ? `Today ${goal.actual} completed, gap ${goal.remainingGap.toFixed(2)}.` : ""}</p></header>
      ${capacityChart(snapshot.capacity)}
      <p class="legend"><i class="swatch jobs"></i> Booked <i class="swatch done"></i> Open lane, when the series has one</p>
    </section>`;
}

export function renderScores(snapshot: OperatorSnapshot): string {
  return snapshot.scores
    .map(
      (score) => `<article class="score" data-score="${esc(score.id)}" data-view="score:${esc(score.id)}"${score.band ? ` data-band="${esc(score.band)}"` : ""}>
        <span>${esc(score.label)}</span>
        <strong>${esc(score.value)}</strong>
        <p class="why">${esc(score.why)}</p>
        <p>${esc(score.note)}</p>
      </article>`
    )
    .join("");
}

function renderStubList(stubs: OperatorSnapshot["alertActions"]["stubs"]): string {
  if (!stubs.length) return "";
  const rows = stubs
    .map(
      (stub) => `<article class="stub" data-refused="${esc(stub.refused)}">
        <h4>${esc(stub.label)}</h4>
        <p>${esc(stub.rationale)}</p>
        <p>Required human authority: ${esc(stub.requiredHumanAuthority)}</p>
        <p><code>refused: ${esc(stub.refused)}</code> · ServiceTitan write false · ProBooks write false · executed false</p>
      </article>`
    )
    .join("");
  return `<details class="stubs">
      <summary>Proposed actions (stubs)</summary>
      <p class="quiet">${esc(stubs[0]?.humanAuthorityRule ?? "")}</p>
      ${rows}
    </details>`;
}

function renderRuleArticle(alert: OperatorSnapshot["ruleAlerts"][number], history: boolean, stubs: OperatorSnapshot["alertActions"]["stubs"]): string {
  const ack = alert.acknowledgedAt
    ? `<p class="quiet">Acknowledged ${esc(alert.acknowledgedAt)}${alert.acknowledgedBy ? ` by ${esc(alert.acknowledgedBy)}` : ""}.</p>`
    : history
      ? ""
      : `<button type="button" class="ack" data-ack="${esc(alert.id)}">Acknowledge</button>`;
  const state = history ? (alert.active ? "active" : "cleared") : alert.acknowledgedAt ? "acknowledged" : "open";
  const actions = history ? "" : renderStubList(stubs);
  return `<article class="alert ${esc(alert.severity)}" data-rule="${esc(alert.rule)}" data-view="alert:${esc(alert.rule)}" data-state="${state}">
        <span>${esc(alert.severity)} · ${esc(alert.rule)} · ${esc(alert.dataLabel)}</span>
        <h3>${esc(alert.title)}</h3>
        <p>${esc(alert.detail)}</p>
        ${ack}
        ${actions}
      </article>`;
}

export function renderAlerts(snapshot: OperatorSnapshot): string {
  const active = snapshot.ruleAlerts.length
    ? snapshot.ruleAlerts
        .map((alert) =>
          renderRuleArticle(
            alert,
            false,
            snapshot.alertActions.stubs.filter((stub) => stub.alertId === alert.id)
          )
        )
        .join("")
    : `<p class="quiet">No rule is firing on this clock. No action stub is proposed.</p>`;
  const notices = snapshot.alerts
    .map(
      (alert) => `<article class="alert ${esc(alert.severity)}">
        <span>${esc(alert.severity)}</span>
        <h3>${esc(alert.title)}</h3>
        <p>${esc(alert.detail)}</p>
      </article>`
    )
    .join("");
  const history = snapshot.alertHistory.length
    ? snapshot.alertHistory
        .slice(0, 12)
        .map(
          (alert) => `<li data-state="${alert.active ? "active" : "cleared"}" data-view="alert:${esc(alert.rule)}">
            <span>${esc(alert.severity)} · ${esc(alert.rule)}</span>
            ${esc(alert.title)}
            <em>${alert.active ? "active" : "cleared"}${alert.acknowledgedAt ? " · acknowledged" : ""}</em>
          </li>`
        )
        .join("")
    : `<li class="quiet">No alert history on this machine yet.</li>`;
  return `<p class="quiet">${esc(snapshot.alertActions.note)}</p>
    <p class="quiet">${esc(snapshot.alertActions.humanAuthorityRule)}</p>
    <p class="quiet">Export current rule hits on this machine: <a href="/api/alerts/digest.json">JSON</a> · <a href="/api/alerts/digest.csv">CSV</a> · <a href="/api/alert-actions">Action stubs</a>. A field flag uses this same banner when a local flag file names a van. That is shadow field software, not Field 1.0.</p>
    <p class="quiet">Field flags are files under <code>data/runtime/&lt;instanceId&gt;/field-flags/</code> on this machine. No SMS. No push. No accuracy percent.</p>
    <h3 class="subhead">Active rules</h3>
    <div class="rule-alerts">${active}</div>
    <h3 class="subhead">History</h3>
    <ul class="history">${history}</ul>
    <h3 class="subhead">Desk notes</h3>
    ${notices || `<p class="quiet">No alerts.</p>`}`;
}

export function renderMission(snapshot: OperatorSnapshot): string {
  const bars = snapshot.mission.goals
    .map((goal) => {
      const target = goal.target > 0 ? goal.target : 0;
      const actualWidth = target > 0 ? Math.min(100, (goal.actual / target) * 100) : 0;
      const expectedLeft = Math.min(100, Math.max(0, goal.elapsedFraction * 100));
      const pace = explainMissionPace(goal);
      return `<article class="goal" data-band="${esc(pace.band)}" data-view="goal:${esc(goal.measure)}">
        <header><h3>${esc(goal.measure)}</h3><span>${goal.actual} actual · ${goal.target} target · ${esc(pace.band)}</span></header>
        <div class="pace" role="img" aria-label="${esc(goal.measure)} ${esc(pace.band)}. ${esc(pace.why)}">
          <div class="pace-track">
            <div class="pace-actual" style="width:${actualWidth.toFixed(1)}%"></div>
            <i class="pace-expected" style="left:${expectedLeft.toFixed(1)}%"></i>
          </div>
          <p class="quiet">Bar is actual against target. Marker is expected pace at this clock.</p>
          <p class="why">${esc(pace.why)}</p>
        </div>
      </article>`;
    })
    .join("");
  const goalRows = snapshot.mission.goals
    .map((goal) => {
      const pace = explainMissionPace(goal);
      return `<tr data-view="goal:${esc(goal.measure)}">
        <td>${esc(goal.measure)}</td>
        <td>${goal.target}</td>
        <td>${goal.actual}</td>
        <td>${goal.expectedPace.toFixed(2)}</td>
        <td>${goal.remainingGap.toFixed(2)}</td>
        <td>${goal.projectedFinish.toFixed(2)}</td>
        <td data-band="${esc(pace.band)}">${esc(pace.band)}</td>
      </tr>`;
    })
    .join("");
  const calls = snapshot.callClass.counts;
  return `<p class="quiet">Branch ${esc(snapshot.mission.branchId)} · day ${esc(snapshot.mission.day)} · clock ${esc(snapshot.mission.clock)}</p>
    <p class="why" data-booking="${esc(snapshot.bookingBlock)}"><strong>${esc(snapshot.bookingReceipt.headline)}</strong> ${esc(snapshot.bookingReceipt.why)}</p>
    ${bars}
    <h3 class="subhead">Callback and warranty</h3>
    <p>Callback calls <strong>${calls.callback}</strong>. Warranty calls <strong>${calls.warranty}</strong>. Not classified <strong>${calls.notClassified}</strong>.</p>
    <p class="quiet">${esc(snapshot.callClass.note)}</p>
    <p class="quiet">Per-call reasons and the callbacks, warranty, and not-classified filters are on the calls panel. Counts here stay the full desk.</p>
    <div class="table-scroll"><table>
      <thead><tr><th>Measure</th><th>Target</th><th>Actual</th><th>Expected pace</th><th>Gap</th><th>Projected</th><th>Band</th></tr></thead>
      <tbody>${goalRows}</tbody>
    </table></div>`;
}

function filterHref(filter: CallDeskFilter): string {
  return filter === "all" ? "?" : `?calls=${filter}`;
}

export function renderCalls(snapshot: OperatorSnapshot): string {
  const filters: CallDeskFilter[] = ["all", "callback", "warranty", "not-classified"];
  const nav = filters
    .map((filter) => {
      const current = snapshot.callFilter.value === filter ? ` aria-current="page"` : "";
      return `<a href="${filterHref(filter)}" data-filter="${filter}"${current}>${esc(callFilterLabel(filter))}</a>`;
    })
    .join("");
  const rows = snapshot.visibleCalls
    .map(
      (row) => `<tr data-callback="${esc(row.callback)}" data-warranty="${esc(row.warranty)}" data-classified="${row.notClassified ? "no" : "yes"}">
        <td>${esc(row.id)}</td>
        <td>${esc(row.lane ?? "unnamed")}</td>
        <td>${esc(row.day)}</td>
        <td>${esc(row.technicianName ?? "—")}</td>
        <td>${esc(row.callback)}</td>
        <td>${esc(row.warranty)}</td>
        <td>${esc(row.reason)}</td>
      </tr>`
    )
    .join("");
  return `<nav class="filters" aria-label="Call filters">${nav}</nav>
    <p class="quiet">${esc(snapshot.callFilter.label)}. Showing ${snapshot.callFilter.shown} of ${snapshot.callFilter.total}. Counts on the mission board stay the full desk. Unknown is not a callback and is not warranty-covered.</p>
    <div class="table-scroll"><table>
      <thead><tr><th>Call</th><th>Lane</th><th>Day</th><th>Tech</th><th>Callback</th><th>Warranty</th><th>Reason</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7">No rows in this filter. The export was not relabeled.</td></tr>`}</tbody>
    </table></div>
    <div class="property-cards">
      ${snapshot.propertyCards
        .filter((card) => snapshot.visibleCalls.some((call) => call.id === card.jobId))
        .map((card) => renderPropertyCard(card))
        .join("")}
    </div>`;
}

export function renderCallbackWeek(snapshot: OperatorSnapshot): string {
  const week = snapshot.callbackWeek;
  const rows = week.lanes
    .map((lane) => {
      const fraction = lane.callbackRate.calls === 0 ? "—" : `${lane.callbacks}/${lane.calls}`;
      return `<tr>
        <td>${esc(lane.lane)}</td>
        <td>${lane.calls}</td>
        <td>${lane.callbacks}</td>
        <td>${esc(fraction)}</td>
        <td>${lane.warranty}</td>
        <td>${lane.notClassified}</td>
      </tr>`;
    })
    .join("");
  return `<p class="quiet">${esc(week.weekStart)} through ${esc(week.weekEnd)}. <a href="/api/calls/week.json">Week JSON</a></p>
    <p>${esc(week.note)}</p>
    <div class="table-scroll"><table>
      <thead><tr><th>Lane</th><th>Calls</th><th>Callbacks</th><th>Rate</th><th>Warranty</th><th>Not classified</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6">No calls in this week.</td></tr>`}</tbody>
    </table></div>`;
}

export function renderHuddle(snapshot: OperatorSnapshot): string {
  const cards = snapshot.huddle.techs
    .map((tech) => {
      const slots = tech.capacity.slots;
      const bookedWidth = slots && slots > 0 ? Math.min(100, (tech.capacity.booked / slots) * 100) : 0;
      const bar =
        slots == null
          ? `<p class="quiet">Open slots blank.</p>`
          : `<div class="pace" role="img" aria-label="${esc(tech.name)} booked ${tech.capacity.booked} of ${slots} slots">
              <div class="pace-track"><div class="pace-actual" style="width:${bookedWidth.toFixed(1)}%"></div></div>
              <p class="quiet">Bar is booked on the mission day against known slots.</p>
            </div>`;
      const openLabel = tech.capacity.open == null ? "blank" : String(tech.capacity.open);
      return `<article class="goal" data-tech="${esc(tech.id)}" data-view="tech:${esc(tech.id)}">
        <header><h3>${esc(tech.name)}</h3><span>${esc(tech.lane ?? "lane unnamed")} · open ${tech.openJobs} · late ${tech.lateRisk}</span></header>
        ${bar}
        <p class="why">${esc(tech.lateRiskWhy)}</p>
        <p>Callback share <strong>${esc(tech.callbackShare)}</strong>. Warranty share <strong>${esc(tech.warrantyShare)}</strong>. Capacity booked ${tech.capacity.booked}, open ${esc(openLabel)}.</p>
        <p>Training needed <strong>${esc(tech.trainingNeeded.severity)}</strong>.</p>
        <p class="why">${esc(tech.trainingNeeded.reason)}</p>
        <p class="why">${esc(tech.callbackShareWhy)}</p>
        <p class="why">${esc(tech.warrantyShareWhy)}</p>
        <p class="quiet">${esc(tech.capacity.why)}</p>
      </article>`;
    })
    .join("");
  return `<p class="quiet">${esc(snapshot.huddle.note)}</p>
    <p class="quiet"><a href="/api/huddle">Print huddle</a> · <a href="/api/huddle.json">Huddle JSON</a></p>
    ${cards || `<p class="quiet">No technicians on this desk.</p>`}`;
}

export function renderTech(snapshot: OperatorSnapshot): string {
  const trust = snapshot.scores.find((score) => score.id === "evidence-trust")?.value ?? "n/a";
  const rows: [string, string][] = [
    ["Data", snapshot.dataLabel],
    ["Verification", "UNVERIFIED"],
    ["Evidence trust", trust],
    ["Booking block", snapshot.bookingBlock],
    ["Booking why", snapshot.bookingReceipt.headline],
    ["Callback calls", String(snapshot.metrics.callbackCalls)],
    ["Warranty calls", String(snapshot.metrics.warrantyCalls)],
    ["Not classified", String(snapshot.metrics.callsNotClassified)],
    ["Tracking", `${snapshot.tracking.transport} · ${snapshot.tracking.intervalMs}ms`],
    ["Receipt lines", String(snapshot.receiptDigest.lines)],
    ["Writes", "false"],
    ["live_backends", snapshot.live_backends ? "true" : "false"],
    ["pilot_started", snapshot.pilot_started ? "true" : "false"]
  ];
  return `<dl class="tech">${rows
    .map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
    .join("")}</dl>
    <p class="quiet">${esc(snapshot.tracking.source)}</p>`;
}

export function renderLanes(snapshot: OperatorSnapshot): string {
  const cards = snapshot.lanes
    .map((lane) => {
      const total = lane.booked + (lane.open ?? 0);
      const showSlots = lane.kind === "capacity" && lane.open != null && total > 0 && total <= 24;
      const slots = showSlots
        ? `<div class="slots" aria-hidden="true">${Array.from({ length: total }, (_, index) => `<i class="slot ${index < lane.booked ? "booked" : "open"}"></i>`).join("")}</div>`
        : "";
      const openLabel = lane.open == null ? "open blank" : `${lane.open} open`;
      return `<article class="lane" data-kind="${esc(lane.kind)}" data-lane="${esc(lane.id)}" data-geo="false" data-view="lane:${esc(lane.id)}">
        <header><h3>${esc(lane.label)}</h3><span>${lane.booked} booked · ${openLabel}</span></header>
        ${slots}
        <p>${esc(lane.note)}</p>
      </article>`;
    })
    .join("");
  const tradeNote = snapshot.lanes.some((lane) => lane.kind === "trade")
    ? ""
    : `<p class="quiet">No trade token is on this series. A map is not drawn.</p>`;
  return `<p class="quiet">${esc(snapshot.map.reason)}</p>${cards}${tradeNote}`;
}

export function renderFulfillment(snapshot: OperatorSnapshot): string {
  const steps = snapshot.fulfillment.steps
    .map(
      (step) =>
        `<li class="${step.reached ? "on" : "off"}"><span>${esc(step.step)}</span></li>`
    )
    .join("");
  const note = snapshot.fulfillment.countNote;
  const stockRows = snapshot.stock.lines
    .map((line) => {
      const place = line.location === "ON_VAN" ? line.vanId ?? "van" : line.placeId ?? "place";
      return `<tr><td>${esc(line.sku)}</td><td>${esc(line.location)}</td><td>${esc(place)}</td><td>${line.quantity}</td></tr>`;
    })
    .join("");
  const request = snapshot.stock.sampleRequest
    ? `<p>Count-backed request: ${esc(snapshot.stock.sampleRequest.sku)} short ${snapshot.stock.sampleRequest.quantity} from ${esc(snapshot.stock.sampleRequest.location)}. On-van ${snapshot.stock.sampleRequest.onVan}. Warehouse ${snapshot.stock.sampleRequest.warehouse}.</p>`
    : "";
  return `<p class="quiet">${esc(note)}</p>
    <p class="quiet">Stock source ${esc(snapshot.stock.source)}. hosted inventory false. <a href="/api/stock">Stock JSON</a></p>
    <div class="table-scroll"><table>
      <thead><tr><th>SKU</th><th>Location</th><th>Place</th><th>Count</th></tr></thead>
      <tbody>${stockRows || `<tr><td colspan="4">No counts on this desk.</td></tr>`}</tbody>
    </table></div>
    ${request}
    <ol class="rail">${steps}</ol>`;
}

export function renderPartCosts(snapshot: OperatorSnapshot): string {
  const rows = snapshot.partCosts.lines
    .map(
      (line) => `<tr>
        <td>${esc(line.sku)}</td>
        <td>${line.currentCost}</td>
        <td>${line.lastCost}</td>
        <td>${line.adaptedCost}</td>
        <td>${line.marketWeight}</td>
        <td>${line.weakened ? "weakened" : "supported"}</td>
      </tr>`
    )
    .join("");
  const totals =
    snapshot.partCosts.adaptedParts == null
      ? ""
      : `<p>Adapted parts ${snapshot.partCosts.adaptedParts}. Current parts ${snapshot.partCosts.currentParts}. Last parts ${snapshot.partCosts.lastParts}. Not a skill score.</p>`;
  return `<p class="quiet">${esc(snapshot.partCosts.note)}</p>
    <p class="quiet">Subordinate to a human. Auto-applied false. Source ${esc(snapshot.partCosts.source)}. Job sell prices are on the AZTrades panel. This board stays current, last, and adapted cost. It is not a skill score and not a supplier order.</p>
    <p class="quiet">${esc(snapshot.jobPrices.note)}</p>
    ${totals}
    <div class="table-scroll"><table>
      <thead><tr><th>SKU</th><th>Current</th><th>Last</th><th>Adapted</th><th>Market weight</th><th>Evidence</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6">No part-cost lines.</td></tr>`}</tbody>
    </table></div>`;
}

export function renderBehavior(snapshot: OperatorSnapshot): string {
  const row = (flag: OperatorSnapshot["behavior"]["positive"][number]) =>
    `<li><strong>${esc(flag.polarity)}</strong> ${esc(flag.source)} · ${esc(flag.kind)} · ${esc(flag.fromRole)} → ${esc(flag.toRole)}. ${esc(flag.summary)}</li>`;
  const positive = snapshot.behavior.positive.map(row).join("");
  const negative = snapshot.behavior.negative.map(row).join("");
  return `<p>${esc(snapshot.behavior.note)}</p>
    <p class="quiet">Source ${esc(snapshot.behavior.source)}. systemBeforeBlame true. Last person blamed by default: false.</p>
    <h3>Good</h3>
    <ul>${positive || "<li>No good-handoff flags on this desk.</li>"}</ul>
    <h3>Bad coordination</h3>
    <ul>${negative || "<li>No bad-coordination flags on this desk.</li>"}</ul>`;
}

function numOrUnknown(value: number | null, digits = 2): string {
  if (value == null) return "unknown";
  return value.toFixed(digits);
}

function moneyOrBlank(value: number | null): string {
  if (value == null) return "—";
  return value.toFixed(2);
}

function rateOrBlank(value: number | null): string {
  if (value == null) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

export function renderDrive(snapshot: OperatorSnapshot): string {
  const drive = snapshot.drive;
  const rows = drive.techs
    .map(
      (tech) => `<tr data-view="tech:${esc(tech.technicianId)}">
        <td>${esc(tech.technicianName ?? tech.technicianId)}</td>
        <td>${numOrUnknown(tech.miles)}</td>
        <td>${numOrUnknown(tech.driveMinutes)}</td>
        <td>${tech.stops == null ? "unknown" : String(tech.stops)}</td>
        <td>${numOrUnknown(tech.milesPerStop)}</td>
      </tr>`
    )
    .join("");
  return `<p class="quiet">${esc(drive.note)}</p>
    <p class="quiet">Source ${esc(drive.source)}. live telematics false. telematics vendor false. GPS trace false.</p>
    <p>Miles driven <strong>${numOrUnknown(drive.totalMiles)}</strong>. Miles per stop <strong>${numOrUnknown(drive.milesPerStop)}</strong>. Minutes per stop <strong>${numOrUnknown(drive.minutesPerStop)}</strong>. Miles per completed job <strong>${numOrUnknown(drive.milesPerCompletedJob)}</strong>.</p>
    <h3>Drive time runs long</h3>
    ${renderDriveLongAlerts(snapshot.fieldShell.driveAlerts)}
    ${milesChart(drive.days)}
    <p class="quiet"><a href="/api/drive">Drive JSON</a></p>
    <div class="table-scroll"><table>
      <thead><tr><th>Tech</th><th>Miles</th><th>Drive minutes</th><th>Stops</th><th>Miles per stop</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5">No miles on this desk.</td></tr>`}</tbody>
    </table></div>`;
}

function frictionLookup(rows: OperatorSnapshot["friction"]["employees"], id: string): { rate: string; rank: string } {
  const row = rows.find((item) => item.id === id);
  if (!row || row.frictionRate == null || row.frictionRank == null) return { rate: "unknown", rank: "unknown" };
  return { rate: rateOrBlank(row.frictionRate), rank: String(row.frictionRank) };
}

export function renderPerformance(snapshot: OperatorSnapshot): string {
  const board = snapshot.performance;
  const friction = snapshot.friction;
  const table = (rows: typeof board.employees, frictionRows: typeof friction.employees, nameHeader: string, viewKind: "tech" | "" = "") => {
    const body = rows
      .map((row) => {
        const side = frictionLookup(frictionRows, row.id);
        const view = viewKind ? ` data-view="${viewKind}:${esc(row.id)}"` : "";
        return `<tr${view}>
          <td>${row.rank}</td>
          <td>${esc(row.label)}</td>
          <td>${moneyOrBlank(row.avgTicket)}</td>
          <td>${rateOrBlank(row.recallRate)}</td>
          <td>${moneyOrBlank(row.averageSold)}</td>
          <td>${moneyOrBlank(row.currentRevenue)}</td>
          <td>${side.rate}</td>
          <td>${side.rank}</td>
        </tr>`;
      })
      .join("");
    return `<div class="table-scroll"><table>
      <thead><tr><th>Rank</th><th>${esc(nameHeader)}</th><th>Avg ticket</th><th>Recall rate</th><th>Average sold</th><th>Current revenue</th><th>Friction rate</th><th>Friction rank</th></tr></thead>
      <tbody>${body || `<tr><td colspan="8">No rows.</td></tr>`}</tbody>
    </table></div>`;
  };
  const frictionTable = (rows: typeof friction.employees, nameHeader: string, viewKind: "tech" | "" = "") => {
    const body = rows
      .map((row) => {
        const view = viewKind ? ` data-view="${viewKind}:${esc(row.id)}"` : "";
        return `<tr${view}>
          <td>${row.frictionRank == null ? "unknown" : row.frictionRank}</td>
          <td>${esc(row.label)}</td>
          <td>${row.frictionRate == null ? "unknown" : rateOrBlank(row.frictionRate)}</td>
          <td>${row.negativeFlags}</td>
          <td>${row.delayedHandoffs}</td>
          <td>${row.callbacks}</td>
        </tr>`;
      })
      .join("");
    return `<div class="table-scroll"><table>
      <thead><tr><th>Friction rank</th><th>${esc(nameHeader)}</th><th>Friction rate</th><th>Negative flags</th><th>Delayed handoffs</th><th>Callbacks</th></tr></thead>
      <tbody>${body || `<tr><td colspan="6">No rows.</td></tr>`}</tbody>
    </table></div>`;
  };
  return `<p class="quiet">${esc(board.note)}</p>
    <p class="quiet">Source ${esc(board.source)}. company export false. not a skill score. trainingNeeded separate. <a href="/api/performance">Performance JSON</a></p>
    <h3>Employees, best to worst</h3>
    ${rankedBars(
      board.employees.map((row) => ({ label: row.label, value: row.boardOrder })),
      "Employee performance board, best to worst"
    )}
    ${table(board.employees, friction.employees, "Employee", "tech")}
    <h3>Departments, best to worst</h3>
    ${rankedBars(
      board.departments.map((row) => ({ label: row.label, value: row.boardOrder })),
      "Department performance board, best to worst"
    )}
    ${table(board.departments, friction.departments, "Department")}
    <h3>Friction, highest first</h3>
    <p class="quiet">${esc(friction.note)}</p>
    <p class="quiet">Source ${esc(friction.source)}. hosted HR false. Friction rank 1 is the highest known friction. It is not the performance rank. A silent export stays unknown. <a href="/api/friction">Friction JSON</a></p>
    ${frictionTable(friction.employees, "Employee", "tech")}
    ${frictionTable(friction.departments, "Department")}`;
}

export function renderWorkTogether(snapshot: OperatorSnapshot): string {
  const board = snapshot.workTogether;
  const list = (title: string, rows: typeof board.suggestions.service) => {
    const items = rows.map((row) => `<li>${esc(row.text)}</li>`).join("");
    return `<h3>${esc(title)}</h3>${items ? `<ul>${items}</ul>` : `<p class="quiet">No suggestions in this lane.</p>`}`;
  };
  const positive = board.pairs.filter((pair) => pair.polarity === "positive");
  const rows = positive
    .map((pair) => {
      const from = pair.fromPerson?.name ?? pair.fromRole;
      const to = pair.toPerson?.name ?? pair.toRole;
      return `<tr><td>${esc(pair.workKind)}</td><td>${esc(from)}</td><td>${esc(to)}</td><td>${esc(pair.kind)}</td></tr>`;
    })
    .join("");
  return `<p class="quiet">${esc(board.note)}</p>
    <p class="quiet">Source ${esc(board.source)}. hosted HR false. company export false. not a skill score from revenue. trainingNeeded separate. Positive ${board.positiveCount}. Negative ${board.negativeCount}. <a href="/api/work-together">Work together JSON</a></p>
    <h3>Positive collaboration</h3>
    <div class="table-scroll"><table>
      <thead><tr><th>Work</th><th>From</th><th>To</th><th>Kind</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4">No positive collaboration on this desk.</td></tr>`}</tbody>
    </table></div>
    ${list("Service techs, when needed", board.suggestions.service)}
    ${list("Install", board.suggestions.install)}`;
}

export function renderInboundQuality(snapshot: OperatorSnapshot): string {
  const report = snapshot.inboundQuality;
  const volume = countBars(
    report.volumeBySourceKind.map((row) => ({ label: row.sourceKind, value: row.count })),
    "Inbound volume by sourceKind",
    "No ServiceTitan or ProBooks fragments on this machine."
  );
  const distribution = countBars(
    report.scoreDistribution.map((row) => ({ label: row.band, value: row.count })),
    "Quality score distribution",
    "No checklist scores on this machine."
  );
  const defects = countBars(
    report.topDefects.map((row) => ({ label: row.defect, value: row.count })),
    "Top defect classes",
    "No defect flags on this report."
  );
  const rows = report.fragments
    .slice(0, 12)
    .map((row) => {
      const flags = row.flags.length ? row.flags.map((flag) => flag.defect).join(", ") : "none";
      return `<tr><td>${esc(row.sourceKind)}</td><td><code>${esc(row.sourceId)}</code></td><td>${row.score}</td><td>${esc(flags)}</td></tr>`;
    })
    .join("");
  const mean = report.meanScore == null ? "none" : String(report.meanScore);
  return `<p class="quiet">${esc(report.note)}</p>
    <p class="quiet">Source ${esc(report.source)}. Shadow / local. live_backends false. tenant pull false. checklist, not an accuracy percent. write-back requires operator approval; default off.</p>
    <p>Fragments <strong>${report.fragmentCount}</strong>. Mean checklist score <strong>${mean}</strong>.</p>
    <div class="charts">
      <section class="chart-card" data-view="chart:volume"><header><h3>Volume by sourceKind</h3></header>${volume}</section>
      <section class="chart-card" data-view="chart:distribution"><header><h3>Score distribution</h3></header>${distribution}</section>
      <section class="chart-card" data-view="chart:defects"><header><h3>Top defect classes</h3></header>${defects}</section>
    </div>
    <div class="table-scroll"><table>
      <thead><tr><th>Source</th><th>Fragment</th><th>Score</th><th>Flags</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4">No peer fragments on this machine.</td></tr>`}</tbody>
    </table></div>
    <p class="quiet"><a href="/api/inbound-quality">Inbound quality JSON</a> · <a href="/api/inbound-quality.txt">Human report</a>. Files stay at <code>${esc(report.path)}</code>, <code>${esc(report.textPath)}</code>, and <code>${esc(report.auditPath)}</code>.</p>`;
}

export function renderMonitoring(snapshot: OperatorSnapshot): string {
  const board = snapshot.monitoring;
  const map = positionMap(
    board.positions.pins.map((pin) => ({
      label: pin.kind === "truck" ? `${pin.technicianName ?? pin.technicianId} · truck` : (pin.technicianName ?? pin.technicianId),
      lat: pin.lat,
      lng: pin.lng
    }))
  );
  const cards = (rows: { id: string; label: string; value: string; note?: string }[]) =>
    rows
      .map(
        (card) => `<article class="metric" data-kpi="${esc(card.id)}" data-view="kpi:${esc(card.id)}">
          <span>${esc(card.label)}</span>
          <strong>${esc(card.value)}</strong>
          ${card.note ? `<p class="quiet">${esc(card.note)}</p>` : ""}
        </article>`
      )
      .join("");
  const tech = board.techCards
    .map(
      (card) => `<article class="score" data-tech="${esc(card.id)}" data-view="tech:${esc(card.id)}">
        <span>Rank ${card.rank}</span>
        <strong>${esc(card.name)}</strong>
        <p>Avg ticket ${esc(card.avgTicket)}</p>
        <p class="quiet">Recall ${esc(card.recall)} · Friction ${esc(card.friction)}</p>
      </article>`
    )
    .join("");
  const columns = board.columns
    .map((column) => {
      const jobs = column.calls
        .map(
          (call) => `<article class="job-card">
            <strong>${esc(call.id)}</strong>
            <span>${esc(call.lane ?? "Lane open")} · ${esc(call.technicianName ?? call.technicianId ?? "Unassigned")}</span>
            <span>${esc(call.status ?? "status open")} · ${esc(call.day)}</span>
          </article>`
        )
        .join("");
      return `<section class="call-col" data-column="${esc(column.id)}" data-view="column:${esc(column.id)}">
        <h3>${esc(column.label)} <span>${column.calls.length}</span></h3>
        ${jobs || `<p class="quiet">None on this board.</p>`}
      </section>`;
    })
    .join("");
  const quality = countBars(
    snapshot.inboundQuality.scoreDistribution.map((row) => ({ label: row.band, value: row.count })),
    "Inbound quality bands",
    "No checklist scores on this machine."
  );
  const tickets = rankedBars(
    snapshot.performance.employees.slice(0, 5).map((row) => ({ label: row.label, value: row.avgTicket ?? 0 })),
    "Average ticket"
  );
  const friction = rankedBars(
    [...snapshot.friction.employees]
      .filter((row) => row.frictionRate != null && row.frictionRank != null)
      .sort((a, b) => (a.frictionRank ?? 99) - (b.frictionRank ?? 99))
      .slice(0, 5)
      .map((row) => ({ label: row.label, value: Math.round((row.frictionRate ?? 0) * 100) })),
    "Friction"
  );
  const time = board.timeTracking;
  const timeCards = time.cards
    .map((card) => {
      const remaining = card.estimatedRemainingMinutes == null ? "unknown" : `${card.estimatedRemainingMinutes} min`;
      const job = card.jobId ? `${card.jobLabel ?? card.jobId}${card.trade ? ` · ${card.trade}` : ""}` : "No current call";
      return `<article class="score time-card" data-tech="${esc(card.technicianId)}" data-view="tech:${esc(card.technicianId)}" data-status="${esc(card.status)}">
        <span>${esc(card.status)}</span>
        <strong>${esc(card.technicianName ?? card.technicianId)}</strong>
        <p>${esc(job)}</p>
        <p>Elapsed ${card.elapsedMinutes} min · Remaining ${esc(remaining)}</p>
        <p class="quiet">Clocked ${card.clockedMinutes} · Travel ${card.travelMinutes} · Idle ${card.idleMinutes}</p>
      </article>`;
    })
    .join("");
  const coverage = board.coverage;
  const shapes = coverageMap({
    features: coverage.features
      .filter((feature) => coverage.layers[feature.layer])
      .map((feature) => ({
        id: feature.id,
        name: feature.name,
        layer: feature.layer,
        kind: feature.kind,
        coordinates: feature.coordinates
      })),
    pins: coverage.layers.zipcodes || coverage.layers.counties || coverage.layers.cities || coverage.layers.roads
      ? board.positions.pins.map((pin) => ({
          label: pin.technicianName ?? pin.technicianId,
          lat: pin.lat,
          lng: pin.lng
        }))
      : []
  });
  const switches = (["zipcodes", "counties", "cities", "roads"] as const)
    .map((layer) => {
      const row = coverage.breakdowns.find((item) => item.layer === layer);
      const checked = coverage.layers[layer] ? " checked" : "";
      return `<label><input type="checkbox" data-coverage-layer="${layer}"${checked}> ${esc(row?.label ?? layer)}</label>`;
    })
    .join("");
  const breakdownRows = coverage.breakdowns
    .map(
      (row) => `<tr data-coverage="${esc(row.layer)}" data-enabled="${row.enabled ? "true" : "false"}">
        <td>${esc(row.label)}</td>
        <td>${row.enabled ? "on" : "off"}</td>
        <td>${row.features}</td>
        <td>${row.jobs}</td>
        <td>${row.techs}</td>
      </tr>`
    )
    .join("");
  const right = board.rightTech;
  const suggestions = right.suggestions
    .map(
      (row) => `<li data-tech="${esc(row.technicianId)}" data-view="tech:${esc(row.technicianId)}" data-rank="${row.rank}">
        <strong>${row.rank}. ${esc(row.technicianName)}</strong>
        <p>${row.reasons.map((reason) => esc(reason)).join(" ")}</p>
      </li>`
    )
    .join("");
  const jobLine = right.job
    ? `${right.job.id}${right.job.trade ? ` · ${right.job.trade}` : ""}${right.job.label ? ` · ${right.job.label}` : ""}`
    : "No open job";
  return `<p>${esc(board.humanAuthorityRule)}</p>
    <p class="quiet">${esc(board.note)} Monitoring only. refused: ${esc(board.refused)}. ServiceTitan write false. ProBooks write false. live_backends false.</p>
    <div class="monitor-top">
      <section data-view="chart:positions">
        <h3>Positions</h3>
        <p class="quiet">${esc(board.positions.note)}</p>
        ${map}
      </section>
      <section>
        <h3>Drive</h3>
        <div class="kpis">${cards(board.driveCards)}</div>
      </section>
    </div>
    <section data-view="chart:time">
      <h3 class="subhead">Time</h3>
      <p class="quiet">${esc(time.note)}</p>
      <div class="time-cards">${timeCards || `<p class="quiet">No local time cards. Elapsed time is not invented.</p>`}</div>
    </section>
    <section data-view="chart:coverage">
      <h3 class="subhead">Coverage</h3>
      <p class="quiet">${esc(coverage.note)} Address map stays undrawn. Not a live map tile.</p>
      <div class="layer-switches">${switches}</div>
      ${shapes}
      <div class="table-scroll"><table>
        <thead><tr><th>Layer</th><th>Switch</th><th>Places</th><th>Jobs</th><th>Techs</th></tr></thead>
        <tbody>${breakdownRows}</tbody>
      </table></div>
    </section>
    <h3 class="subhead">Tech scores</h3>
    <div class="tech-cards">${tech || `<p class="quiet">No ranked techs on this desk.</p>`}</div>
    <h3 class="subhead">Call board</h3>
    <div class="call-board">${columns}</div>
    <section data-view="chart:right-tech">
      <h3 class="subhead">Right tech</h3>
      <p class="quiet">${esc(right.humanAuthorityRule)} ${esc(right.note)}</p>
      <p>Job <strong>${esc(jobLine)}</strong>. Suggestions only. auto-dispatch false. write-back refused.</p>
      <ol class="suggest">${suggestions || `<li>No suggestion on this desk.</li>`}</ol>
    </section>
    <h3 class="subhead">Today</h3>
    <div class="kpis">${cards(board.kpis)}</div>
    <div class="charts">
      <section class="chart-card" data-view="chart:miles"><header><h3>Miles</h3></header>${milesChart(snapshot.drive.days)}</section>
      <section class="chart-card" data-view="chart:quality"><header><h3>Inbound quality</h3><p>Checklist bands. Not an accuracy percent.</p></header>${quality}</section>
      <section class="chart-card" data-view="chart:ticket"><header><h3>Avg ticket</h3></header>${tickets}</section>
      <section class="chart-card" data-view="chart:friction"><header><h3>Friction</h3></header>${friction}</section>
      <section class="chart-card" data-view="chart:clocked"><header><h3>Clocked</h3><p>Minutes on the local time cards.</p></header>${countBars(
        time.cards.map((card) => ({ label: card.technicianName ?? card.technicianId, value: card.clockedMinutes })),
        "Clocked minutes",
        "No local time cards."
      )}</section>
    </div>
    <p class="quiet"><a href="/api/monitoring">Monitoring JSON</a> · <a href="/api/time-tracking">Time JSON</a> · <a href="/api/coverage">Coverage JSON</a> · <a href="/api/right-tech">Right tech JSON</a>. Pins, time cards, and coverage refresh when the local file changes. Not a live GPS feed.</p>`;
}

export function renderOptionCStartGate(snapshot: OperatorSnapshot): string {
  const gate = snapshot.optionCStartGate;
  const items = gate.gates
    .map(
      (item) => `<li>
        <span class="gate-state">${esc(item.state)}</span>
        <h3>${esc(item.label)}</h3>
        <p>${esc(item.detail)}</p>
      </li>`
    )
    .join("");
  return `<p class="quiet">${esc(gate.claim)}</p>
    <p class="quiet">option C ${esc(gate.optionC)}. pilot ${esc(gate.pilot)}. pilot_started ${gate.pilot_started ? "true" : "false"}. pilot may start ${gate.pilotMayStart ? "true" : "false"}. option D ${esc(gate.optionD)}. cutover false. live_backends ${snapshot.live_backends ? "true" : "false"}. Pages ${esc(gate.pages)}.</p>
    <ul class="gates">${items}</ul>
    <p class="quiet"><a href="/api/option-c-start-gate">Start-gate JSON</a>. This panel does not start a pilot.</p>`;
}

export function renderInbound(snapshot: OperatorSnapshot): string {
  if (!snapshot.inbound.length && !snapshot.refused.length) {
    return `<p class="quiet">Inbound folders are empty. Drop a JSON or CSV export into data/inbound/servicetitan, data/inbound/probooks, or data/inbound/trades-app.</p>`;
  }
  const rows = snapshot.inbound
    .map((row) => {
      const hash = row.sampleHashes[0] ? `${row.sampleHashes[0].slice(0, 12)}…` : "—";
      return `<tr>
        <td>${esc(row.file)}</td>
        <td>${esc(row.peerClass)}</td>
        <td>${esc(row.profileId)}</td>
        <td>${esc(row.vendorHint)}</td>
        <td>${row.records}</td>
        <td>${esc(row.verificationStatus)}</td>
        <td><code>${esc(hash)}</code></td>
      </tr>`;
    })
    .join("");
  const refused = snapshot.refused
    .map((row) => `<li><code>${esc(row.file)}</code> ${esc(row.code)}</li>`)
    .join("");
  return `${rows ? `<div class="table-scroll"><table><thead><tr><th>File</th><th>Peer</th><th>Profile</th><th>Vendor</th><th>Rows</th><th>Verification</th><th>Hash</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}
    ${refused ? `<ul class="refused">${refused}</ul>` : ""}`;
}

const DESK_BOARDS: [string, string][] = [
  ["monitoring-board", "Monitoring"],
  ["mission-board", "Mission"],
  ["tech-board", "Tech"],
  ["calls-board", "Calls"],
  ["huddle-board", "Huddle"],
  ["callback-week-board", "Week"],
  ["metrics", "Metrics"],
  ["charts", "Charts"],
  ["lanes-board", "Lanes"],
  ["scores-board", "Scores"],
  ["alerts-board", "Alerts"],
  ["drive-board", "Drive"],
  ["performance-board", "Performance"],
  ["work-together-board", "Together"],
  ["part-cost-board", "Parts"],
  ["behavior-board", "Behavior"],
  ["fulfillment-board", "Trucks"],
  ["inbound-board", "Inbound"],
  ["inbound-quality-board", "Quality"],
  ["option-c-board", "Start gate"],
  ["aztrades", "AZTrades"]
];

const DESK_CHARTS: [string, string][] = [
  ["jobs", "Jobs and completions"],
  ["capacity", "Capacity"],
  ["positions", "Positions"],
  ["miles", "Miles"],
  ["quality", "Inbound quality bands"],
  ["ticket", "Average ticket"],
  ["friction", "Friction"],
  ["clocked", "Clocked minutes"],
  ["time", "Time cards"],
  ["coverage", "Coverage map"],
  ["right-tech", "Right tech"],
  ["volume", "Volume by source"],
  ["distribution", "Score distribution"],
  ["defects", "Defect classes"]
];

const DESK_ALERT_RULES = ["capacity", "late-jobs", "trust-band", "booking-block", "verification-stall"];

function viewBox(id: string, label: string): string {
  return `<label><input type="checkbox" data-toggle="${esc(id)}" checked> ${esc(label)}</label>`;
}

function viewSet(legend: string, boxes: string): string {
  if (!boxes) return "";
  return `<fieldset class="view-set"><legend>${esc(legend)}</legend>${boxes}</fieldset>`;
}

function uniquePairs(rows: { id: string; label: string }[]): { id: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const row of rows) {
    if (!row.id || seen.has(row.id)) continue;
    seen.set(row.id, row.label);
  }
  return [...seen.entries()]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function renderDeskViewPanel(snapshot: OperatorSnapshot): string {
  const techs = uniquePairs([
    ...snapshot.huddle.techs.map((tech) => ({ id: tech.id, label: tech.name })),
    ...snapshot.performance.employees.map((row) => ({ id: row.id, label: row.label })),
    ...snapshot.monitoring.techCards.map((card) => ({ id: card.id, label: card.name })),
    ...snapshot.drive.techs.map((tech) => ({ id: tech.technicianId, label: tech.technicianName ?? tech.technicianId })),
    ...snapshot.friction.employees.map((row) => ({ id: row.id, label: row.label }))
  ]);
  const kpis = uniquePairs([
    ...snapshot.monitoring.driveCards.map((card) => ({ id: card.id, label: card.label })),
    ...snapshot.monitoring.kpis.map((card) => ({ id: card.id, label: card.label }))
  ]);
  const rules = uniquePairs([
    ...DESK_ALERT_RULES.map((rule) => ({ id: rule, label: rule })),
    ...snapshot.ruleAlerts.map((alert) => ({ id: alert.rule, label: alert.rule })),
    ...snapshot.alertHistory.map((alert) => ({ id: alert.rule, label: alert.rule }))
  ]);
  const goals = uniquePairs(snapshot.mission.goals.map((goal) => ({ id: goal.measure, label: goal.measure })));
  const columns = snapshot.monitoring.columns.map((column) => viewBox(`column:${column.id}`, column.label)).join("");
  return `<details class="view-panel" id="desk-view" open>
    <summary>Show on this desk</summary>
    <p class="quiet">Each box starts on. A choice stays in this browser and survives refresh. It is not sent off this machine. live_backends stays false.</p>
    <div class="view-groups">
      ${viewSet("Metrics", METRIC_CARDS.map(([id, label]) => viewBox(`metric:${id}`, label)).join(""))}
      ${viewSet("KPIs", kpis.map((row) => viewBox(`kpi:${row.id}`, row.label)).join(""))}
      ${viewSet("Techs", techs.map((row) => viewBox(`tech:${row.id}`, row.label)).join(""))}
      ${viewSet("Scores", snapshot.scores.map((score) => viewBox(`score:${score.id}`, score.label)).join(""))}
      ${viewSet("Charts", DESK_CHARTS.map(([id, label]) => viewBox(`chart:${id}`, label)).join(""))}
      ${viewSet("Lanes", snapshot.lanes.map((lane) => viewBox(`lane:${lane.id}`, lane.label)).join(""))}
      ${viewSet("Alerts", rules.map((row) => viewBox(`alert:${row.id}`, row.label)).join(""))}
      ${viewSet("Call columns", columns)}
      ${viewSet("Mission measures", goals.map((row) => viewBox(`goal:${row.id}`, row.label)).join(""))}
      ${viewSet("Boards", DESK_BOARDS.map(([id, label]) => viewBox(`section:${id}`, label)).join(""))}
    </div>
  </details>`;
}

const DESK_STYLES = `
    :root, html[data-theme="dark"] {
      --bg: #10130f;
      --bg-raised: #1a1e17;
      --bg-inset: #0c0e0b;
      --ink: #f3eee4;
      --muted: #b1a89a;
      --line: #34392f;
      --accent: #d48945;
      --good: #9bc56f;
      --watch: #e0bc62;
      --hold: #e08b74;
      --banner: #231c16;
      --banner-watch: #2a2416;
      --banner-hold: #2c1b17;
      --display: "Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif;
      --sans: "Avenir Next", "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif;
      --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      color-scheme: dark;
    }
    html[data-theme="light"] {
      --bg: #f3eee4;
      --bg-raised: #fffdf8;
      --bg-inset: #e7e0d2;
      --ink: #1c1914;
      --muted: #5c564c;
      --line: #ddd4c4;
      --accent: #9a5420;
      --good: #3d6a32;
      --watch: #8a6410;
      --hold: #8d3b2a;
      --banner: #fff8ef;
      --banner-watch: #f8f1dc;
      --banner-hold: #f8e7e1;
      color-scheme: light;
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    body {
      margin: 0;
      background:
        radial-gradient(880px 380px at 0% -8%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 58%),
        var(--bg);
      color: var(--ink);
      font-family: var(--sans);
      line-height: 1.5;
    }
    .skip {
      position: absolute;
      left: 0.8rem;
      top: -3rem;
      background: var(--bg-raised);
      color: var(--ink);
      padding: 0.35rem 0.7rem;
      border-radius: 8px;
    }
    .skip:focus { top: max(0.6rem, env(safe-area-inset-top)); z-index: 8; }
    .wrap {
      max-width: 1180px;
      margin: 0 auto;
      padding:
        max(1.5rem, env(safe-area-inset-top))
        max(1.15rem, env(safe-area-inset-right))
        max(3.2rem, calc(2rem + env(safe-area-inset-bottom)))
        max(1.15rem, env(safe-area-inset-left));
    }
    header.top { display: flex; justify-content: space-between; gap: 1.2rem; align-items: flex-start; flex-wrap: wrap; }
    .quiet { color: var(--muted); font-size: 0.85rem; }
    .table-scroll { overflow-x: auto; margin: 0.6rem 0; }
    .table-scroll table { border-collapse: collapse; width: 100%; font-size: 0.85rem; }
    .table-scroll th, .table-scroll td { border-bottom: 1px solid var(--line); padding: 0.3rem 0.5rem; text-align: left; vertical-align: top; }
    .table-scroll tr[data-exceeds="true"] td, .table-scroll tr[data-short="true"] td, .table-scroll tr[data-blocking="true"] td:last-child { color: var(--hold); }
    .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: 0.8rem; }
    .module-alerts { list-style: none; padding: 0; margin: 0.5rem 0; }
    .module-alerts li { border-left: 3px solid var(--watch); padding: 0.2rem 0.6rem; margin: 0.25rem 0; }
    .module-alerts li[data-severity="hold"] { border-left-color: var(--hold); }
    .kicker { letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); font-size: 0.72rem; margin: 0; }
    h1 { font-family: var(--display); font-weight: 500; font-size: clamp(2rem, 4vw, 3rem); margin: 0.15rem 0 0; line-height: 1.02; letter-spacing: -0.02em; }
    h2 { font-family: var(--display); font-weight: 500; font-size: 1.35rem; margin: 0; letter-spacing: -0.02em; }
    .panel > h2 { padding-bottom: 0.45rem; margin-bottom: 0.7rem; border-bottom: 1px solid var(--line); }
    .lift { margin-top: 1.05rem; }
    h3 { margin: 0.15rem 0; font-size: 1rem; font-weight: 600; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.45rem; align-items: center; justify-content: flex-end; }
    .text-btn, button.ack, button {
      appearance: none;
      background: var(--bg-raised);
      color: var(--ink);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 0.45rem 0.9rem;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font: inherit;
      font-size: 0.82rem;
      text-decoration: none;
      cursor: pointer;
      touch-action: manipulation;
    }
    .text-btn:hover, button.ack:hover, .text-btn:focus-visible, button.ack:focus-visible, button:focus-visible { border-color: var(--accent); }
    .live { display: flex; align-items: center; gap: 0.45rem; color: var(--muted); font-family: var(--mono); font-size: 0.78rem; margin: 0; }
    .dot { width: 0.55rem; height: 0.55rem; border-radius: 99px; background: var(--good); box-shadow: 0 0 0 0 color-mix(in srgb, var(--good) 70%, transparent); animation: pulse 2s infinite; }
    @keyframes pulse { 70% { box-shadow: 0 0 0 8px transparent; } }
    .chips { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 1rem 0 0.85rem; max-width: 100%; }
    .chip { border: 1px solid var(--line); background: color-mix(in srgb, var(--bg-raised) 70%, transparent); border-radius: 999px; padding: 0.18rem 0.65rem; color: var(--muted); font-size: 0.75rem; letter-spacing: 0.01em; max-width: 100%; }
    .domain-nav {
      position: sticky;
      top: env(safe-area-inset-top, 0px);
      z-index: 6;
      display: flex;
      gap: 0.4rem;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      -webkit-overflow-scrolling: touch;
      scroll-snap-type: x proximity;
      margin: 0.35rem 0 0.85rem;
      padding: 0.35rem 0;
      background: color-mix(in srgb, var(--bg) 88%, transparent);
      backdrop-filter: blur(10px);
    }
    .domain-nav a {
      flex: 0 0 auto;
      scroll-snap-align: start;
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 0.9rem;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: var(--bg-raised);
      color: var(--muted);
      text-decoration: none;
      font-size: 0.86rem;
      touch-action: manipulation;
    }
    .domain-nav a[aria-current="true"] { color: var(--ink); border-color: var(--accent); }
    .view-panel {
      margin: 0.15rem 0 1rem;
      border: 1px solid var(--line);
      border-radius: 16px;
      background: color-mix(in srgb, var(--bg-raised) 88%, transparent);
      padding: 0.2rem 0.95rem 0.85rem;
    }
    .view-panel > summary {
      min-height: 44px;
      padding: 0.55rem 0.1rem;
      cursor: pointer;
      font-family: var(--display);
      font-size: 1.2rem;
      letter-spacing: -0.02em;
      touch-action: manipulation;
    }
    .view-panel .quiet { margin: 0 0 0.65rem; }
    .view-groups {
      display: grid;
      gap: 0.65rem;
      max-height: min(52vh, 28rem);
      overflow: auto;
      padding-right: 0.15rem;
    }
    .view-set {
      border: 1px solid var(--line);
      border-radius: 14px;
      margin: 0;
      padding: 0.35rem 0.75rem 0.55rem;
      min-width: 0;
    }
    .view-set legend {
      padding: 0 0.35rem;
      color: var(--muted);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 650;
    }
    .view-set label {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      min-height: 44px;
      margin: 0 0.55rem 0 0;
      font-size: 0.9rem;
      cursor: pointer;
    }
    .view-set input[type="checkbox"] {
      width: 1.15rem;
      height: 1.15rem;
      min-height: 1.15rem;
      margin: 0;
      padding: 0;
      accent-color: var(--accent);
      flex: 0 0 auto;
    }
    @media (min-width: 900px) {
      .view-groups { grid-template-columns: 1fr 1fr; }
    }
    .banner-stack { display: grid; gap: 0.55rem; }
    .banner, .rule-banner {
      background: var(--banner);
      border: 1px solid var(--line);
      border-left: 4px solid var(--accent);
      border-radius: 14px;
      padding: 0.9rem 1.05rem;
      margin: 0;
    }
    .rule-banner { display: grid; gap: 0.15rem; }
    .rule-banner.watch { border-left-color: var(--watch); background: var(--banner-watch); }
    .rule-banner.hold { border-left-color: var(--hold); background: var(--banner-hold); }
    .rule-banner strong, .alert span, .history span, .history em {
      font-family: var(--mono);
      font-size: 0.72rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .banner-title { font-weight: 650; }
    .banner-detail, .alert p, .score p, .chart-card p, .quiet, .lane p { color: var(--muted); }
    .why { color: var(--ink); margin: 0.35rem 0 0; }
    .why-row td { color: var(--ink); font-size: 0.86rem; }
    .banner-detail { font-size: 0.92rem; }
    .subhead { margin: 0.95rem 0 0.25rem; font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); font-weight: 650; }
    form {
      display: grid;
      gap: 0.7rem;
      margin: 0.7rem 0 0;
      max-width: 100%;
    }
    label { display: grid; gap: 0.35rem; color: var(--ink); font-size: 0.92rem; }
    input, select, textarea {
      font: inherit;
      font-size: 1rem;
      color: var(--ink);
      background: var(--bg-inset);
      border: 1px solid var(--line);
      border-radius: 12px;
      padding: 0.55rem 0.75rem;
      min-height: 44px;
      width: 100%;
      max-width: 100%;
    }
    textarea { min-height: 7rem; resize: vertical; }
    .filters { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.55rem 0 0.2rem; }
    .filters a {
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 0 0.9rem;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      color: var(--muted);
      text-decoration: none;
      font-size: 0.86rem;
      background: var(--bg);
      touch-action: manipulation;
    }
    .filters a[aria-current="page"] { color: var(--ink); border-color: var(--accent); }
    button.ack { margin-top: 0.5rem; background: transparent; }
    .history { list-style: none; padding: 0; margin: 0; }
    .history li { border-top: 1px solid var(--line); padding: 0.5rem 0; color: var(--muted); font-size: 0.88rem; }
    .history em { font-style: normal; margin-left: 0.35rem; }
    .metrics, .scores, .charts, .lanes { display: grid; gap: 0.8rem; }
    .metrics { grid-template-columns: repeat(4, 1fr); margin: 0.95rem 0; }
    .metric, .score, .chart-card, .panel, .lane {
      background: var(--bg-raised);
      border: 1px solid var(--line);
      border-radius: 16px;
      padding: 0.95rem 1.05rem 1rem;
    }
    .metric span, .score span, .lane header span { color: var(--muted); font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; }
    .metric strong { display: block; font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 1.55rem; margin-top: 0.28rem; letter-spacing: -0.03em; }
    .score strong { display: block; font-family: var(--mono); font-size: 1.05rem; margin-top: 0.28rem; line-height: 1.35; }
    .charts { grid-template-columns: 1.35fr 0.9fr; }
    .chart-card header h2, .panel h2 { margin-bottom: 0.2rem; }
    .chart-card svg { width: 100%; height: auto; display: block; margin-top: 0.55rem; }
    .chart-bg { fill: var(--bg-inset); }
    .grid { stroke: var(--line); stroke-width: 1; }
    .chart-label { fill: var(--muted); font-size: 11px; font-family: var(--mono); }
    .chart-empty { fill: var(--muted); font-size: 14px; font-family: var(--sans); }
    .series-jobs, .bar-jobs, .area-jobs { stroke: var(--accent); }
    .series-done, .bar-open, .area-done { stroke: var(--good); }
    path.series-jobs, path.series-done { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
    path.area-jobs { fill: var(--accent); stroke: none; opacity: 0.16; }
    path.area-done { fill: var(--good); stroke: none; opacity: 0.14; }
    circle.series-jobs, rect.bar-jobs { fill: var(--accent); stroke: none; }
    circle.series-done, rect.bar-open { fill: var(--good); stroke: none; }
    .legend { display: flex; gap: 0.9rem; align-items: center; margin-bottom: 0; }
    .swatch { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 2px; margin-right: 0.28rem; }
    .swatch.jobs { background: var(--accent); }
    .swatch.done { background: var(--good); }
    .board, .split, .charts, .metrics, .monitor-top, .call-board, .kpis, .tech-cards, .lanes { min-width: 0; }
    .metric, .score, .chart-card, .panel, .lane, .job-card { min-width: 0; max-width: 100%; }
    .panel, .metrics, .charts, .board, .split { scroll-margin-top: calc(3.75rem + env(safe-area-inset-top, 0px)); }
    .board, .split { display: grid; gap: 0.8rem; margin-top: 0.8rem; }
    .board { grid-template-columns: 1.25fr 0.75fr; }
    .split { grid-template-columns: 1.05fr 0.95fr; }
    .scores { grid-template-columns: 1fr 1fr; margin-top: 0.7rem; }
    .goal { margin: 0.7rem 0 0.35rem; }
    .goal header { display: flex; justify-content: space-between; gap: 0.6rem; align-items: baseline; flex-wrap: wrap; }
    .goal header span { color: var(--muted); font-family: var(--mono); font-size: 0.75rem; }
    .pace-track { position: relative; height: 0.55rem; border-radius: 999px; background: var(--bg-inset); margin-top: 0.4rem; }
    .pace-actual { height: 100%; border-radius: inherit; background: var(--accent); }
    .pace-expected { position: absolute; top: -3px; width: 2px; height: calc(100% + 6px); background: var(--ink); }
    .tech { display: grid; gap: 0.45rem; margin: 0.75rem 0 0.2rem; }
    .tech div { display: flex; justify-content: space-between; gap: 0.8rem; border-bottom: 1px solid var(--line); padding-bottom: 0.35rem; }
    .tech dt { color: var(--muted); font-size: 0.75rem; letter-spacing: 0.04em; text-transform: uppercase; }
    .tech dd { margin: 0; font-family: var(--mono); font-size: 0.82rem; text-align: right; }
    .lanes { grid-template-columns: 1fr; }
    .lane header { display: flex; justify-content: space-between; gap: 0.6rem; align-items: baseline; }
    .lane header h3 { font-family: var(--display); font-weight: 500; font-size: 1.15rem; }
    .slots { display: flex; flex-wrap: wrap; gap: 0.28rem; margin: 0.55rem 0 0.2rem; }
    .slot { width: 0.78rem; height: 1.2rem; border-radius: 3px; display: block; }
    .slot.booked { background: var(--accent); }
    .slot.open { background: transparent; box-shadow: inset 0 0 0 1.5px var(--good); }
    .alert { border-top: 1px solid var(--line); padding: 0.75rem 0 0.15rem; }
    .alert.info span { color: var(--muted); }
    .alert.watch span { color: var(--watch); }
    .alert.hold span { color: var(--hold); }
    .alert p { margin: 0.25rem 0 0; }
    details.stubs { margin-top: 0.45rem; }
    details.stubs summary { cursor: pointer; color: var(--accent); min-height: 44px; padding: 0.7rem 0; touch-action: manipulation; }
    .stub { margin: 0.45rem 0 0; padding-top: 0.35rem; border-top: 1px dashed var(--line); }
    .stub h4 { margin: 0.15rem 0; font-size: 0.95rem; }
    .gates { list-style: none; padding: 0; margin: 0.4rem 0 0; }
    .monitor-top { display: grid; grid-template-columns: 1.4fr 0.8fr; gap: 0.8rem; margin-top: 0.7rem; }
    .time-cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.6rem; margin-top: 0.7rem; }
    .layer-switches { display: flex; flex-wrap: wrap; gap: 0.4rem 0.9rem; margin: 0.6rem 0; }
    .layer-switches label { min-height: 44px; display: inline-flex; align-items: center; gap: 0.45rem; }
    .layer-switches input { width: 1.15rem; height: 1.15rem; }
    .suggest { list-style: none; padding: 0; margin: 0.6rem 0 0; display: grid; gap: 0.5rem; }
    .suggest li { background: var(--bg-inset); border-radius: 12px; padding: 0.7rem 0.85rem; }
    .kpis, .tech-cards { display: grid; gap: 0.6rem; }
    .kpis { grid-template-columns: repeat(4, 1fr); margin-top: 0.8rem; }
    .tech-cards { grid-template-columns: repeat(5, 1fr); margin-top: 0.7rem; }
    .call-board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.7rem; margin-top: 0.7rem; }
    .call-col h3 { display: flex; justify-content: space-between; gap: 0.6rem; align-items: baseline; }
    .call-col h3 span { font-family: var(--mono); color: var(--muted); font-size: 0.85rem; }
    .job-card { border: 1px solid var(--line); border-radius: 12px; padding: 0.55rem 0.7rem; margin-top: 0.45rem; background: var(--bg); }
    .job-card strong { display: block; font-size: 0.92rem; }
    .job-card span { color: var(--muted); font-size: 0.78rem; }
    .gates li { border-top: 1px solid var(--line); padding: 0.55rem 0; }
    .gate-state { font-family: var(--mono); font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--hold); }
    .table-scroll { overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 0.7rem; }
    th, td { text-align: left; padding: 0.4rem 0.35rem; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { color: var(--muted); font-weight: 650; font-size: 0.72rem; letter-spacing: 0.05em; text-transform: uppercase; }
    td { font-variant-numeric: tabular-nums; }
    code { font-family: var(--mono); font-size: 0.78rem; }
    .banner, .rule-banner, .alert, .history li, .job-card, footer, code, td, .quiet { overflow-wrap: anywhere; }
    :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .rail { display: flex; flex-wrap: wrap; gap: 0.4rem; list-style: none; padding: 0; }
    .rail li { border: 1px solid var(--line); border-radius: 999px; padding: 0.22rem 0.6rem; color: var(--muted); font-family: var(--mono); font-size: 0.7rem; letter-spacing: 0.04em; }
    .rail li.on { color: var(--bg); background: var(--good); border-color: var(--good); }
    footer { color: var(--muted); margin-top: 1.5rem; font-size: 0.84rem; max-width: 68rem; }
    @media (max-width: 960px) {
      .metrics { grid-template-columns: 1fr 1fr; }
      .charts, .board, .split, .monitor-top { grid-template-columns: 1fr; }
      .kpis, .tech-cards, .call-board, .time-cards { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 720px) {
      header.top { flex-direction: column; align-items: stretch; }
      .actions {
        flex-wrap: nowrap;
        justify-content: flex-start;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        -webkit-overflow-scrolling: touch;
        max-width: 100%;
        padding-bottom: 0.2rem;
      }
      .actions > * { flex: 0 0 auto; }
      .live { white-space: nowrap; }
      .legend { flex-wrap: wrap; }
      .chart-card, .monitor-top > section { overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
      .chart-card svg, .monitor-top svg { min-width: 34rem; width: 34rem; max-width: none; }
      .table-scroll table { min-width: 34rem; }
    }
    @media (max-width: 560px) {
      .metrics, .scores, .kpis, .tech-cards, .call-board, .time-cards { grid-template-columns: 1fr; }
      .wrap { padding-top: max(1.1rem, env(safe-area-inset-top)); }
    }
    body[data-az-role="field"] [data-az]:not([data-az~="field"]) { display: none !important; }
    body[data-az-role="office"] [data-az]:not([data-az~="office"]) { display: none !important; }
    body[data-az-role="management"] [data-az]:not([data-az~="management"]) { display: none !important; }
    html[data-hints="off"] .hint { display: none !important; }
    .hint { color: var(--muted); font-size: 0.88rem; margin: 0.35rem 0 0.6rem; }
    .property-card, .priced-job { border-top: 1px solid var(--line); margin-top: 0.8rem; padding-top: 0.6rem; }
    .hint-switch { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 44px; }
    button[aria-pressed="true"] { border-color: var(--accent); color: var(--ink); }
    @media print {
      .domain-nav, .view-panel, .actions, .live, .dot { display: none; }
      body { background: #fff; color: #111; }
      .panel, .metric, .chart-card, .lane, .score { break-inside: avoid; }
    }
`;

/** Static shell for the write settings + approvals panel. The script below fills it from /api/permissions and /api/approvals. */
export function renderApprovalsPanel(): string {
  return `<section class="panel lift" id="approvals-board" data-az="office management" data-view="section:approvals-board">
      <h2>Write permissions and approvals</h2>
      <p>Writes require operator approval; default off. Default is <strong>Selected permissions</strong> with nothing selected, the same as read-only.
      <strong>All permissions</strong> turns on every write, but each call still asks yes or no unless you also turn on auto-approve (off by default).
      Auto-approve is ignored in Selected mode. An MCP caller can never approve its own request. Changes here are loopback only.
      The same settings live in <code>data/runtime/&lt;instanceId&gt;/permissions.json</code>. live_backends stays false.</p>
      <form id="permissions-form" aria-label="Write permission settings">
        <fieldset>
          <legend>Mode</legend>
          <label><input type="radio" name="perm-mode" value="selected"> Selected permissions</label>
          <label><input type="radio" name="perm-mode" value="all"> All permissions</label>
        </fieldset>
        <fieldset id="perm-list"><legend>Selected permissions</legend></fieldset>
        <label><input type="checkbox" id="perm-auto"> Auto-approve every enabled write (All mode only; off by default)</label>
        <p><button type="submit">Save settings</button> <span id="perm-state" role="status"></span></p>
      </form>
      <h3>Pending approvals</h3>
      <div id="approvals-list" role="list"><p>Loading.</p></div>
    </section>`;
}

function approvalsClientScript(): string {
  return `
    (function () {
      const tokenMeta = document.querySelector('meta[name="trades-desk-token"]');
      const token = tokenMeta ? tokenMeta.getAttribute("content") || "" : "";
      const headers = { "content-type": "application/json", "x-trades-desk-token": token };
      const form = document.getElementById("permissions-form");
      const list = document.getElementById("perm-list");
      const auto = document.getElementById("perm-auto");
      const state = document.getElementById("perm-state");
      const approvals = document.getElementById("approvals-list");
      function text(value) { const span = document.createElement("span"); span.textContent = String(value); return span.innerHTML; }
      function syncAuto() {
        const mode = form.querySelector('input[name="perm-mode"]:checked');
        auto.disabled = !mode || mode.value !== "all";
        list.querySelectorAll("input").forEach((box) => { box.disabled = !!mode && mode.value === "all"; });
      }
      function loadPermissions() {
        fetch("/api/permissions").then((r) => r.json()).then((view) => {
          form.querySelectorAll('input[name="perm-mode"]').forEach((radio) => { radio.checked = radio.value === view.mode; });
          list.innerHTML = '<legend>Selected permissions</legend>' + view.known.map((name) =>
            '<label><input type="checkbox" data-perm="' + text(name) + '"' + (view.selected.includes(name) ? " checked" : "") + '> ' + text(name) + '</label>'
          ).join(" ");
          auto.checked = !!view.autoApprove;
          state.textContent = view.perCallApproval ? "Each write asks yes or no." : "Auto-approve is on: enabled writes run without asking (still logged).";
          syncAuto();
        }).catch(() => { state.textContent = "Could not read settings."; });
      }
      function loadApprovals() {
        fetch("/api/approvals").then((r) => r.json()).then((view) => {
          if (!view.approvals.length) { approvals.innerHTML = "<p>No pending approvals.</p>"; return; }
          approvals.innerHTML = view.approvals.map((a) =>
            '<article role="listitem" data-approval="' + text(a.approvalId) + '"><strong>' + text(a.tool) + '</strong> · ' + text(a.permission) +
            '<br>Target: ' + text(a.target) + '<br>Payload: <code>' + text(a.summary) + '</code><br>Requested by ' + text(a.requestedBy) +
            ' · expires ' + text(a.expiresAt) + '<br><button type="button" data-decide="yes" data-id="' + text(a.approvalId) + '">Yes, run once</button> ' +
            '<button type="button" data-decide="no" data-id="' + text(a.approvalId) + '">No</button></article>'
          ).join("");
        }).catch(() => { approvals.innerHTML = "<p>Could not read approvals.</p>"; });
      }
      form.addEventListener("change", syncAuto);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const mode = form.querySelector('input[name="perm-mode"]:checked');
        const selected = Array.from(list.querySelectorAll("input[data-perm]:checked")).map((box) => box.getAttribute("data-perm"));
        fetch("/api/permissions", {
          method: "POST",
          headers: headers,
          body: JSON.stringify({ mode: mode ? mode.value : "selected", selected: selected, autoApprove: auto.checked && !!mode && mode.value === "all" })
        }).then((r) => r.json()).then((view) => { state.textContent = view.error ? view.error : "Saved."; loadPermissions(); });
      });
      approvals.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest("[data-decide]") : null;
        if (!(button instanceof HTMLButtonElement)) return;
        button.disabled = true;
        fetch("/api/approvals/decide", {
          method: "POST",
          headers: headers,
          body: JSON.stringify({ approvalId: button.getAttribute("data-id"), decision: button.getAttribute("data-decide"), by: "operator" })
        }).then((r) => r.json()).then(() => loadApprovals()).catch(() => { button.disabled = false; });
      });
      loadPermissions();
      loadApprovals();
      setInterval(loadApprovals, 5000);
    })();`;
}

export function renderDeskPage(snapshot: OperatorSnapshot, extras: { deskToken?: string; modulesHtml?: string } = {}): string {
  const embedded = JSON.stringify({ generatedAt: snapshot.generatedAt, dataLabel: snapshot.dataLabel }).replaceAll("<", "\\u003c");
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark" data-hints="on">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex">
  ${extras.deskToken ? `<meta name="trades-desk-token" content="${esc(extras.deskToken)}">` : ""}
  <title>Operator desk · Trades-Runtime</title>
  <style>${DESK_STYLES}</style>
  <script>
    try {
      var storedTheme = localStorage.getItem("trades-desk-theme");
      if (storedTheme === "light" || storedTheme === "dark") document.documentElement.dataset.theme = storedTheme;
    } catch (error) {}
  </script>
</head>
<body data-az-role="office">
  <a class="skip" href="#mission-board">Skip to the mission board</a>
  <main class="wrap">
    <header class="top">
      <div>
        <p class="kicker">Trades-Runtime ${esc(snapshot.version)} · ${esc(RUNTIME_MANIFEST.product_label)} · ${esc(snapshot.author)} · local operator desk</p>
        <h1>The day, on this machine.</h1>
        <p class="quiet">AZTrades · local field shell · ${esc(RUNTIME_MANIFEST.product_label)}. Field and office 1.0 are ready for this shop. Not a live company OS.</p>
      </div>
      <div class="actions">
        <button type="button" class="text-btn" id="theme-toggle">Light theme</button>
        <a class="text-btn" href="${snapshot.callFilter.value === "all" ? "/api/receipt" : `/api/receipt?calls=${snapshot.callFilter.value}`}">Print snapshot</a>
        <a class="text-btn" href="/api/huddle">Print huddle</a>
        <a class="text-btn" href="/api/stock">Stock JSON</a>
        <a class="text-btn" href="/api/drive">Drive JSON</a>
        <a class="text-btn" href="/api/performance">Performance JSON</a>
        <a class="text-btn" href="/api/work-together">Work together JSON</a>
        <a class="text-btn" href="/api/friction">Friction JSON</a>
        <a class="text-btn" href="/api/calls/week.json">Callback week JSON</a>
        <a class="text-btn" href="/api/inbound-quality">Inbound quality JSON</a>
        <a class="text-btn" href="/api/alert-actions">Alert action stubs</a>
        <a class="text-btn" href="/api/monitoring">Monitoring</a>
        <a class="text-btn" href="/api/option-c-start-gate">Option C start gate</a>
        <a class="text-btn" href="/api/alerts/digest.json">Alert digest JSON</a>
        <a class="text-btn" href="/api/alerts/digest.csv">Alert digest CSV</a>
        <p class="live"><span class="dot" id="live-dot"></span><span id="live-state">tracking local state</span></p>
      </div>
    </header>
    <div class="chips">
      <span class="chip">live_backends false</span>
      <span class="chip">write false</span>
      <span class="chip">UNVERIFIED</span>
      <span class="chip">127.0.0.1 only</span>
      <span class="chip">${snapshot.pilot_started ? "Option C pilot started on this isolate" : "Option C pilot not started"}</span>
      <span class="chip">pilot_started ${snapshot.pilot_started ? "true" : "false"}</span>
      <span class="chip" id="clock">updated ${esc(snapshot.generatedAt)}</span>
    </div>
    <div class="actions" id="az-role">
      <button type="button" data-az-role="field" aria-pressed="false">Field</button>
      <button type="button" data-az-role="office" aria-pressed="true">Office</button>
      <button type="button" data-az-role="management" aria-pressed="false">Management</button>
      <label class="hint-switch"><input type="checkbox" id="hint-toggle" checked> Help hints</label>
      <p class="quiet" id="az-status" role="status"></p>
    </div>
    <nav class="domain-nav" aria-label="Field" data-az="field">
      <a href="#aztrades-home">Home</a>
      <a href="#calls-board">Schedule</a>
      <a href="#aztrades-time">Time</a>
      <a href="#aztrades-price">Job price</a>
    </nav>
    <nav class="domain-nav" aria-label="Desk domains" data-az="office management">
      <a href="#monitoring-board" data-view="section:monitoring-board">Monitoring</a>
      <a href="#mission-board" data-view="section:mission-board">Mission</a>
      <a href="#tech-board" data-view="section:tech-board">Tech</a>
      <a href="#calls-board" data-view="section:calls-board">Calls</a>
      <a href="#huddle-board" data-view="section:huddle-board">Huddle</a>
      <a href="#callback-week-board" data-view="section:callback-week-board">Week</a>
      <a href="#metrics" data-view="section:metrics">Metrics</a>
      <a href="#charts" data-view="section:charts">Charts</a>
      <a href="#lanes-board" data-view="section:lanes-board">Lanes</a>
      <a href="#scores-board" data-view="section:scores-board">Scores</a>
      <a href="#alerts-board" data-view="section:alerts-board">Alerts</a>
      <a href="#drive-board" data-view="section:drive-board">Drive</a>
      <a href="#performance-board" data-view="section:performance-board">Performance</a>
      <a href="#work-together-board" data-view="section:work-together-board">Together</a>
      <a href="#part-cost-board" data-view="section:part-cost-board">Parts</a>
      <a href="#behavior-board" data-view="section:behavior-board">Behavior</a>
      <a href="#fulfillment-board" data-view="section:fulfillment-board">Trucks</a>
      <a href="#inbound-board" data-view="section:inbound-board">Inbound</a>
      <a href="#inbound-quality-board" data-view="section:inbound-quality-board">Quality</a>
      <a href="#option-c-board" data-view="section:option-c-board">Start gate</a>
      <a href="#approvals-board" data-view="section:approvals-board">Approvals</a>
    </nav>
    ${renderDeskViewPanel(snapshot)}
    <section class="panel lift" id="aztrades" data-az="field office management" data-view="section:aztrades">
      <h2>AZTrades</h2>
      <div id="aztrades-body">${renderAztrades(snapshot)}</div>
    </section>
    <div class="banner-stack" id="banner">${renderBanner(snapshot)}</div>
    <div class="banner-stack" id="rule-banner">${renderRuleBanner(snapshot)}</div>
    <section class="panel lift" id="monitoring-board" data-az="office management" data-view="section:monitoring-board">
      <h2>Monitoring</h2>
      <div id="monitoring">${renderMonitoring(snapshot)}</div>
    </section>
    <section class="board">
      <div class="panel" id="mission-board" data-az="office management" data-view="section:mission-board">
        <h2>Mission board</h2>
        <div id="mission">${renderMission(snapshot)}</div>
      </div>
      <div class="panel" id="tech-board" data-az="office management" data-view="section:tech-board">
        <h2>Tech board</h2>
        <div id="tech">${renderTech(snapshot)}</div>
      </div>
    </section>
    <section class="panel lift" id="calls-board" data-az="field office management" data-view="section:calls-board">
      <h2>Calls</h2>
      <div id="calls">${renderCalls(snapshot)}</div>
    </section>
    <section class="split">
      <div class="panel" id="huddle-board" data-az="office management" data-view="section:huddle-board">
        <h2>Morning huddle</h2>
        <div id="huddle">${renderHuddle(snapshot)}</div>
      </div>
      <div class="panel" id="callback-week-board" data-az="office management" data-view="section:callback-week-board">
        <h2>Callback week</h2>
        <div id="callback-week">${renderCallbackWeek(snapshot)}</div>
      </div>
    </section>
    <section class="metrics" id="metrics" data-az="office management" data-view="section:metrics">${renderMetrics(snapshot)}</section>
    <section class="charts" id="charts" data-az="office management" data-view="section:charts">${renderCharts(snapshot)}</section>
    <section class="panel lift" id="lanes-board" data-az="office management" data-view="section:lanes-board">
      <h2>Lane view</h2>
      <div class="lanes" id="lanes">${renderLanes(snapshot)}</div>
    </section>
    <section class="split">
      <div class="panel" id="scores-board" data-az="office management" data-view="section:scores-board">
        <h2>Scores</h2>
        <div class="scores" id="scores">${renderScores(snapshot)}</div>
      </div>
      <div class="panel" id="alerts-board" data-az="office management" data-view="section:alerts-board">
        <h2>Alerts</h2>
        <div id="alerts">${renderAlerts(snapshot)}</div>
      </div>
    </section>
    <section class="split">
      <div class="panel" id="drive-board" data-az="office management" data-view="section:drive-board">
        <h2>Miles and drive performance</h2>
        <div id="drive">${renderDrive(snapshot)}</div>
      </div>
      <div class="panel" id="performance-board" data-az="office management" data-view="section:performance-board">
        <h2>Performance board</h2>
        <div id="performance">${renderPerformance(snapshot)}</div>
      </div>
    </section>
    <section class="panel lift" id="work-together-board" data-az="office management" data-view="section:work-together-board">
      <h2>Work together</h2>
      <div id="work-together">${renderWorkTogether(snapshot)}</div>
    </section>
    <section class="split">
      <div class="panel" id="part-cost-board" data-az="office management" data-view="section:part-cost-board">
        <h2>Part cost</h2>
        <div id="part-cost">${renderPartCosts(snapshot)}</div>
      </div>
      <div class="panel" id="behavior-board" data-az="office management" data-view="section:behavior-board">
        <h2>Department behavior</h2>
        <div id="behavior">${renderBehavior(snapshot)}</div>
      </div>
    </section>
    <section class="split">
      <div class="panel" id="fulfillment-board" data-az="office management" data-view="section:fulfillment-board">
        <h2>Fulfillment and truck counts</h2>
        <div id="fulfillment">${renderFulfillment(snapshot)}</div>
      </div>
      <div class="panel" id="inbound-board" data-az="office management" data-view="section:inbound-board">
        <h2>Inbound</h2>
        <div id="inbound">${renderInbound(snapshot)}</div>
      </div>
    </section>
    <section class="panel lift" id="inbound-quality-board" data-az="office management" data-view="section:inbound-quality-board">
      <h2>Inbound quality</h2>
      <div id="inbound-quality">${renderInboundQuality(snapshot)}</div>
    </section>
    <section class="panel lift" id="option-c-board" data-az="office management" data-view="section:option-c-board">
      <h2>Option C start gate</h2>
      <div id="option-c">${renderOptionCStartGate(snapshot)}</div>
    </section>
    ${extras.modulesHtml ?? ""}
    ${extras.deskToken ? renderApprovalsPanel() : ""}
    <footer>
      Human surface. Agent MCP on this machine (POST /mcp) can request writes; writes require operator approval; default off. The public Worker MCP stays read-only.
      Drop folders: <code>data/inbound/servicetitan</code>, <code>data/inbound/probooks</code>, <code>data/inbound/trades-app</code>,
      plus platform peers ${PLATFORM_KINDS.map((kind) => `<code>${esc(kind)}</code>`).join(", ")} under <code>data/inbound/&lt;kind&gt;/</code> (file drop; optional read-only <code>npm run pull -- &lt;platform&gt;</code> where the vendor documents a public API; not tested against a live tenant). HomePro sits beside Housecall Pro. ServiceTitan Field App, Bluon, and Fieldpiece App are file drop. Distributor folders cover catalog, price, availability, and purchase-order exports.
      Optional miles file: <code>data/runtime/&lt;instanceId&gt;/drive-miles.json</code> or <code>data/inbound/drive-miles.json</code>. Copy <code>data/runtime/drive-miles.json.example</code>. No GPS vendor.
      Optional positions file: <code>data/runtime/&lt;instanceId&gt;/positions.json</code> or <code>data/inbound/positions.json</code>. Copy <code>data/runtime/positions.json.example</code>. Local or demo pins only. Not a live GPS vendor.
      Optional time cards: <code>data/runtime/&lt;instanceId&gt;/time-cards.json</code> or <code>data/inbound/time-cards.json</code>. Copy <code>data/runtime/time-cards.json.example</code>. The desk writes <code>time-tracking.json</code> and <code>time-tracking.jsonl</code> on this machine.
      AZTrades clock, meal, and drive events append to <code>data/runtime/&lt;instanceId&gt;/field-events.jsonl</code>. Job prices stay in <code>job-prices.json</code>. Dropped part images stay in <code>job-images</code>. Local sign-in stays in <code>local-users.json</code>. None of those write a provider or place a supplier order.
      Optional coverage: <code>data/runtime/&lt;instanceId&gt;/coverage.json</code> or <code>data/inbound/coverage.json</code>. Copy <code>data/runtime/coverage.json.example</code>. Layer switches stay in <code>coverage-layers.json</code>. Not a live map tile. The address map stays undrawn.
      Right tech suggestions stay on this Monitoring panel. They do not dispatch and they do not write back.
      Alert rules: copy <code>data/runtime/alerts.json.example</code> to <code>data/runtime/&lt;instanceId&gt;/alerts.json</code>.
      Field flags: <code>data/runtime/&lt;instanceId&gt;/field-flags/</code>. Copy <code>data/runtime/field-flags.json.example</code>. Loopback <code>POST /api/flags/raise</code> only. Not Field 1.0.
      Inbound quality and alert-action stubs write under <code>data/runtime/&lt;instanceId&gt;/</code> on this machine. They do not call a tenant.
      Option C remains prep until a human operator starts a real pilot. Option D is out of scope. No cutover.
      Theme stays in this browser under <code>trades-desk-theme</code>. Which boards, metrics, KPIs, techs, scores, charts, lanes, and alerts stay visible is stored in this browser under <code>trades-desk-view</code>. Both stay on this machine. Print snapshot stays on this machine.
      Refresh ${snapshot.tracking.intervalMs}ms from ${esc(snapshot.tracking.source)}.
    </footer>
  </main>
  <script id="desk-boot" type="application/json">${embedded}</script>
  <script>
    ${deskViewClientScript()}
    ${deskHintClientScript()}
    ${aztradesActionScript()}
    ${extras.deskToken ? approvalsClientScript() : ""}
    const THEME_KEY = "trades-desk-theme";
    function applyTheme(theme) {
      const next = theme === "light" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      const button = document.getElementById("theme-toggle");
      if (button) button.textContent = next === "light" ? "Dark theme" : "Light theme";
    }
    try { applyTheme(localStorage.getItem(THEME_KEY) || "dark"); } catch (error) { applyTheme("dark"); }
    document.getElementById("theme-toggle")?.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      try { localStorage.setItem(THEME_KEY, next); } catch (error) {}
      applyTheme(next);
    });
    const domainNav = document.querySelector(".domain-nav");
    domainNav?.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!(link instanceof HTMLAnchorElement) || !domainNav) return;
      domainNav.querySelectorAll("a").forEach((node) => node.removeAttribute("aria-current"));
      link.setAttribute("aria-current", "true");
    });
    const slots = ["banner", "rule-banner", "monitoring", "metrics", "charts", "scores", "alerts", "mission", "tech", "calls", "huddle", "callback-week", "lanes", "drive", "performance", "work-together", "part-cost", "behavior", "fulfillment", "inbound", "inbound-quality", "option-c", "aztrades-body"];
    function apply(view) {
      for (const slot of slots) {
        const node = document.getElementById(slot);
        if (node && typeof view[slot] === "string") node.innerHTML = view[slot];
      }
      const clock = document.getElementById("clock");
      if (clock && view.generatedAt) clock.textContent = "updated " + view.generatedAt;
      const state = document.getElementById("live-state");
      if (state) state.textContent = "live on this machine · " + (view.dataLabel || "");
      if (typeof window.__applyDeskView === "function") window.__applyDeskView();
      if (typeof window.__applyAztradesChrome === "function") window.__applyAztradesChrome();
    }
    if (new URLSearchParams(location.search).has("static")) {
      const state = document.getElementById("live-state");
      if (state) state.textContent = "static snapshot";
    } else {
      const source = new EventSource("/api/events" + window.location.search);
      source.addEventListener("snapshot", (event) => {
        const view = JSON.parse(event.data);
        const active = document.activeElement;
        const typing = active && active.closest && active.closest("#aztrades");
        if (typing) {
          const kept = view["aztrades-body"];
          delete view["aztrades-body"];
          apply(view);
          view["aztrades-body"] = kept;
          return;
        }
        apply(view);
      });
      source.onerror = () => {
        const state = document.getElementById("live-state");
        if (state) state.textContent = "reconnecting to local desk";
      };
    }
    function deskMutationHeaders() {
      const tokenMeta = document.querySelector('meta[name="trades-desk-token"]');
      const token = tokenMeta ? tokenMeta.getAttribute("content") || "" : "";
      return { "content-type": "application/json", "x-trades-desk-token": token };
    }
    document.body.addEventListener("change", (event) => {
      const input = event.target instanceof Element ? event.target.closest("[data-coverage-layer]") : null);
      if (!(input instanceof HTMLInputElement)) return;
      const layer = input.getAttribute("data-coverage-layer");
      if (!layer) return;
      fetch("/api/coverage/layers", {
        method: "POST",
        headers: deskMutationHeaders(),
        body: JSON.stringify({ layer: layer, enabled: input.checked })
      }).catch(() => {
        input.checked = !input.checked;
      });
    });
    document.body.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-ack]") : null;
      if (!(button instanceof HTMLButtonElement)) return;
      const id = button.getAttribute("data-ack");
      if (!id) return;
      button.disabled = true;
      fetch("/api/alerts/ack", {
        method: "POST",
        headers: deskMutationHeaders(),
        body: JSON.stringify({ id: id, by: "operator" })
      }).then((response) => {
        if (!response.ok) {
          button.disabled = false;
          return;
        }
        button.textContent = "Acknowledged";
      }).catch(() => {
        button.disabled = false;
      });
    });
  </script>
</body>
</html>`;
}

export function renderDeskView(snapshot: OperatorSnapshot): Record<string, string> {
  return {
    generatedAt: snapshot.generatedAt,
    dataLabel: snapshot.dataLabel,
    banner: renderBanner(snapshot),
    "rule-banner": renderRuleBanner(snapshot),
    monitoring: renderMonitoring(snapshot),
    metrics: renderMetrics(snapshot),
    charts: renderCharts(snapshot),
    scores: renderScores(snapshot),
    alerts: renderAlerts(snapshot),
    mission: renderMission(snapshot),
    tech: renderTech(snapshot),
    calls: renderCalls(snapshot),
    huddle: renderHuddle(snapshot),
    "callback-week": renderCallbackWeek(snapshot),
    lanes: renderLanes(snapshot),
    drive: renderDrive(snapshot),
    performance: renderPerformance(snapshot),
    "work-together": renderWorkTogether(snapshot),
    "part-cost": renderPartCosts(snapshot),
    behavior: renderBehavior(snapshot),
    fulfillment: renderFulfillment(snapshot),
    inbound: renderInbound(snapshot),
    "inbound-quality": renderInboundQuality(snapshot),
    "option-c": renderOptionCStartGate(snapshot),
    "aztrades-body": renderAztrades(snapshot)
  };
}
