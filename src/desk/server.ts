import { buildMappingCheckBoard, renderMappingCheckPanel } from "./mapping-check.js";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { defaultCoverageLayersPath, writeCoverageLayer } from "../domain/coverage-map.js";
import { parseCallDeskFilter } from "../domain/call-class.js";
import { healthLocal } from "../spine/health-local.js";
import { acknowledgeStoredAlert, alertDigestCsv, buildAlertDigest, defaultAlertStatePath } from "./alerts.js";
import { fieldFlagsDirectory, writeFieldFlagFile } from "./field-flags.js";
import {
  buildOperatorSnapshot,
  DESK_REFRESH_MS,
  resolveOperatorInstanceId,
  type DeskSnapshotOptions,
  type OperatorSnapshot
} from "./snapshot.js";
import { renderPrintableHuddle, renderPrintableSnapshot } from "./print.js";
import { renderDeskPage, renderDeskView } from "./render.js";
import { FIELD_EVENT_KINDS, recordFieldEvent, type FieldEventKind } from "./field-time.js";
import {
  approveUser,
  createFirstUser,
  defaultLocalLoginPath,
  loadLocalLogin,
  localSessionClearCookie,
  localSessionSetCookie,
  LocalLoginRefused,
  readLocalLogin,
  readLocalSessionCookie,
  requestAccess,
  signIn,
  signOut,
  writeLocalLogin
} from "./local-login.js";
import { lookupSupplyHousePublic } from "./supplyhouse-public.js";
import {
  addDiscount,
  addTask,
  applyDiscount,
  applySupplyHouseLookup,
  attachExistingImageFile,
  attachPart,
  lookupCatalogPrice,
  recordCatalogView,
  saveDroppedImage,
  setLabor,
  setMargin,
  setPartCost,
  updateJobPrices
} from "./job-price.js";
import type { AuthorityRole } from "../core/actor-registry.js";
import { AUTHORITY_ROLES } from "../core/actor-registry.js";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { ApprovalGate, ApprovalRefused, type ApprovalDecision } from "../approvals/gate.js";
import { handleLocalMcp } from "../approvals/local-mcp.js";
import { buildModuleBoards, MODULE_READ_TOOLS } from "../modules/registry.js";
import { renderModulePanels } from "./modules-render.js";
import { buildGrowthBoard, parseAdPerformanceLogs, parseSeason } from "../domain/growth-engine.js";
import { readModuleFile } from "../modules/common.js";
import { adviseWithOllama, readOllamaStatus, snapshotFromGrowth, parseOllamaMode } from "../domain/ollama-advisor.js";
import { buildClientMap5d, parseMapMetric, parseMapSeason } from "../domain/client-map-5d.js";
import { PUBLIC_LATTICE_SAMPLE } from "../domain/ops-expansion-sample.js";
import { verifyDecisionLattice } from "../domain/decision-lattice.js";
import {
  enabledPermissions,
  loadPermissionSettings,
  PERMISSIONS_NOTE,
  savePermissionSettings,
  skipsPrompt,
  WRITE_PERMISSIONS
} from "../approvals/permissions.js";

export interface DeskServerOptions extends DeskSnapshotOptions {
  port?: number;
  host?: string;
  /** Approval gate override (tests). Defaults to the gate for this cwd + instance. */
  approvalGate?: ApprovalGate;
}

export interface DeskServer {
  url: string;
  port: number;
  host: string;
  /** Per-process operator token embedded in the desk page. Required for approve/deny and settings changes. */
  deskToken: string;
  close(): Promise<void>;
}

function tokenMatches(expected: string, given: unknown): boolean {
  if (typeof given !== "string") return false;
  try {
    const expectedBuf = Buffer.from(expected, "utf8");
    const givenBuf = Buffer.from(given, "utf8");
    if (givenBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(givenBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Operator-only desk mutation guard: loopback peer, no MCP session header,
 * same-origin (when the browser sends Origin), and the per-process desk token.
 */
function operatorGuard(req: IncomingMessage, deskToken: string, port: () => number): string | null {
  if (!isLoopbackPeer(req)) return "loopback only";
  if (req.headers["mcp-session-id"]) return "an MCP session cannot approve, deny, or change permissions";
  const origin = req.headers.origin;
  if (origin) {
    const allowed = [`http://127.0.0.1:${port()}`, `http://localhost:${port()}`];
    if (!allowed.includes(String(origin))) return "cross-origin request refused";
  }
  if (!tokenMatches(deskToken, req.headers["x-trades-desk-token"])) return "desk operator token missing or wrong";
  return null;
}

function localAdPerformanceLogs(cwd: string, instanceId: string) {
  const file = readModuleFile(cwd, instanceId, "ad-performance");
  return file.present ? parseAdPerformanceLogs(file.data) : [];
}

function permissionsView(cwd: string, instanceId: string, loopback: boolean) {
  const loaded = loadPermissionSettings(cwd, instanceId);
  return {
    product: "trades-runtime",
    live_backends: false,
    pilot_started: false,
    loopback,
    path: loaded.path,
    source: loaded.source,
    error: loaded.error ?? null,
    mode: loaded.settings.mode,
    selected: loaded.settings.selected,
    enabled: enabledPermissions(loaded.settings),
    known: WRITE_PERMISSIONS,
    autoApprove: loaded.settings.autoApprove,
    perCallApproval: !skipsPrompt(loaded.settings),
    approvalTtlSeconds: loaded.settings.approvalTtlSeconds,
    note: PERMISSIONS_NOTE
  };
}

function send(res: ServerResponse, status: number, body: string, type: string, extra?: Record<string, string>): void {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Trades-Desk": "local",
    ...extra
  });
  res.end(body);
}

function readBody(req: IncomingMessage, maxBytes = 2048): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** True only for real loopback socket addresses. Host headers are never locality proof. */
export function isLoopbackAddress(address: string | undefined): boolean {
  const raw = (address ?? "").trim().toLowerCase();
  if (!raw) return false;
  const host = raw.replace(/^::ffff:/, "");
  return host === "127.0.0.1" || host === "::1" || raw === "::1";
}

function peerRemoteAddress(req: IncomingMessage): string {
  return (req.socket.remoteAddress ?? "").trim();
}

function normalizePeerIp(address: string): string {
  return address.trim().toLowerCase().replace(/^::ffff:/, "");
}

function isLoopbackPeer(req: IncomingMessage): boolean {
  return isLoopbackAddress(peerRemoteAddress(req));
}

const DESK_SESSION_COOKIE = "trades_desk_session";
const DESK_UNLOCK_CSP = "script-src 'self'";

function dockerModeEnabled(): boolean {
  return process.env.TRADES_RUNTIME_DOCKER === "1";
}

function configuredDockerGatewayIp(): string | null {
  if (!dockerModeEnabled()) return null;
  const gateway = process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP?.trim() ?? "";
  return gateway ? gateway : null;
}

/**
 * When TRADES_RUNTIME_DOCKER_GATEWAY_IP is set in Docker mode, non-loopback peers
 * must match that socket address. Host headers are never consulted.
 */
function peerAllowedByDockerGateway(req: IncomingMessage): boolean {
  if (isLoopbackPeer(req)) return true;
  const gateway = configuredDockerGatewayIp();
  if (!gateway) return true;
  return normalizePeerIp(peerRemoteAddress(req)) === normalizePeerIp(gateway);
}

function resolveDeskToken(): string {
  const raw = process.env.TRADES_RUNTIME_DESK_TOKEN;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^[A-Za-z0-9._~-]{24,}$/.test(trimmed)) return trimmed;
  }
  return randomBytes(24).toString("hex");
}

function cookieSafeToken(token: string): string {
  return /^[A-Za-z0-9._~-]+$/.test(token) ? token : encodeURIComponent(token);
}

function deskSessionSetCookie(token: string): string {
  return `${DESK_SESSION_COOKIE}=${cookieSafeToken(token)}; HttpOnly; SameSite=Strict; Path=/`;
}

function readCookieValue(req: IncomingMessage, name: string): string | null {
  const raw = req.headers.cookie;
  const header = Array.isArray(raw) ? raw.join(";") : (raw ?? "");
  const prefix = `${name}=`;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;
    const value = trimmed.slice(prefix.length);
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

function hasValidDeskSession(req: IncomingMessage, deskToken: string): boolean {
  try {
    return tokenMatches(deskToken, readCookieValue(req, DESK_SESSION_COOKIE));
  } catch {
    return false;
  }
}

function hasValidDeskHeaderToken(req: IncomingMessage, deskToken: string): boolean {
  try {
    return tokenMatches(deskToken, req.headers["x-trades-desk-token"]);
  } catch {
    return false;
  }
}

function isSafeDeskRead(req: IncomingMessage): boolean {
  return req.method === "GET" || req.method === "HEAD";
}

/**
 * Desk API peer: real loopback, or a gateway-eligible socket that presents the
 * desk token header. The trades_desk_session cookie authorizes GET/HEAD only.
 * Host is ignored.
 */
function canAccessDeskApi(req: IncomingMessage, deskToken: string): boolean {
  if (!peerAllowedByDockerGateway(req)) return false;
  if (isLoopbackPeer(req)) return true;
  if (hasValidDeskHeaderToken(req, deskToken)) return true;
  return isSafeDeskRead(req) && hasValidDeskSession(req, deskToken);
}

function authenticatedDeskHtml(req: IncomingMessage, deskToken: string): boolean {
  if (!peerAllowedByDockerGateway(req)) return false;
  return isLoopbackPeer(req) || hasValidDeskSession(req, deskToken);
}

function renderDeskUnlockPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Unlock operator desk · Trades-Runtime</title>
</head>
<body>
  <main>
    <h1>Unlock the local operator desk</h1>
    <p>This Docker desk is locked until the host browser presents the startup token printed in <code>docker compose logs</code>.</p>
    <form method="POST" action="/api/desk-unlock">
      <label>Desk token <input type="password" name="token" autocomplete="off" required></label>
      <button type="submit">Unlock desk</button>
    </form>
  </main>
</body>
</html>
`;
}

function tokenFromUnlockBody(raw: string, contentType: string): string | null {
  const type = contentType.toLowerCase();
  if (type.includes("application/json")) {
    try {
      const body = JSON.parse(raw) as { token?: unknown };
      return typeof body.token === "string" ? body.token : null;
    } catch {
      return null;
    }
  }
  const token = new URLSearchParams(raw).get("token");
  return token;
}

function sendDeskUnlockFailure(res: ServerResponse, jsonType: string): void {
  send(res, 403, JSON.stringify({ error: "desk unlock refused" }), jsonType);
}

function sendDeskUnlockSuccess(res: ServerResponse, deskToken: string): void {
  res.writeHead(303, {
    Location: "/",
    "Set-Cookie": deskSessionSetCookie(deskToken),
    "Cache-Control": "no-store",
    "X-Trades-Desk": "local"
  });
  res.end();
}

function completeDeskUnlock(req: IncomingMessage, res: ServerResponse, deskToken: string, given: unknown, jsonType: string): void {
  try {
    if (!peerAllowedByDockerGateway(req) || !tokenMatches(deskToken, given)) {
      sendDeskUnlockFailure(res, jsonType);
      return;
    }
    sendDeskUnlockSuccess(res, deskToken);
  } catch {
    if (!res.headersSent) sendDeskUnlockFailure(res, jsonType);
  }
}

function allowedDeskOrigin(origin: string, port: number): boolean {
  return origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}

function readApprovalSecret(): string | null {
  const fromEnv = process.env.TRADES_RUNTIME_APPROVAL_SECRET;
  return typeof fromEnv === "string" && fromEnv.length >= 8 ? fromEnv : null;
}

function approvalTokenAccepted(given: unknown, deskToken: string): boolean {
  if (tokenMatches(deskToken, given)) return true;
  const secret = readApprovalSecret();
  return secret != null && tokenMatches(secret, given);
}

function snapshotFor(options: DeskSnapshotOptions, requestUrl: URL, req?: IncomingMessage): OperatorSnapshot {
  return buildOperatorSnapshot({
    ...options,
    localSessionToken: readLocalSessionCookie(req),
    callFilter: parseCallDeskFilter(requestUrl.searchParams.get("calls")),
    rightTechJob: requestUrl.searchParams.get("job") ?? options.rightTechJob,
    now: options.now ?? new Date().toISOString()
  });
}

function stockJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    hostedInventory: false,
    liveErp: false,
    loopback: true,
    source: snapshot.stock.source,
    path: snapshot.stock.path,
    note: snapshot.stock.note,
    lines: snapshot.stock.lines,
    sampleRequest: snapshot.stock.sampleRequest
  });
}

function driveJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    liveTelematics: false,
    telematicsVendor: false,
    loopback: true,
    dataLabel: snapshot.dataLabel,
    drive: snapshot.drive
  });
}

function workTogetherJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    loopback: true,
    dataLabel: snapshot.dataLabel,
    hostedHr: false,
    companyExport: false,
    notASkillScore: true,
    trainingSeparate: true,
    workTogether: snapshot.workTogether
  });
}

function frictionJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    loopback: true,
    dataLabel: snapshot.dataLabel,
    hostedHr: false,
    companyExport: false,
    notASkillScore: true,
    trainingSeparate: true,
    friction: snapshot.friction
  });
}

function performanceJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    loopback: true,
    dataLabel: snapshot.dataLabel,
    companyExport: false,
    notASkillScore: true,
    trainingSeparate: true,
    performance: snapshot.performance
  });
}

function huddleJson(snapshot: OperatorSnapshot): string {
  return JSON.stringify({
    product: snapshot.product,
    version: snapshot.version,
    author: snapshot.author,
    generatedAt: snapshot.generatedAt,
    live_backends: false,
    writes: false,
    phoneHome: false,
    pilot_started: false,
    loopback: true,
    dataLabel: snapshot.dataLabel,
    geographic: false,
    huddle: snapshot.huddle
  });
}

function isDeskRole(value: unknown): value is AuthorityRole {
  return typeof value === "string" && (AUTHORITY_ROLES as readonly string[]).includes(value);
}

export function startOperatorDesk(options: DeskServerOptions = {}): Promise<DeskServer> {
  const dockerBind = process.env.TRADES_RUNTIME_DOCKER === "1";
  const host = options.host ?? (dockerBind ? "0.0.0.0" : "127.0.0.1");
  if (host !== "127.0.0.1" && host !== "localhost" && !(dockerBind && host === "0.0.0.0")) {
    throw new Error("operator desk binds to 127.0.0.1 only");
  }
  const port = options.port ?? 4174;
  const cwd = options.cwd ?? process.cwd();
  const instanceId = options.instanceId ?? resolveOperatorInstanceId(cwd, options.config);
  const deskOptions: DeskSnapshotOptions = {
    cwd,
    now: options.now,
    config: options.config,
    folders: options.folders,
    receiptPath: options.receiptPath,
    alertConfig: options.alertConfig,
    alertStatePath: options.alertStatePath ?? defaultAlertStatePath(cwd, instanceId),
    persistAlertState: options.persistAlertState ?? true,
    stockCountPath: options.stockCountPath,
    driveMilesPath: options.driveMilesPath,
    positionsPath: options.positionsPath,
    timeCardsPath: options.timeCardsPath,
    coveragePath: options.coveragePath,
    rightTechJob: options.rightTechJob,
    persistLocalReports: options.persistLocalReports ?? true,
    instanceId
  };
  const gate = options.approvalGate ?? new ApprovalGate({ cwd, instanceId });
  const deskToken = resolveDeskToken();
  let boundPort = port;
  const json = "application/json; charset=utf-8";

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/api/desk-unlock") {
      if (req.method !== "POST") {
        send(res, 405, JSON.stringify({ error: "POST token to /api/desk-unlock" }), json);
        return;
      }
      void readBody(req, 4096)
        .then((raw) => {
          const contentType = typeof req.headers["content-type"] === "string" ? req.headers["content-type"] : "";
          completeDeskUnlock(req, res, deskToken, tokenFromUnlockBody(raw, contentType), json);
        })
        .catch(() => {
          if (!res.headersSent) sendDeskUnlockFailure(res, json);
        });
      return;
    }
    if ((url.pathname === "/" || url.pathname === "/desk") && url.searchParams.has("token") && (req.method === "GET" || req.method === "HEAD")) {
      completeDeskUnlock(req, res, deskToken, url.searchParams.get("token"), json);
      return;
    }
    if (url.pathname === "/mcp") {
      if (!isLoopbackPeer(req)) {
        send(res, 403, JSON.stringify({ error: "loopback only" }), json);
        return;
      }
      if (req.method !== "POST") {
        send(res, 405, JSON.stringify({ error: "POST JSON-RPC to /mcp" }), json);
        return;
      }
      const given = req.headers["mcp-session-id"];
      const sessionId =
        typeof given === "string" && /^[A-Za-z0-9._-]{1,128}$/.test(given) ? given : randomBytes(12).toString("hex");
      void readBody(req, 65536)
        .then(async (raw) => {
          let message: unknown;
          try {
            message = JSON.parse(raw);
          } catch {
            send(res, 200, JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }), json, {
              "mcp-session-id": sessionId
            });
            return;
          }
          const reply = await handleLocalMcp(message as Parameters<typeof handleLocalMcp>[0], gate, sessionId);
          if (reply === null) {
            res.writeHead(202, { "mcp-session-id": sessionId });
            res.end();
            return;
          }
          send(res, 200, JSON.stringify(reply), json, { "mcp-session-id": sessionId });
        })
        .catch((error: unknown) => {
          if (!res.headersSent) send(res, 400, JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), json);
        });
      return;
    }
    if (url.pathname.startsWith("/api/") && !canAccessDeskApi(req, deskToken)) {
      send(res, 403, JSON.stringify({ error: "loopback or desk token required" }), json);
      return;
    }
    if (url.pathname === "/api/permissions" && (req.method === "GET" || req.method === "HEAD")) {
      send(res, 200, JSON.stringify(permissionsView(cwd, instanceId, isLoopbackPeer(req))), json);
      return;
    }
    if (url.pathname === "/api/permissions" && req.method === "POST") {
      const refused = operatorGuard(req, deskToken, () => boundPort);
      if (refused) {
        send(res, 403, JSON.stringify({ error: refused, changed: false }), json);
        return;
      }
      void readBody(req, 4096)
        .then((raw) => {
          savePermissionSettings(cwd, instanceId, raw ? JSON.parse(raw) : {});
          send(res, 200, JSON.stringify({ ok: true, ...permissionsView(cwd, instanceId, isLoopbackPeer(req)) }), json);
        })
        .catch((error: unknown) => {
          if (!res.headersSent) send(res, 400, JSON.stringify({ error: error instanceof Error ? error.message : String(error), changed: false }), json);
        });
      return;
    }
    if (url.pathname === "/api/approvals" && (req.method === "GET" || req.method === "HEAD")) {
      const includeClosed = url.searchParams.get("all") === "1";
      send(res, 200, JSON.stringify({ live_backends: false, loopback: isLoopbackPeer(req), approvals: gate.list({ includeClosed }) }), json);
      return;
    }
    if (url.pathname === "/api/approvals/decide" && req.method === "POST") {
      const refused = operatorGuard(req, deskToken, () => boundPort);
      if (refused) {
        send(res, 403, JSON.stringify({ error: refused, decided: false }), json);
        return;
      }
      void readBody(req, 2048)
        .then(async (raw) => {
          const body = raw ? (JSON.parse(raw) as { approvalId?: unknown; decision?: unknown; by?: unknown }) : {};
          const by = typeof body.by === "string" && body.by.trim() ? body.by.trim().slice(0, 80) : "operator";
          const decided = await gate.decide({
            approvalId: typeof body.approvalId === "string" ? body.approvalId : "",
            // The gate rejects anything other than "yes" or "no".
            decision: String(body.decision ?? "") as ApprovalDecision,
            decidedBy: `desk:${by}`,
            via: "desk"
          });
          send(res, 200, JSON.stringify({ ok: true, approval: decided }), json);
        })
        .catch((error: unknown) => {
          const status = error instanceof ApprovalRefused ? 409 : 400;
          const code = error instanceof ApprovalRefused ? error.code : "bad-request";
          if (!res.headersSent) send(res, status, JSON.stringify({ error: error instanceof Error ? error.message : String(error), code, decided: false }), json);
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/alerts/ack") {
      void readBody(req)
        .then((raw) => {
          const body = raw ? (JSON.parse(raw) as { id?: unknown; by?: unknown }) : {};
          const id = typeof body.id === "string" ? body.id.trim() : "";
          const by = typeof body.by === "string" && body.by.trim() ? body.by.trim().slice(0, 80) : "operator";
          if (!id) {
            send(res, 400, JSON.stringify({ error: "id required", writes: false, vendorWrite: false }), "application/json; charset=utf-8");
            return;
          }
          const result = acknowledgeStoredAlert(deskOptions.alertStatePath ?? defaultAlertStatePath(cwd, instanceId), id, by, new Date().toISOString());
          if (!result.found) {
            send(res, 404, JSON.stringify({ error: "unknown alert", id, writes: false, vendorWrite: false }), "application/json; charset=utf-8");
            return;
          }
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              id,
              acknowledgedAt: result.acknowledgedAt,
              writes: false,
              vendorWrite: false,
              phoneHome: false
            }),
            "application/json; charset=utf-8"
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(res, 400, JSON.stringify({ error: message, writes: false, vendorWrite: false }), "application/json; charset=utf-8");
          }
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/flags/raise") {
      if (!isLoopbackPeer(req)) {
        send(
          res,
          403,
          JSON.stringify({ error: "loopback only", writes: false, vendorWrite: false, phoneHome: false }),
          "application/json; charset=utf-8"
        );
        return;
      }
      void readBody(req, 8192)
        .then((raw) => {
          const body = raw ? (JSON.parse(raw) as unknown) : {};
          const raised = writeFieldFlagFile(fieldFlagsDirectory(cwd, instanceId), body);
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              id: `field-flag:${raised.flag.flagId}`,
              flagId: raised.flag.flagId,
              kind: raised.flag.kind,
              severity: raised.flag.severity,
              inventedAccuracy: false,
              writes: false,
              vendorWrite: false,
              phoneHome: false,
              surface: "local-field-flag",
              office_softwares_1_0: false,
              field_softwares_1_0: false
            }),
            "application/json; charset=utf-8"
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(
              res,
              400,
              JSON.stringify({ error: message, writes: false, vendorWrite: false, phoneHome: false }),
              "application/json; charset=utf-8"
            );
          }
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/coverage/layers") {
      void readBody(req)
        .then((raw) => {
          const body = raw ? (JSON.parse(raw) as { layer?: unknown; enabled?: unknown }) : {};
          const layer = typeof body.layer === "string" ? body.layer.trim() : "";
          if (!layer || typeof body.enabled !== "boolean") {
            send(
              res,
              400,
              JSON.stringify({ error: "layer and enabled required", writes: false, vendorWrite: false, autoDispatch: false }),
              "application/json; charset=utf-8"
            );
            return;
          }
          writeCoverageLayer(join(cwd, defaultCoverageLayersPath(instanceId)), layer, body.enabled);
          const coverage = snapshotFor(deskOptions, url, req).coverage;
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              layer,
              enabled: body.enabled,
              layers: coverage.layers,
              writes: false,
              vendorWrite: false,
              phoneHome: false,
              autoDispatch: false,
              live_backends: false
            }),
            "application/json; charset=utf-8"
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(res, 400, JSON.stringify({ error: message, writes: false, vendorWrite: false, autoDispatch: false }), "application/json; charset=utf-8");
          }
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/local-login") {
      void readBody(req)
        .then((raw) => {
          const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          const action = typeof body.action === "string" ? body.action.trim() : "";
          const textOf = (key: string) => (typeof body[key] === "string" ? body[key] : "");
          const at = new Date().toISOString();
          const filePath = join(cwd, defaultLocalLoginPath(instanceId));
          const current = readLocalLogin(filePath);
          const token = readLocalSessionCookie(req);
          let store = current;
          let note = "";
          let entered = false;
          let cookie: string | null = null;
          let sessionToken = token;
          try {
            if (action === "create-first") {
              const created = createFirstUser(current, { name: textOf("name"), password: textOf("password"), role: textOf("role"), at });
              store = created.store;
              note = created.note;
              entered = true;
              sessionToken = created.sessionToken;
              cookie = localSessionSetCookie(created.sessionToken);
            } else if (action === "request-access") {
              const requested = requestAccess(current, { name: textOf("name"), password: textOf("password"), role: textOf("role"), at });
              store = requested.store;
              note = requested.note;
            } else if (action === "sign-in") {
              const signed = signIn(current, { name: textOf("name"), password: textOf("password"), at });
              store = signed.store;
              note = signed.note;
              entered = true;
              sessionToken = signed.sessionToken;
              cookie = localSessionSetCookie(signed.sessionToken);
            } else if (action === "approve") {
              const approved = approveUser(current, { sessionToken: token, userId: textOf("userId"), at });
              store = approved.store;
              note = approved.note;
            } else if (action === "sign-out") {
              store = signOut(current, token);
              note = "Local sign-out on this machine.";
              sessionToken = null;
              cookie = localSessionClearCookie();
            } else {
              throw new Error("unknown local login action");
            }
            writeLocalLogin(filePath, store);
          } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            const status = error instanceof LocalLoginRefused ? 403 : 400;
            if (!res.headersSent) {
              send(
                res,
                status,
                JSON.stringify({
                  error: message,
                  entered: false,
                  hostedIdentityProvider: false,
                  live_backends: false,
                  pilot_started: false,
                  field_claim: false,
                  servicetitanWrite: false,
                  ordersEnabled: false
                }),
                "application/json; charset=utf-8"
              );
            }
            return;
          }
          const view = loadLocalLogin({ cwd, instanceId, sessionToken });
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              entered,
              note,
              signedIn: view.signedIn,
              users: view.users,
              hostedIdentityProvider: false,
              localOnly: true,
              live_backends: false,
              pilot_started: false,
              field_claim: false,
              servicetitanWrite: false,
              ordersEnabled: false
            }),
            "application/json; charset=utf-8",
            cookie ? { "Set-Cookie": cookie } : undefined
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(res, 400, JSON.stringify({ error: message, entered: false, hostedIdentityProvider: false, live_backends: false, pilot_started: false, field_claim: false }), "application/json; charset=utf-8");
          }
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/field/event") {
      void readBody(req)
        .then((raw) => {
          const body = raw ? (JSON.parse(raw) as { kind?: unknown; technicianId?: unknown; jobId?: unknown }) : {};
          const kind = typeof body.kind === "string" ? body.kind.trim() : "";
          if (!FIELD_EVENT_KINDS.includes(kind as FieldEventKind)) {
            send(res, 400, JSON.stringify({ error: "kind must be clock-in, clock-out, meal-start, meal-end, or extended-drive", vendorWrite: false, liveGps: false }), "application/json; charset=utf-8");
            return;
          }
          const technicianId = typeof body.technicianId === "string" ? body.technicianId : "";
          const jobId = typeof body.jobId === "string" ? body.jobId : "";
          const snapshot = snapshotFor(deskOptions, url, req);
          const event = recordFieldEvent({
            cwd,
            instanceId,
            kind: kind as FieldEventKind,
            at: new Date().toISOString(),
            technicianId,
            technicianName: snapshot.fieldShell.techs.find((tech) => tech.id === technicianId.trim())?.name ?? null,
            jobId: jobId || null,
            rosterIds: snapshot.fieldShell.techs.map((tech) => tech.id)
          });
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              event,
              writes: false,
              vendorWrite: false,
              servicetitanWrite: false,
              probooksWrite: false,
              jobberWrite: false,
              liveGps: false,
              live_backends: false,
              pilot_started: false,
              field_claim: false,
              ordersEnabled: false
            }),
            "application/json; charset=utf-8"
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(res, 400, JSON.stringify({ error: message, vendorWrite: false, liveGps: false, ordersEnabled: false }), "application/json; charset=utf-8");
          }
        });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/job-price") {
      void readBody(req, 2_000_000)
        .then(async (raw) => {
          const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          const action = typeof body.action === "string" ? body.action.trim() : "";
          const jobId = typeof body.jobId === "string" ? body.jobId : "";
          const role: AuthorityRole = isDeskRole(body.role) ? body.role : "technician";
          const textOf = (key: string) => (typeof body[key] === "string" ? body[key] : "");
          const numberOf = (key: string, label: string) => {
            const value = body[key];
            const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
            if (!Number.isFinite(parsed)) throw new Error(`${label} must be a number`);
            return parsed;
          };
          let note = "Saved on this desk. Not a supplier order. Not a provider write.";
          let lookup: ReturnType<typeof lookupCatalogPrice> | null = null;
          const sourceId = String(textOf("sourceId"));
          const lookupSku = String(textOf("sku") || textOf("partId") || "unspecified");
          const publicRead = action === "lookup" && sourceId === "supplyhouse" ? await lookupSupplyHousePublic(lookupSku) : null;
          const store = updateJobPrices(cwd, instanceId, (current) => {
            if (action === "attach-part") {
              const attached = attachPart(current, { jobId, sku: String(textOf("sku")), name: String(textOf("name")) });
              note = `Part ${attached.part.sku} attached. Cost is empty until typed. No catalog price was invented. No order was placed.`;
              return attached.store;
            }
            if (action === "set-cost") {
              note = "Typed part cost saved on this desk. This is not a live catalog price.";
              return setPartCost(current, { jobId, partId: String(textOf("partId")), cost: numberOf("cost", "part cost") });
            }
            if (action === "lookup" && publicRead) {
              const viewed = applySupplyHouseLookup(current, {
                jobId,
                sku: lookupSku,
                partId: String(textOf("partId") || ""),
                actorRole: role,
                at: new Date().toISOString(),
                result: publicRead
              });
              lookup = viewed.lookup;
              note = viewed.lookup.note;
              return viewed.store;
            }
            if (action === "lookup" || action === "signin") {
              const viewed = recordCatalogView(current, {
                jobId,
                sourceId,
                sku: lookupSku,
                actorRole: role,
                at: new Date().toISOString()
              });
              lookup = viewed.lookup;
              note = action === "signin" ? viewed.request.note : viewed.lookup.note;
              return viewed.store;
            }
            if (action === "attach-image") {
              note = "Dropped image kept on this machine. No catalog photo was invented.";
              return attachExistingImageFile({
                cwd,
                instanceId,
                store: current,
                jobId,
                partId: String(textOf("partId")),
                fileName: String(textOf("fileName"))
              });
            }
            if (action === "drop-image") {
              const mediaType = String(textOf("mediaType"));
              const encoded = String(textOf("imageBase64"));
              const bytes = Buffer.from(encoded, "base64");
              const saved = saveDroppedImage({ cwd, instanceId, jobId, partId: String(textOf("partId")), mediaType, bytes });
              note = "Dropped image kept on this machine. No catalog photo was invented.";
              return attachExistingImageFile({
                cwd,
                instanceId,
                store: current,
                jobId,
                partId: String(textOf("partId")),
                fileName: saved.relativePath.split(/[/\\]/).pop() ?? ""
              });
            }
            if (action === "set-labor") {
              note = "Labor saved on this desk.";
              return setLabor(current, jobId, numberOf("labor", "labor"));
            }
            if (action === "set-margin") {
              note = "Margin multiplier saved on this desk. Immediate price uses it locally and does not write a provider.";
              return setMargin(current, jobId, numberOf("margin", "margin"));
            }
            if (action === "add-task") {
              note = "Task cost added on this desk.";
              return addTask(current, { jobId, label: String(textOf("label")), amount: numberOf("amount", "task cost") });
            }
            if (action === "add-discount") {
              const kind = textOf("kind");
              if (kind !== "percent" && kind !== "manager" && kind !== "member" && kind !== "coupon") {
                throw new Error("discount kind must be percent, manager, member, or coupon");
              }
              const added = addDiscount(current, {
                jobId,
                kind,
                value: numberOf("value", "discount"),
                locked: kind === "manager" ? true : body.locked === true
              });
              note = added.discount.locked
                ? "Discount added and locked. Only an allowed role can apply it."
                : "Discount added. It is not applied until Apply discount.";
              return added.store;
            }
            if (action === "apply-discount") {
              note = "Discount applied on this desk for the named role. Not a provider write.";
              return applyDiscount(current, {
                jobId,
                discountId: String(textOf("discountId")),
                role,
                actorId: String(textOf("actorId") || role)
              });
            }
            throw new Error("unknown job price action");
          });
          send(
            res,
            200,
            JSON.stringify({
              ok: true,
              note,
              lookup,
              ordersEnabled: false,
              writes: false,
              vendorWrite: false,
              servicetitanWrite: false,
              probooksWrite: false,
              jobberWrite: false,
              live_backends: false,
              pilot_started: false,
              field_claim: false,
              jobs: store.jobs.length
            }),
            "application/json; charset=utf-8"
          );
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          if (!res.headersSent) {
            send(res, 400, JSON.stringify({ error: message, vendorWrite: false, ordersEnabled: false, live_backends: false }), "application/json; charset=utf-8");
          }
        });
      return;
    }
    if (url.pathname === "/api/ollama/advise" && req.method === "POST") {
      if (!canAccessDeskApi(req, deskToken)) {
        send(res, 403, JSON.stringify({ error: "loopback only" }), json);
        return;
      }
      const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
      const originOk = origin ? allowedDeskOrigin(origin, boundPort) : false;
      const tokenOk = tokenMatches(deskToken, req.headers["x-trades-desk-token"]);
      if (!originOk && !tokenOk) {
        send(res, 403, JSON.stringify({ error: "valid Origin or desk token required" }), json);
        return;
      }
      if (origin && !originOk) {
        send(res, 403, JSON.stringify({ error: "cross-origin request refused" }), json);
        return;
      }
      readBody(req, 8192)
        .then(async (raw) => {
          let body: Record<string, unknown> = {};
          if (raw) {
            try {
              body = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              send(res, 400, JSON.stringify({ error: "Invalid JSON body", liveOllama: false }), json);
              return;
            }
          }
          const growth = buildGrowthBoard({
            dataLabel: "local-shop",
            execute: { localOnly: true, publicWorker: false, budgetUsd: 450 },
            adPerformanceLogs: localAdPerformanceLogs(cwd, instanceId)
          });
          const result = await adviseWithOllama({
            mode: parseOllamaMode(body.mode),
            question: typeof body.question === "string" ? body.question : undefined,
            model: typeof body.model === "string" ? body.model : process.env.OLLAMA_MODEL,
            baseUrl: typeof body.baseUrl === "string" ? body.baseUrl : process.env.OLLAMA_BASE_URL,
            snapshot: snapshotFromGrowth(growth)
          }, { dataLabel: "local-shop", allowDockerService: process.env.TRADES_RUNTIME_DOCKER === "1" });
          send(res, 200, JSON.stringify(result), json);
        })
        .catch(() => {
          send(res, 400, JSON.stringify({ error: "Invalid JSON body", liveOllama: false }), json);
        });
      return;
    }
    if ((url.pathname === "/api/growth/execute" || url.pathname === "/api/growth/execute.json") && req.method === "POST") {
      if (!canAccessDeskApi(req, deskToken)) {
        send(res, 403, JSON.stringify({ error: "loopback or desk token required", executed: false }), json);
        return;
      }
      readBody(req, 8192)
        .then((raw) => {
          let body: Record<string, unknown> = {};
          if (raw) {
            try {
              body = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              send(res, 400, JSON.stringify({ error: "Invalid JSON body", executed: false }), json);
              return;
            }
          }
          const headerToken = req.headers["x-trades-desk-token"];
          const bodyToken = typeof body.approvalToken === "string" ? body.approvalToken : "";
          const approved = approvalTokenAccepted(headerToken, deskToken) || approvalTokenAccepted(bodyToken, deskToken);
          if (!approved) {
            send(res, 403, JSON.stringify({ error: "approval token missing or wrong", executed: false }), json);
            return;
          }
          const board = buildGrowthBoard({
            season: parseSeason(body.season, "winter"),
            dataLabel: "local-shop",
            adPerformanceLogs: localAdPerformanceLogs(cwd, instanceId),
            execute: {
              localOnly: true,
              publicWorker: false,
              approvalValidated: true,
              maxDailySpendUsd: body.maxDailySpendUsd == null ? null : Number(body.maxDailySpendUsd),
              budgetUsd: 450
            }
          });
          send(res, 200, JSON.stringify(board), json);
        })
        .catch(() => {
          send(res, 400, JSON.stringify({ error: "Invalid JSON body", executed: false }), json);
        });
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      send(res, 405, JSON.stringify({ error: "method not allowed", write: false }), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname.startsWith("/api/") && !canAccessDeskApi(req, deskToken)) {
      send(res, 403, JSON.stringify({ error: "loopback or desk token required" }), json);
      return;
    }
    if (url.pathname === "/api/growth" || url.pathname === "/api/growth.json") {
      const season = parseSeason(url.searchParams.get("season"), "winter");
      const board = buildGrowthBoard({
        season,
        dataLabel: "local-shop",
        adPerformanceLogs: localAdPerformanceLogs(cwd, instanceId),
        execute: {
          localOnly: true,
          publicWorker: false,
          approvalValidated: false,
          maxDailySpendUsd: null,
          budgetUsd: 450
        }
      });
      send(res, 200, JSON.stringify({ ...board, execute: { ...board.execute, executed: false } }), json);
      return;
    }
    if (url.pathname === "/api/ollama/status") {
      readOllamaStatus({
        baseUrl: process.env.OLLAMA_BASE_URL,
        model: process.env.OLLAMA_MODEL,
        allowDockerService: process.env.TRADES_RUNTIME_DOCKER === "1"
      }).then((status) => send(res, 200, JSON.stringify(status), json)).catch(() => {
        send(res, 200, JSON.stringify({ liveOllama: false, localOnly: true, reachable: false }), json);
      });
      return;
    }
    if (url.pathname === "/api/ollama/advise") {
      const growth = buildGrowthBoard({
        season: "winter",
        dataLabel: "local-shop",
        adPerformanceLogs: localAdPerformanceLogs(cwd, instanceId)
      });
      adviseWithOllama({
        mode: parseOllamaMode(url.searchParams.get("mode")),
        question: url.searchParams.get("q") ?? undefined,
        model: process.env.OLLAMA_MODEL,
        baseUrl: process.env.OLLAMA_BASE_URL,
        snapshot: snapshotFromGrowth(growth)
      }, { dataLabel: "local-shop", allowDockerService: process.env.TRADES_RUNTIME_DOCKER === "1" }).then((result) => send(res, 200, JSON.stringify(result), json)).catch(() => {
        send(res, 200, JSON.stringify({ liveOllama: false, fallback: true, localOnly: true }), json);
      });
      return;
    }
    if (url.pathname === "/api/client-map-5d" || url.pathname === "/api/client-map-5d.json") {
      const seasonParam = url.searchParams.get("season");
      const season = parseMapSeason(seasonParam ?? "all");
      if (season == null) {
        send(res, 400, JSON.stringify({ error: "unknown season", season: seasonParam, rejected: true }), json);
        return;
      }
      const board = buildClientMap5d({
        season,
        metric: parseMapMetric(url.searchParams.get("metric")),
        trade: url.searchParams.get("trade") ?? "all",
        dataLabel: "local-shop"
      });
      send(res, 200, JSON.stringify(board), json);
      return;
    }
    if (url.pathname === "/api/decision-lattice" || url.pathname === "/api/decision-lattice.json") {
      send(res, 200, JSON.stringify(PUBLIC_LATTICE_SAMPLE), json);
      return;
    }
    if (url.pathname === "/api/decision-lattice/verify") {
      send(res, 200, JSON.stringify(verifyDecisionLattice(
        PUBLIC_LATTICE_SAMPLE.lattice.entries,
        PUBLIC_LATTICE_SAMPLE.lattice.genesis,
        { expectedTipHash: PUBLIC_LATTICE_SAMPLE.lattice.tipHash, expectedCount: PUBLIC_LATTICE_SAMPLE.lattice.count }
      )), json);
      return;
    }
    const moduleRoute = MODULE_READ_TOOLS.find((tool) => url.pathname === tool.route || url.pathname === `${tool.route}.json`);
    if (moduleRoute) {
      const board = moduleRoute.build({ cwd, instanceId, now: options.now ?? new Date().toISOString(), config: options.config });
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/health") {
      send(res, 200, JSON.stringify(healthLocal({ cwd })), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/snapshot") {
      const snapshot = snapshotFor(deskOptions, url, req);
      send(res, 200, JSON.stringify(snapshot), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/view") {
      send(res, 200, JSON.stringify(renderDeskView(snapshotFor(deskOptions, url, req))), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/calls/week" || url.pathname === "/api/calls/week.json") {
      const digest = snapshotFor(deskOptions, url, req).callbackWeek;
      const body = JSON.stringify(digest);
      if (req.method === "HEAD") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Disposition": 'attachment; filename="trades-runtime-callback-week.json"',
          "X-Trades-Desk": "local"
        });
        res.end();
        return;
      }
      send(res, 200, body, "application/json; charset=utf-8", {
        "Content-Disposition": 'attachment; filename="trades-runtime-callback-week.json"'
      });
      return;
    }
    if (url.pathname === "/api/stock" || url.pathname === "/api/stock.json") {
      const body = stockJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/drive" || url.pathname === "/api/drive.json") {
      const body = driveJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/performance" || url.pathname === "/api/performance.json") {
      const body = performanceJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/work-together" || url.pathname === "/api/work-together.json") {
      const body = workTogetherJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/inbound-quality.txt") {
      const report = snapshotFor(deskOptions, url, req).inboundQuality;
      send(res, 200, `${report.humanReport}\n`, "text/plain; charset=utf-8", {
        "Content-Disposition": 'inline; filename="inbound-quality.txt"'
      });
      return;
    }
    if (url.pathname === "/api/inbound-quality" || url.pathname === "/api/inbound-quality.json") {
      const report = snapshotFor(deskOptions, url, req).inboundQuality;
      send(res, 200, JSON.stringify(report), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/alert-actions" || url.pathname === "/api/alert-actions.json") {
      const report = snapshotFor(deskOptions, url, req).alertActions;
      send(res, 200, JSON.stringify(report), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/monitoring" || url.pathname === "/api/monitoring.json") {
      const board = snapshotFor(deskOptions, url, req).monitoring;
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/local-login" || url.pathname === "/api/local-login.json") {
      const view = snapshotFor(deskOptions, url, req).localLogin;
      send(res, 200, JSON.stringify(view), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/field" || url.pathname === "/api/field.json") {
      const shell = snapshotFor(deskOptions, url, req).fieldShell;
      send(res, 200, JSON.stringify(shell), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/job-price" || url.pathname === "/api/job-price.json") {
      const board = snapshotFor(deskOptions, url, req).jobPrices;
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/time-tracking" || url.pathname === "/api/time-tracking.json") {
      const board = snapshotFor(deskOptions, url, req).timeTracking;
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/coverage" || url.pathname === "/api/coverage.json") {
      const board = snapshotFor(deskOptions, url, req).coverage;
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (
      url.pathname === "/api/right-tech" ||
      url.pathname === "/api/right-tech.json" ||
      url.pathname === "/api/tech-fit" ||
      url.pathname === "/api/tech-fit.json"
    ) {
      const board = snapshotFor(deskOptions, url, req).rightTech;
      send(res, 200, JSON.stringify(board), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/option-c-start-gate" || url.pathname === "/api/option-c-start-gate.json") {
      const gate = snapshotFor(deskOptions, url, req).optionCStartGate;
      send(res, 200, JSON.stringify(gate), "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/friction" || url.pathname === "/api/friction.json") {
      const body = frictionJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/huddle.json" || (url.pathname === "/api/huddle" && url.searchParams.get("format") === "json")) {
      const body = huddleJson(snapshotFor(deskOptions, url, req));
      send(res, 200, body, "application/json; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/huddle" || url.pathname === "/api/huddle.html") {
      const page = renderPrintableHuddle(snapshotFor(deskOptions, url, req));
      if (req.method === "HEAD") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Trades-Desk": "local" });
        res.end();
        return;
      }
      send(res, 200, page, "text/html; charset=utf-8");
      return;
    }
    if (
      url.pathname === "/api/alerts/digest" ||
      url.pathname === "/api/alerts/digest.json" ||
      url.pathname === "/api/alerts/digest.csv"
    ) {
      const snapshot = snapshotFor(deskOptions, url, req);
      const digest = buildAlertDigest({
        version: snapshot.version,
        generatedAt: snapshot.generatedAt,
        dataLabel: snapshot.dataLabel,
        hits: snapshot.ruleAlerts
      });
      const csv =
        url.pathname.endsWith(".csv") || url.searchParams.get("format") === "csv";
      const filename = csv ? "trades-runtime-alert-digest.csv" : "trades-runtime-alert-digest.json";
      const body = csv ? alertDigestCsv(digest) : JSON.stringify(digest);
      const type = csv ? "text/csv; charset=utf-8" : "application/json; charset=utf-8";
      if (req.method === "HEAD") {
        res.writeHead(200, {
          "Content-Type": type,
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Trades-Desk": "local"
        });
        res.end();
        return;
      }
      send(res, 200, body, type, { "Content-Disposition": `attachment; filename="${filename}"` });
      return;
    }
    if (url.pathname === "/api/receipt") {
      const page = renderPrintableSnapshot(snapshotFor(deskOptions, url, req));
      if (req.method === "HEAD") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Trades-Desk": "local" });
        res.end();
        return;
      }
      send(res, 200, page, "text/html; charset=utf-8");
      return;
    }
    if (url.pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
        "X-Trades-Desk": "local"
      });
      const push = () => {
        const view = renderDeskView(snapshotFor(deskOptions, url, req));
        res.write(`event: snapshot\ndata: ${JSON.stringify(view)}\n\n`);
      };
      push();
      const timer = setInterval(push, DESK_REFRESH_MS);
      req.on("close", () => clearInterval(timer));
      return;
    }
    if (url.pathname === "/" || url.pathname === "/desk") {
      const htmlAuthed = authenticatedDeskHtml(req, deskToken);
      if (!htmlAuthed && dockerModeEnabled() && !isLoopbackPeer(req)) {
        if (!peerAllowedByDockerGateway(req)) {
          send(res, 403, JSON.stringify({ error: "desk unlock refused" }), json);
          return;
        }
        const unlockPage = renderDeskUnlockPage();
        if (req.method === "HEAD") {
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "Content-Security-Policy": DESK_UNLOCK_CSP
          });
          res.end();
          return;
        }
        send(res, 200, unlockPage, "text/html; charset=utf-8", { "Content-Security-Policy": DESK_UNLOCK_CSP });
        return;
      }
      let modulesHtml = "";
      try {
        modulesHtml = renderModulePanels(buildModuleBoards({ cwd, instanceId, now: options.now ?? new Date().toISOString(), config: options.config }));
        modulesHtml += `\n    ${renderMappingCheckPanel(buildMappingCheckBoard(cwd, instanceId, options.config))}`;
      } catch (error) {
        modulesHtml = `<section class="panel"><p class="quiet">Local modules not shown: ${String(error instanceof Error ? error.message : error).replaceAll("<", "&lt;")}</p></section>`;
      }
      const page = renderDeskPage(snapshotFor(deskOptions, url, req), {
        deskToken: htmlAuthed ? deskToken : undefined,
        modulesHtml
      });
      if (req.method === "HEAD") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end();
        return;
      }
      send(res, 200, page, "text/html; charset=utf-8");
      return;
    }
    send(res, 404, JSON.stringify({ error: "not found", surface: "local-operator-desk" }), "application/json; charset=utf-8");
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const address = server.address();
      const bound = typeof address === "object" && address ? address.port : port;
      boundPort = bound;
      if (dockerBind) {
        process.stdout.write(`Docker desk unlock URL: http://127.0.0.1:${bound}/?token=${deskToken}\n`);
      }
      resolve({
        host,
        port: bound,
        deskToken,
        url: `http://${host}:${bound}/`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          })
      });
    });
  });
}
