import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { afterEach, describe, expect, it } from "vitest";
import { isLoopbackAddress, startOperatorDesk } from "../src/desk/server.js";

interface DeskResponse {
  status: number;
  body: string;
  headers: Record<string, string | string[] | undefined>;
}

function headerValue(headers: DeskResponse["headers"], name: string): string {
  const value = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(value)) return value.join(", ");
  return value ?? "";
}

function setCookieHeaders(headers: DeskResponse["headers"]): string[] {
  const value = headers["set-cookie"];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function deskHttp(args: {
  host: string;
  port: number;
  path: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  localAddress?: string;
}): Promise<DeskResponse> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        host: args.host,
        port: args.port,
        path: args.path,
        method: args.method ?? "GET",
        headers: args.headers,
        localAddress: args.localAddress
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
            headers: res.headers
          })
        );
      }
    );
    req.setTimeout(1500, () => {
      req.destroy(new Error(`desk HTTP timeout connecting to ${args.host}:${args.port}`));
    });
    req.on("error", reject);
    if (args.body) req.write(args.body);
    req.end();
  });
}

function localIpv4Addresses(): string[] {
  const found: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      const family = String(entry.family);
      if (family === "IPv4" || family === "4") found.push(entry.address);
    }
  }
  return found;
}

async function observeRemoteAddress(connectHost: string, localAddress?: string): Promise<string | null> {
  const server = createServer((req, res) => {
    res.end(req.socket.remoteAddress ?? "");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "0.0.0.0", () => resolve());
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  try {
    const response = await deskHttp({ host: connectHost, port, path: "/", localAddress });
    return response.body.trim() || null;
  } catch {
    return null;
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function pickConnectTarget(
  preferred: string[],
  options: { excludeRemote?: string } = {}
): Promise<{ host: string; remote: string; localAddress?: string }> {
  const local = new Set(localIpv4Addresses());
  const tried = new Set<string>();
  const accept = (observed: string | null): string | null => {
    if (!observed || isLoopbackAddress(observed)) return null;
    const remote = observed.replace(/^::ffff:/, "");
    if (options.excludeRemote && remote === options.excludeRemote) return null;
    return remote;
  };
  for (const candidate of preferred) {
    if (!candidate || tried.has(candidate) || isLoopbackAddress(candidate) || !local.has(candidate)) continue;
    tried.add(candidate);
    const remote = accept(
      (await observeRemoteAddress(candidate, candidate)) ?? (await observeRemoteAddress(candidate))
    );
    if (remote) return { host: candidate, remote, localAddress: candidate };
  }
  for (const candidate of local) {
    if (tried.has(candidate) || isLoopbackAddress(candidate)) continue;
    const remote = accept(await observeRemoteAddress(candidate));
    if (remote) return { host: candidate, remote };
  }
  throw new Error("Docker unlock tests need a non-loopback IPv4 peer");
}

function assertHtmlScriptsParse(html: string): void {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const match of scripts) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/\btype\s*=\s*["']application\/json["']/.test(attrs)) {
      expect(() => JSON.parse(body)).not.toThrow();
      continue;
    }
    expect(() => new Script(body)).not.toThrow();
    expect(() => new Function(body)).not.toThrow();
  }
}

function sessionCookieFrom(response: DeskResponse): string {
  const cookies = setCookieHeaders(response.headers);
  const match = cookies.find((cookie) => cookie.startsWith("trades_desk_session="));
  expect(match).toBeTruthy();
  return match!.split(";")[0]!;
}

const ENV_KEYS = ["TRADES_RUNTIME_DOCKER", "TRADES_RUNTIME_DOCKER_GATEWAY_IP", "TRADES_RUNTIME_DESK_TOKEN"] as const;
const previousEnv: Record<(typeof ENV_KEYS)[number], string | undefined> = {
  TRADES_RUNTIME_DOCKER: process.env.TRADES_RUNTIME_DOCKER,
  TRADES_RUNTIME_DOCKER_GATEWAY_IP: process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP,
  TRADES_RUNTIME_DESK_TOKEN: process.env.TRADES_RUNTIME_DESK_TOKEN
};

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const previous = previousEnv[key];
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
}

afterEach(() => {
  restoreEnv();
});

describe("Docker Compose desk unlock", () => {
  it("keeps localhost port binds, Docker mode, optional token/gateway passthrough, and a pinned Ollama image", () => {
    const compose = readFileSync("docker-compose.yml", "utf8");
    expect(compose).toContain("127.0.0.1:8787:8787");
    expect(compose).toContain("127.0.0.1:11434:11434");
    expect(compose).toContain('TRADES_RUNTIME_DOCKER: "1"');
    expect(compose).toContain("TRADES_RUNTIME_DESK_TOKEN: ${TRADES_RUNTIME_DESK_TOKEN:-}");
    expect(compose).toContain("TRADES_RUNTIME_DOCKER_GATEWAY_IP: ${TRADES_RUNTIME_DOCKER_GATEWAY_IP:-}");
    expect(compose).toContain("ollama/ollama:0.40.25");
    expect(compose).not.toContain("ollama/ollama:latest");
    expect(compose).not.toMatch(/^\s+-\s+"8787:8787"/m);
    expect(compose).not.toMatch(/^\s+-\s+"11434:11434"/m);
  });

  it("uses a custom TRADES_RUNTIME_DESK_TOKEN when it is long enough and ignores a short value", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-token-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    process.env.TRADES_RUNTIME_DESK_TOKEN = "  pinned-desk-token-24chars  ";
    const pinned = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      expect(pinned.deskToken).toBe("pinned-desk-token-24chars");
    } finally {
      await pinned.close();
    }

    process.env.TRADES_RUNTIME_DESK_TOKEN = "too-short-token";
    const generated = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      expect(generated.deskToken).not.toBe("too-short-token");
      expect(generated.deskToken).toMatch(/^[0-9a-f]{48}$/);
    } finally {
      await generated.close();
    }

    process.env.TRADES_RUNTIME_DESK_TOKEN = "pinned desk token with spaces!!";
    const spaced = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      expect(spaced.deskToken).not.toBe("pinned desk token with spaces!!");
      expect(spaced.deskToken).toMatch(/^[0-9a-f]{48}$/);
    } finally {
      await spaced.close();
    }

    process.env.TRADES_RUNTIME_DESK_TOKEN = "pinned-desk-token-24chars\nextra";
    const newline = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      expect(newline.deskToken).not.toContain("\n");
      expect(newline.deskToken).toMatch(/^[0-9a-f]{48}$/);
    } finally {
      await newline.close();
    }
  });

  it("unlocks a Docker bridge peer with a token cookie and keeps Host untrusted", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-unlock-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    delete process.env.TRADES_RUNTIME_DESK_TOKEN;

    const gateway = await pickConnectTarget(["172.17.0.1", "172.30.0.2"]);
    const logs: string[] = [];
    const originalWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array, ...args: unknown[]) => {
      logs.push(String(chunk));
      return originalWrite(chunk as string, ...(args as []));
    }) as typeof process.stdout.write;

    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    process.stdout.write = originalWrite;
    const spoofHost = `127.0.0.1:${desk.port}`;
    const spoofOrigin = `http://127.0.0.1:${desk.port}`;
    try {
      expect(logs.join("")).toContain(`Docker desk unlock URL: http://127.0.0.1:${desk.port}/?token=${desk.deskToken}`);

      const loopbackHome = await (await fetch(`http://127.0.0.1:${desk.port}/`)).text();
      expect(loopbackHome).toContain('meta name="trades-desk-token"');
      const loopbackPermissions = (await (await fetch(`http://127.0.0.1:${desk.port}/api/permissions`)).json()) as {
        loopback: boolean;
      };
      const loopbackApprovals = (await (await fetch(`http://127.0.0.1:${desk.port}/api/approvals`)).json()) as {
        loopback: boolean;
      };
      expect(loopbackPermissions.loopback).toBe(true);
      expect(loopbackApprovals.loopback).toBe(true);

      for (const headers of [{}, { Host: spoofHost }]) {
        const unlockHome = await deskHttp({
          host: gateway.host,
          port: desk.port,
          path: "/",
          headers,
          localAddress: gateway.localAddress
        });
        expect(unlockHome.status).toBe(200);
        expect(unlockHome.body).toContain('<form method="POST" action="/api/desk-unlock">');
        expect(unlockHome.body).toContain("docker compose logs");
        expect(unlockHome.body).not.toContain('meta name="trades-desk-token"');
        expect(unlockHome.body).not.toContain("<script");
        expect(unlockHome.body).not.toMatch(/\son[a-z]+=/i);
        expect(headerValue(unlockHome.headers, "content-security-policy")).toContain("script-src 'self'");
      }

      const denied = [
        await deskHttp({ host: gateway.host, port: desk.port, path: "/api/growth", headers: { Host: spoofHost, Origin: spoofOrigin }, localAddress: gateway.localAddress }),
        await deskHttp({ host: gateway.host, port: desk.port, path: "/api/approvals", headers: { Host: spoofHost, Origin: spoofOrigin }, localAddress: gateway.localAddress }),
        await deskHttp({ host: gateway.host, port: desk.port, path: "/api/permissions", headers: { Host: spoofHost, Origin: spoofOrigin }, localAddress: gateway.localAddress }),
        await deskHttp({
          host: gateway.host,
          port: desk.port,
          path: "/api/growth/execute",
          method: "POST",
          headers: { Host: spoofHost, Origin: spoofOrigin, "content-type": "application/json" },
          body: JSON.stringify({ maxDailySpendUsd: 500 }),
          localAddress: gateway.localAddress
        }),
        await deskHttp({
          host: gateway.host,
          port: desk.port,
          path: "/api/ollama/advise",
          method: "POST",
          headers: { Host: spoofHost, Origin: spoofOrigin, "content-type": "application/json" },
          body: JSON.stringify({ mode: "morning_huddle" }),
          localAddress: gateway.localAddress
        })
      ];
      for (const response of denied) expect(response.status).toBe(403);

      const badQuery = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/?token=wrong",
        localAddress: gateway.localAddress
      });
      expect(badQuery.status).toBe(403);
      expect(setCookieHeaders(badQuery.headers)).toEqual([]);
      expect(badQuery.body).not.toContain(desk.deskToken);

      const badForm = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: "token=wrong",
        localAddress: gateway.localAddress
      });
      expect(badForm.status).toBe(403);
      expect(setCookieHeaders(badForm.headers)).toEqual([]);

      const badJson = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "wrong" }),
        localAddress: gateway.localAddress
      });
      expect(badJson.status).toBe(403);
      expect(setCookieHeaders(badJson.headers)).toEqual([]);

      const queryUnlock = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: `/?token=${desk.deskToken}`,
        localAddress: gateway.localAddress
      });
      expect(queryUnlock.status).toBe(303);
      expect(headerValue(queryUnlock.headers, "location")).toBe("/");
      expect(headerValue(queryUnlock.headers, "cache-control")).toBe("no-store");
      expect(setCookieHeaders(queryUnlock.headers).join("\n")).toContain(
        `trades_desk_session=${desk.deskToken}; HttpOnly; SameSite=Strict; Path=/`
      );

      const formUnlock = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: `token=${encodeURIComponent(desk.deskToken)}`,
        localAddress: gateway.localAddress
      });
      expect(formUnlock.status).toBe(303);
      expect(headerValue(formUnlock.headers, "location")).toBe("/");
      expect(setCookieHeaders(formUnlock.headers).join("\n")).toContain(
        `trades_desk_session=${desk.deskToken}; HttpOnly; SameSite=Strict; Path=/`
      );

      const jsonUnlock = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: desk.deskToken }),
        localAddress: gateway.localAddress
      });
      expect(jsonUnlock.status).toBe(303);
      const cookie = sessionCookieFrom(jsonUnlock);

      const authedHome = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/",
        headers: { Cookie: cookie, Host: spoofHost },
        localAddress: gateway.localAddress
      });
      expect(authedHome.status).toBe(200);
      expect(authedHome.body).toContain(`meta name="trades-desk-token" content="${desk.deskToken}"`);

      const growth = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/growth",
        headers: { Cookie: cookie },
        localAddress: gateway.localAddress
      });
      const approvals = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/approvals",
        headers: { Cookie: cookie },
        localAddress: gateway.localAddress
      });
      const permissions = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/permissions",
        headers: { Cookie: cookie },
        localAddress: gateway.localAddress
      });
      expect(growth.status).toBe(200);
      expect(approvals.status).toBe(200);
      expect(permissions.status).toBe(200);
      expect(JSON.parse(approvals.body).loopback).toBe(false);
      expect(JSON.parse(permissions.body).loopback).toBe(false);

      const cookieOnlyExecute = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/growth/execute",
        method: "POST",
        headers: { Cookie: cookie, "content-type": "application/json" },
        body: JSON.stringify({ maxDailySpendUsd: 500 }),
        localAddress: gateway.localAddress
      });
      expect(cookieOnlyExecute.status).toBe(403);

      const tokenExecute = await deskHttp({
        host: gateway.host,
        port: desk.port,
        path: "/api/growth/execute",
        method: "POST",
        headers: { Cookie: cookie, "content-type": "application/json", "x-trades-desk-token": desk.deskToken },
        body: JSON.stringify({ maxDailySpendUsd: 500 }),
        localAddress: gateway.localAddress
      });
      expect(tokenExecute.status).toBe(200);
    } finally {
      process.stdout.write = originalWrite;
      await desk.close();
    }
  }, 20_000);

  it("rejects a non-gateway peer even with a valid token or cookie when TRADES_RUNTIME_DOCKER_GATEWAY_IP is set", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-gateway-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP = "172.17.0.1";
    delete process.env.TRADES_RUNTIME_DESK_TOKEN;

    const outsider = await pickConnectTarget(["172.30.0.2"], { excludeRemote: "172.17.0.1" });
    expect(outsider.remote).not.toBe("172.17.0.1");

    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const tokenHeaders = { "x-trades-desk-token": desk.deskToken };
      expect(
        (
          await deskHttp({
            host: outsider.host,
            port: desk.port,
            path: `/?token=${desk.deskToken}`,
            localAddress: outsider.localAddress
          })
        ).status
      ).toBe(403);
      expect(
        (
          await deskHttp({
            host: outsider.host,
            port: desk.port,
            path: "/api/desk-unlock",
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token: desk.deskToken }),
            localAddress: outsider.localAddress
          })
        ).status
      ).toBe(403);
      expect(
        (
          await deskHttp({
            host: outsider.host,
            port: desk.port,
            path: "/api/growth",
            headers: tokenHeaders,
            localAddress: outsider.localAddress
          })
        ).status
      ).toBe(403);
      expect(
        (
          await deskHttp({
            host: outsider.host,
            port: desk.port,
            path: "/",
            headers: { Cookie: `trades_desk_session=${desk.deskToken}` },
            localAddress: outsider.localAddress
          })
        ).status
      ).toBe(403);
      expect(
        (
          await deskHttp({
            host: outsider.host,
            port: desk.port,
            path: "/api/permissions",
            headers: { Cookie: `trades_desk_session=${desk.deskToken}` },
            localAddress: outsider.localAddress
          })
        ).status
      ).toBe(403);

      const loopbackHome = await (await fetch(`http://127.0.0.1:${desk.port}/`)).text();
      expect(loopbackHome).toContain('meta name="trades-desk-token"');
    } finally {
      await desk.close();
    }
  }, 20_000);

  it("rejects multibyte UTF-8 desk tokens without crashing the server", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-utf8-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    delete process.env.TRADES_RUNTIME_DESK_TOKEN;
    const peer = await pickConnectTarget(["172.17.0.1", "172.30.0.2"]);
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    const evil = "é".repeat(desk.deskToken.length);
    try {
      const query = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: `/?token=${encodeURIComponent(evil)}`,
        localAddress: peer.localAddress
      });
      expect(query.status).toBe(403);
      expect(setCookieHeaders(query.headers)).toEqual([]);

      const unlock = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: evil }),
        localAddress: peer.localAddress
      });
      expect(unlock.status).toBe(403);
      expect(setCookieHeaders(unlock.headers)).toEqual([]);

      const cookieGet = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/api/growth",
        headers: { Cookie: `trades_desk_session=${encodeURIComponent(evil)}` },
        localAddress: peer.localAddress
      });
      expect(cookieGet.status).toBe(403);

      const headerGet = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/api/growth",
        headers: { "x-trades-desk-token": evil },
        localAddress: peer.localAddress
      });
      expect(headerGet.status).toBe(403);

      const stillUp = await fetch(`http://127.0.0.1:${desk.port}/`);
      expect(stillUp.status).toBe(200);
      expect(await stillUp.text()).toContain('meta name="trades-desk-token"');
    } finally {
      await desk.close();
    }
  }, 20_000);

  it("refuses cookie-only state-changing POSTs from a non-loopback peer", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-cookie-post-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    delete process.env.TRADES_RUNTIME_DESK_TOKEN;
    const peer = await pickConnectTarget(["172.17.0.1", "172.30.0.2"]);
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const unlock = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/api/desk-unlock",
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: desk.deskToken }),
        localAddress: peer.localAddress
      });
      expect(unlock.status).toBe(303);
      const cookie = sessionCookieFrom(unlock);

      const authedHome = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/",
        headers: { Cookie: cookie },
        localAddress: peer.localAddress
      });
      expect(authedHome.status).toBe(200);
      expect(authedHome.body).toContain('meta name="trades-desk-token"');
      expect(authedHome.body).toContain('"x-trades-desk-token": azDeskToken()');
      expect(authedHome.body).toContain("deskMutationHeaders()");

      const cookieOnly = [
        await deskHttp({
          host: peer.host,
          port: desk.port,
          path: "/api/field/event",
          method: "POST",
          headers: { Cookie: cookie, "content-type": "application/json" },
          body: JSON.stringify({ kind: "clock-in", technicianId: "tech-1", jobId: "" }),
          localAddress: peer.localAddress
        }),
        await deskHttp({
          host: peer.host,
          port: desk.port,
          path: "/api/local-login",
          method: "POST",
          headers: { Cookie: cookie, "content-type": "application/json" },
          body: JSON.stringify({ action: "create-first", name: "Owner", password: "local-pass", role: "management" }),
          localAddress: peer.localAddress
        }),
        await deskHttp({
          host: peer.host,
          port: desk.port,
          path: "/api/growth/execute",
          method: "POST",
          headers: { Cookie: cookie, "content-type": "application/json" },
          body: JSON.stringify({ maxDailySpendUsd: 500 }),
          localAddress: peer.localAddress
        }),
        await deskHttp({
          host: peer.host,
          port: desk.port,
          path: "/api/alerts/ack",
          method: "POST",
          headers: { Cookie: cookie, "content-type": "application/json" },
          body: JSON.stringify({ id: "missing", by: "operator" }),
          localAddress: peer.localAddress
        }),
        await deskHttp({
          host: peer.host,
          port: desk.port,
          path: "/api/job-price",
          method: "POST",
          headers: { Cookie: cookie, "content-type": "application/json" },
          body: JSON.stringify({ action: "set-labor", jobId: "job-1", labor: "10" }),
          localAddress: peer.localAddress
        })
      ];
      for (const response of cookieOnly) expect(response.status).toBe(403);

      const tokenHeaders = {
        Cookie: cookie,
        "content-type": "application/json",
        "x-trades-desk-token": desk.deskToken
      };
      expect(
        (
          await deskHttp({
            host: peer.host,
            port: desk.port,
            path: "/api/field/event",
            method: "POST",
            headers: tokenHeaders,
            body: JSON.stringify({ kind: "clock-in", technicianId: "tech-1", jobId: "" }),
            localAddress: peer.localAddress
          })
        ).status
      ).toBe(200);
      expect(
        (
          await deskHttp({
            host: peer.host,
            port: desk.port,
            path: "/api/local-login",
            method: "POST",
            headers: tokenHeaders,
            body: JSON.stringify({ action: "create-first", name: "Owner", password: "local-pass", role: "management" }),
            localAddress: peer.localAddress
          })
        ).status
      ).toBe(200);
      expect(
        (
          await deskHttp({
            host: peer.host,
            port: desk.port,
            path: "/api/growth/execute",
            method: "POST",
            headers: tokenHeaders,
            body: JSON.stringify({ maxDailySpendUsd: 500 }),
            localAddress: peer.localAddress
          })
        ).status
      ).toBe(200);
    } finally {
      await desk.close();
    }
  }, 20_000);

  it("parses every script block in authenticated desk HTML and unlock HTML", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "tr-docker-scripts-"));
    process.env.TRADES_RUNTIME_DOCKER = "1";
    delete process.env.TRADES_RUNTIME_DOCKER_GATEWAY_IP;
    delete process.env.TRADES_RUNTIME_DESK_TOKEN;
    const peer = await pickConnectTarget(["172.17.0.1", "172.30.0.2"]);
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const authed = await (await fetch(`http://127.0.0.1:${desk.port}/`)).text();
      expect(authed).toContain('meta name="trades-desk-token"');
      expect(authed).toContain("<script");
      assertHtmlScriptsParse(authed);

      const unlock = await deskHttp({
        host: peer.host,
        port: desk.port,
        path: "/",
        localAddress: peer.localAddress
      });
      expect(unlock.status).toBe(200);
      expect(unlock.body).toContain('<form method="POST" action="/api/desk-unlock">');
      assertHtmlScriptsParse(unlock.body);
    } finally {
      await desk.close();
    }
  }, 20_000);
});
