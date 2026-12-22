import { mkdtempSync, readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "../src/core/hash.js";
import { sha256Canonical } from "../src/core/sha256-hex.js";
import {
  appendLatticeNode,
  emptyDecisionLattice,
  verifyDecisionLattice
} from "../src/domain/decision-lattice.js";
import { SAMPLE_ZIP_CLIENTS, aggregateZipMap, parseMapSeason } from "../src/domain/client-map-5d.js";
import { capacityPace, evaluateExecuteGate } from "../src/domain/growth-engine.js";
import {
  adviseWithOllama,
  assertSafeOllamaBaseUrl,
  OLLAMA_RESPONSE_BYTE_CAP,
  readCappedResponseText
} from "../src/domain/ollama-advisor.js";
import { INSTALL_PS1, INSTALL_SH } from "../src/install/public-scripts.js";
import { isLoopbackAddress, startOperatorDesk } from "../src/desk/server.js";

function localNonLoopbackIpv4(): string {
  const preferred = "172.30.0.2";
  const found: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      const family = String(entry.family);
      if ((family === "IPv4" || family === "4") && !entry.internal) found.push(entry.address);
    }
  }
  if (found.includes(preferred)) return preferred;
  if (found[0]) return found[0];
  throw new Error("Docker Host spoof test needs a non-loopback IPv4 address");
}

function deskHttp(args: {
  host: string;
  port: number;
  path: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        host: args.host,
        port: args.port,
        path: args.path,
        method: args.method ?? "GET",
        headers: args.headers
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") }));
      }
    );
    req.on("error", reject);
    if (args.body) req.write(args.body);
    req.end();
  });
}

const snapshot = {
  revenuePace: "behind",
  truckShortages: ["Van 2 capacitor"],
  tightEtas: ["Tech Electrical tight"],
  topSoldPromos: ["Winter freeze-prevention"],
  unclosedEstimates: ["Q-204"],
  zipDemand: ["60614"]
};

describe("PR70 audit fixes", () => {
  it("binds Docker published ports to loopback and pins the Ollama image", () => {
    const compose = readFileSync("docker-compose.yml", "utf8");
    expect(compose).toContain("127.0.0.1:8787:8787");
    expect(compose).toContain("127.0.0.1:11434:11434");
    expect(compose).not.toMatch(/^\s+-\s+"8787:8787"/m);
    expect(compose).not.toMatch(/^\s+-\s+"11434:11434"/m);
    expect(compose).not.toMatch(/0\.0\.0\.0:\d+/);
    expect(compose).not.toMatch(/^\s+-\s+"\d+:\d+"/m);
    expect(compose).toContain("ollama/ollama:0.40.25");
    expect(compose).not.toContain("ollama/ollama:latest");
  });

  it("omits the desk token from HTML for non-loopback peers and keeps GET growth read-only", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-audit-desk-"));
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const html = await (await fetch(`${desk.url}`)).text();
      expect(html).toContain('meta name="trades-desk-token"');

      const growth = await (await fetch(`${desk.url}api/growth?approvalFlag=true&approvalToken=${desk.deskToken}&maxDailySpendUsd=500`)).json() as {
        execute: { executed: boolean };
      };
      expect(growth.execute.executed).toBe(false);

      const denied = await fetch(`${desk.url}api/growth/execute`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ maxDailySpendUsd: 500 })
      });
      expect(denied.status).toBe(403);

      const approved = await fetch(`${desk.url}api/growth/execute`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-trades-desk-token": desk.deskToken },
        body: JSON.stringify({ maxDailySpendUsd: 500 })
      });
      expect(approved.status).toBe(200);
      const executed = await approved.json() as { execute: { executed: boolean; writeBack: string } };
      expect(executed.execute.executed).toBe(true);
      expect(executed.execute.writeBack).toBe("local-pack-approved");
    } finally {
      await desk.close();
    }
  });

  it("requires POST token validation and ignores GET query approval flags", () => {
    expect(evaluateExecuteGate({
      localOnly: true,
      publicWorker: false,
      budgetUsd: 100,
      approvalValidated: false,
      maxDailySpendUsd: 200
    }).executed).toBe(false);
    expect(evaluateExecuteGate({
      localOnly: true,
      publicWorker: false,
      budgetUsd: 100,
      approvalValidated: true,
      maxDailySpendUsd: 200
    }).executed).toBe(true);
  });

  it("hardens Ollama hosts, redirects, and response caps", async () => {
    expect(assertSafeOllamaBaseUrl("http://127.0.0.1:11434").ok).toBe(true);
    expect(assertSafeOllamaBaseUrl("http://localhost:11434").ok).toBe(true);
    expect(assertSafeOllamaBaseUrl("http://[::1]:11434").ok).toBe(true);
    expect(assertSafeOllamaBaseUrl("http://10.0.0.8:11434").ok).toBe(false);
    expect(assertSafeOllamaBaseUrl("http://evil.local:11434").ok).toBe(false);
    expect(assertSafeOllamaBaseUrl("http://ollama:11434", false, true).ok).toBe(true);

    const oversized = new Response("x".repeat(OLLAMA_RESPONSE_BYTE_CAP + 8), {
      headers: { "content-length": String(OLLAMA_RESPONSE_BYTE_CAP + 8) }
    });
    await expect(readCappedResponseText(oversized)).rejects.toThrow(/byte cap/);

    let sawRedirect: RequestRedirect | undefined;
    const result = await adviseWithOllama(
      { mode: "morning_huddle", snapshot, baseUrl: "http://127.0.0.1:11434" },
      {
        fetchImpl: (async (_url, init) => {
          sawRedirect = init?.redirect;
          return new Response(JSON.stringify({ response: "Stay local." }), { status: 200 });
        }) as typeof fetch
      }
    );
    expect(sawRedirect).toBe("error");
    expect(result.liveOllama).toBe(true);
    expect(result.output).toBe("Stay local.");
  });

  it("requires loopback Origin or desk token on POST /api/ollama/advise and hides JSON parser details", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-audit-ollama-"));
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const noAuth = await fetch(`${desk.url}api/ollama/advise`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "morning_huddle" })
      });
      expect(noAuth.status).toBe(403);

      const badJson = await fetch(`${desk.url}api/ollama/advise`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-trades-desk-token": desk.deskToken },
        body: "{not-json"
      });
      expect(badJson.status).toBe(400);
      expect(await badJson.json()).toEqual({ error: "Invalid JSON body", liveOllama: false });

      const ok = await fetch(`${desk.url}api/ollama/advise`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: desk.url.replace(/\/$/, ""),
          "x-trades-desk-token": desk.deskToken
        },
        body: JSON.stringify({ mode: "morning_huddle" })
      });
      expect(ok.status).toBe(200);
    } finally {
      await desk.close();
    }
  });

  it("requires https origins, SHA-256 verification, lockfile, and npm ci in installers", () => {
    expect(INSTALL_SH).toContain("https://");
    expect(INSTALL_SH).toContain("download.sha256");
    expect(INSTALL_SH).toContain("SHA-256 mismatch");
    expect(INSTALL_SH).toContain("npm ci --ignore-scripts");
    expect(INSTALL_SH).toContain("package-lock.json");
    expect(INSTALL_SH).toContain("npm-shrinkwrap.json");
    expect(INSTALL_SH).toContain("http://127.0.0.1");
    expect(INSTALL_PS1).toContain("download.sha256");
    expect(INSTALL_PS1).toContain("Get-FileHash");
    expect(INSTALL_PS1).toContain("npm ci --ignore-scripts");
    expect(INSTALL_PS1).toContain("npm-shrinkwrap.json");
    expect(INSTALL_PS1).toContain("package-lock.json");
    expect(readFileSync("scripts/install/install.sh", "utf8")).toContain("download.sha256");
    expect(readFileSync("scripts/install/install.sh", "utf8")).toContain("npm-shrinkwrap.json");
    expect(readFileSync("scripts/install/install.ps1", "utf8")).toContain("npm ci --ignore-scripts");
    expect(readFileSync("scripts/install/install.ps1", "utf8")).toContain("npm-shrinkwrap.json");
    expect(JSON.parse(readFileSync("package.json", "utf8")).files).toContain("package-lock.json");
    expect(JSON.parse(readFileSync("package.json", "utf8")).files).toContain("npm-shrinkwrap.json");
  });

  it("detects lattice truncation and rejects invalid nodes", () => {
    let lattice = emptyDecisionLattice();
    lattice = appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:00:00.000Z",
      domain: "gps_dispatch",
      actor: "test",
      input: { call: "demo" },
      originalOptions: [{ id: "a", label: "Tech A", score: 1, metrics: {}, reasons: ["closer"] }],
      chosenOptionId: "a",
      choice: "Tech A",
      rationale: ["rank"]
    });
    expect(lattice.count).toBe(1);
    expect(lattice.tipHash).toBe(lattice.entries[0]?.entryHash);
    expect(verifyDecisionLattice(lattice.entries, lattice.genesis, {
      expectedTipHash: lattice.tipHash,
      expectedCount: lattice.count
    }).valid).toBe(true);
    expect(verifyDecisionLattice([], lattice.genesis, {
      expectedTipHash: lattice.tipHash,
      expectedCount: 1
    }).reason).toMatch(/truncated/);

    expect(() => appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:01:00.000Z",
      domain: "gps_dispatch",
      actor: "test",
      input: {},
      originalOptions: [],
      chosenOptionId: "a",
      choice: "none",
      rationale: ["empty"]
    })).toThrow(/originalOptions/);

    expect(() => appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:01:00.000Z",
      domain: "gps_dispatch",
      actor: "test",
      input: {},
      originalOptions: [{ id: "a", label: "A", score: 1, metrics: {}, reasons: ["a"] }],
      chosenOptionId: "missing",
      choice: "missing",
      rationale: ["bad choice"]
    })).toThrow(/chosenOptionId/);

    expect(() => appendLatticeNode(lattice, {
      timestampIso: "2026-12-19T15:01:00.000Z",
      domain: "not_a_domain" as "gps_dispatch",
      actor: "test",
      input: {},
      originalOptions: [{ id: "a", label: "A", score: 1, metrics: {}, reasons: ["a"] }],
      chosenOptionId: "a",
      choice: "A",
      rationale: ["bad domain"]
    })).toThrow(/unknown lattice domain/);
  });

  it("rejects non-finite numbers, undefined, and non-plain objects in canonical JSON", () => {
    expect(() => sha256Canonical(Number.NaN)).toThrow(/non-finite/);
    expect(() => sha256Canonical(Number.POSITIVE_INFINITY)).toThrow(/non-finite/);
    expect(() => sha256Canonical({ n: Number.NEGATIVE_INFINITY })).toThrow(/non-finite/);
    expect(() => sha256Canonical({ a: undefined })).toThrow(/undefined/);
    expect(() => sha256Canonical([undefined])).toThrow(/undefined/);
    expect(() => sha256Canonical(new Date("2026-12-19T00:00:00.000Z"))).toThrow(/non-plain/);
    expect(() => sha256Canonical(new Map())).toThrow(/non-plain/);
    expect(() => sha256Canonical(new Set())).toThrow(/non-plain/);
    expect(canonicalJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
  });

  it("does not ramp up on high utilization just because openBays >= 2", () => {
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.7, openBays: 3, bookedOut: false }).pace).toBe("hold");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.6, openBays: 1, bookedOut: false }).pace).toBe("ramp_up");
    expect(capacityPace({ closeRate: 0.4, avgTicket: 300, truckUtilization: 0.85, openBays: 2, bookedOut: false }).pace).toBe("throttle_down");
  });

  it("computes 5D Map avg ticket from row tickets, real promo ROI, and rejects unknown seasons", () => {
    expect(parseMapSeason("monsoon")).toBeNull();
    expect(parseMapSeason("winter")).toBe("winter");
    const cells = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "all", metric: "avg_ticket", trade: "all" });
    const lincoln = cells.find((cell) => cell.zip === "60614");
    expect(lincoln).toBeTruthy();
    const rows = SAMPLE_ZIP_CLIENTS.filter((row) => row.zip === "60614");
    const weight = rows.reduce((sum, row) => sum + Math.max(row.quantity, 1), 0);
    const ticketSum = rows.reduce((sum, row) => sum + row.ticket * Math.max(row.quantity, 1), 0);
    expect(lincoln!.avgTicket).toBeCloseTo(ticketSum / weight, 2);
    const roiCells = aggregateZipMap({ rows: SAMPLE_ZIP_CLIENTS, season: "all", metric: "promo_roi", trade: "all" });
    const withPromo = roiCells.find((cell) => cell.recommendedPromo);
    expect(withPromo).toBeTruthy();
    expect(withPromo!.promoRoi).not.toBe(0);
    expect(withPromo!.promoRoi).not.toBe(Math.round(((withPromo!.topItemVolume || 1) / 10) * 100) / 100);
    const promoRows = SAMPLE_ZIP_CLIENTS.filter((row) => row.zip === withPromo!.zip);
    const spend = promoRows.reduce((sum, row) => sum + (row.promoSpendUsd ?? 0), 0);
    const attributed = promoRows.reduce((sum, row) => sum + (row.promoAttributedRevenueUsd ?? row.revenue), 0);
    expect(spend).toBeGreaterThan(0);
    expect(withPromo!.promoRoi).toBeCloseTo((attributed - spend) / spend, 3);
    const zipRois = roiCells.filter((cell) => cell.clientCount > 0).map((cell) => cell.promoRoi);
    expect(zipRois).toHaveLength(7);
    expect(zipRois.every((roi) => roi !== 0)).toBe(true);
    expect(new Set(zipRois).size).toBeGreaterThan(1);
  });

  it("refuses Docker Host spoofing from a non-loopback peer and hides the desk token", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-audit-docker-host-"));
    const previousDocker = process.env.TRADES_RUNTIME_DOCKER;
    const previousGateway = process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    const peer = localNonLoopbackIpv4();
    expect(isLoopbackAddress(peer)).toBe(false);
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    const spoofHost = `127.0.0.1:${desk.port}`;
    const spoofOrigin = `http://127.0.0.1:${desk.port}`;
    try {
      const loopbackHtml = await (await fetch(`${desk.url.replace("0.0.0.0", "127.0.0.1")}`)).text();
      expect(loopbackHtml).toContain('meta name="trades-desk-token"');
      const loopbackApprovals = await (await fetch(`${desk.url.replace("0.0.0.0", "127.0.0.1")}api/approvals`)).json() as { loopback: boolean };
      expect(loopbackApprovals.loopback).toBe(true);

      const spoofedHome = await deskHttp({
        host: peer,
        port: desk.port,
        path: "/",
        headers: { Host: spoofHost }
      });
      expect(spoofedHome.status).toBe(200);
      expect(spoofedHome.body).not.toContain('meta name="trades-desk-token"');

      const denied = [
        await deskHttp({ host: peer, port: desk.port, path: "/api/growth", headers: { Host: spoofHost, Origin: spoofOrigin } }),
        await deskHttp({ host: peer, port: desk.port, path: "/api/approvals", headers: { Host: spoofHost, Origin: spoofOrigin } }),
        await deskHttp({ host: peer, port: desk.port, path: "/api/permissions", headers: { Host: spoofHost, Origin: spoofOrigin } }),
        await deskHttp({
          host: peer,
          port: desk.port,
          path: "/api/growth/execute",
          method: "POST",
          headers: { Host: spoofHost, Origin: spoofOrigin, "content-type": "application/json" },
          body: JSON.stringify({ maxDailySpendUsd: 500 })
        }),
        await deskHttp({
          host: peer,
          port: desk.port,
          path: "/api/ollama/advise",
          method: "POST",
          headers: { Host: spoofHost, Origin: spoofOrigin, "content-type": "application/json" },
          body: JSON.stringify({ mode: "morning_huddle" })
        })
      ];
      for (const response of denied) expect(response.status).toBe(403);

      const tokenHeaders = {
        Host: spoofHost,
        Origin: spoofOrigin,
        "x-trades-desk-token": desk.deskToken
      };
      expect((await deskHttp({ host: peer, port: desk.port, path: "/api/growth", headers: tokenHeaders })).status).toBe(200);
      const approvals = await deskHttp({ host: peer, port: desk.port, path: "/api/approvals", headers: tokenHeaders });
      expect(approvals.status).toBe(200);
      expect(JSON.parse(approvals.body).loopback).toBe(false);
      expect((await deskHttp({ host: peer, port: desk.port, path: "/api/permissions", headers: tokenHeaders })).status).toBe(200);
      expect((await deskHttp({
        host: peer,
        port: desk.port,
        path: "/api/growth/execute",
        method: "POST",
        headers: { ...tokenHeaders, "content-type": "application/json" },
        body: JSON.stringify({ maxDailySpendUsd: 500 })
      })).status).toBe(200);
      expect((await deskHttp({
        host: peer,
        port: desk.port,
        path: "/api/ollama/advise",
        method: "POST",
        headers: { ...tokenHeaders, "content-type": "application/json" },
        body: JSON.stringify({ mode: "morning_huddle" })
      })).status).toBe(200);

      const tokenHome = await deskHttp({
        host: peer,
        port: desk.port,
        path: "/",
        headers: { Host: spoofHost, "x-trades-desk-token": desk.deskToken }
      });
      expect(tokenHome.body).not.toContain('meta name="trades-desk-token"');
    } finally {
      await desk.close();
      if (previousDocker === undefined) delete process.env.TRADES_RUNTIME_DOCKER;
      else process.env.TRADES_RUNTIME_DOCKER = previousDocker;
      if (previousGateway === undefined) delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
      else process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP = previousGateway;
    }
  });
});
