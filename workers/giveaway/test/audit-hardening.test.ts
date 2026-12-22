import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { handleRequest } from "../src/index.js";
import { gzipBytes, makeEnv } from "./helpers.js";
import { OPS_JS, renderOpsApp } from "../src/ops-ui.js";
import { RELEASE_FILENAME } from "../src/identity.js";

const origin = "https://trades-runtime.vibelock.workers.dev";

function hit(path: string, init?: RequestInit): Promise<Response> {
  return handleRequest(new Request(`${origin}${path}`, init), makeEnv());
}

describe("audit hardening", () => {
  it("publishes the tarball SHA-256 and requires GET/HEAD on read-only routes", async () => {
    const sha = await hit("/download.sha256");
    expect(sha.status).toBe(200);
    const body = await sha.text();
    const expected = createHash("sha256").update(Buffer.from(gzipBytes())).digest("hex");
    expect(body).toContain(expected);
    expect(body).toContain(RELEASE_FILENAME);

    for (const path of ["/api/ops/growth.json", "/api/ops/sample.json", "/install.sh", "/install.ps1", "/download.sha256", "/download"]) {
      const res = await hit(path, { method: "POST" });
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("GET, HEAD");
    }
  });

  it("shows inspect-first install commands and verifies installer integrity copy", async () => {
    const home = await (await hit("/")).text();
    const connect = await (await hit("/connect")).text();
    for (const page of [home, connect]) {
      expect(page).toContain("Download and inspect first");
      expect(page).toContain("/download.sha256");
      expect(page).toContain("curl -fsSL");
    }
    const installer = await (await hit("/install.sh")).text();
    expect(installer).toContain("download.sha256");
    expect(installer).toContain("npm ci --ignore-scripts");
    expect(installer).toContain("npm-shrinkwrap.json");
    expect(installer).toContain("package-lock.json");
    expect(installer).toContain("TRADES_RUNTIME_ORIGIN must be https://");
  });

  it("rejects unknown 5D Map seasons and keeps wizard/Ask AI/ZIP label handlers", async () => {
    const bad = await hit("/api/ops/client-map-5d.json?season=monsoon");
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "unknown season", rejected: true });

    const ops = renderOpsApp();
    expect(ops).toContain('id="ollama-preview"');
    expect(ops).toContain('id="ollama-preview-btn"');
    expect(ops).not.toMatch(/<script(?![^>]*\bsrc=)/);
    expect(ops).not.toMatch(/\son[a-z]+=/i);
    expect(OPS_JS).toContain("parseWizardExport");
    expect(OPS_JS).toContain("trades-runtime.wizard.v1");
    expect(OPS_JS).toContain("updateOllamaPreview");
    expect(OPS_JS).toContain('label.setAttribute("data-zip"');
    expect(OPS_JS).toContain('pointer-events", "none"');
    expect(OPS_JS).toContain('.goal[data-horizon="');
    expect(OPS_JS).not.toContain('input.closest("[data-horizon]")');
    expect(OPS_JS).toContain("ui-mode-pro");
  });
});
