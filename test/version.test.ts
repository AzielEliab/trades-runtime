import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUNTIME_MANIFEST } from "../src/manifest.js";

const PRODUCT = "1.0.0";
const IDENTITY = "Aziel Eliab";
const PRODUCT_SURFACES = [
  "README.md",
  "IDENTITY.md",
  "package.json",
  "src/manifest.ts",
  "src/cli.ts",
  "docs/cite.json",
  "docs/v1/runtime.json",
  "docs/llms.txt",
  "docs/index.html",
  "docs/GLAMA.md",
  "glama.json",
  "cli/mcp-stdio.mjs",
  "workers/giveaway/src/identity.ts",
  "workers/giveaway/src/catalog.ts",
  "workers/giveaway/src/crawl.ts",
  "workers/giveaway/src/landing.ts",
  "workers/giveaway/wrangler.jsonc"
];

describe("TR-AUDIT-2026-09-18B Option C scaffold + identity version lockstep", () => {
  it("keeps package, manifest, and catalog on 1.0.0", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      version: string;
      author: string;
      scripts?: Record<string, string>;
    };
    const runtime = JSON.parse(readFileSync("docs/v1/runtime.json", "utf8")) as {
      version: string;
      runtime_version: string;
      property_intelligence: string;
      live_backends: boolean;
      pilot_started?: boolean;
      field_launch?: boolean;
      pages?: string;
      honesty?: string;
      author?: string;
      identity?: string;
      launch_options?: {
        C?: { status: string; software?: string; pilot?: string; prep?: string; pilot_started?: boolean };
        D?: { status: string };
      };
    };
    const cite = JSON.parse(readFileSync("docs/cite.json", "utf8")) as {
      version: string;
      author: string;
      identity: string;
      glama_listing?: boolean;
      glama_public_version?: string;
      glama_public_latest?: string;
      glama_note?: string;
      deployed_worker_version?: string;
      observed_live_worker_version?: string;
      observed_live_worker_checked?: string;
      glama_listing_stale?: boolean;
    };

    expect(pkg.version).toBe(PRODUCT);
    expect(RUNTIME_MANIFEST.version).toBe(PRODUCT);
    expect(runtime.version).toBe(PRODUCT);
    expect(runtime.runtime_version).toBe(PRODUCT);
    expect(runtime.property_intelligence).toBe("1.0");
    expect(cite.version).toBe(PRODUCT);
    expect(runtime.live_backends).toBe(false);
    expect(runtime.pilot_started).toBe(false);
    expect(runtime.field_launch).toBe(false);
    expect(runtime.pages).toBe("off");
    expect(RUNTIME_MANIFEST.live_backends).toBe(false);
    expect(RUNTIME_MANIFEST.pilot_started).toBe(false);
    expect(RUNTIME_MANIFEST.field_launch).toBe(false);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/BYO local ServiceTitan \+ ProBooks/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Credentials local only/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Option C code-ready \/ pilot not started/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Option D not started/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Not a live company pilot/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/0\.4\.7 uses current and last part cost/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/0\.4\.8 adds miles driven/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/tracks how employees work together/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not a skill score from revenue alone/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Employee friction rate/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/A silent export stays unknown/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not a hosted HR system/);
    expect(runtime.honesty).toMatch(/Employee friction rate/);
    expect(runtime.honesty).toMatch(/not a hosted HR system/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/0\.4\.9 adds a local inbound quality report/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not an accuracy percent/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Option C remains prep until a human operator starts a real pilot/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Option D stays out of scope/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/0\.4\.10 adds local time tracking/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Suggestions are not a dispatch/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/The Glama listing Latest is still 1\.0\.0-local and does not match this in-repo cite tip 1\.0\.0/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Local Softwares 1\.0/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not a Field 1\.0 claim/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not a live company OS/);
    expect(RUNTIME_MANIFEST.product_label).toBe("Local Softwares 1.0");
    expect(RUNTIME_MANIFEST.track).toBe("L");
    expect(RUNTIME_MANIFEST.field_claim).toBe(false);
    expect(RUNTIME_MANIFEST.company_os_live).toBe(false);
    expect(RUNTIME_MANIFEST.pilot_started).toBe(false);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/without downloading first/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/Glama Latest\/releaseVersion is 1\.0\.0-local/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/does not match the in-repo Softwares cite tip 1\.0\.0/);
    expect(RUNTIME_MANIFEST.honesty).not.toMatch(/The badge matches the Softwares cite tip/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not Office Softwares 1\.0/);
    expect(RUNTIME_MANIFEST.honesty).not.toMatch(/0\.4\.7 redeploy is separately in flight/);
    expect(RUNTIME_MANIFEST.honesty).not.toMatch(/Glama Latest is 0\.4/);
    expect(runtime.honesty).toMatch(/giveaway Worker version pin in this repo moves with the package, the manifest, and glama\.json and is 1\.0\.0/);
    expect(runtime.honesty).toMatch(/The Glama listing Latest is still 1\.0\.0-local and does not match this in-repo cite tip 1\.0\.0/);
    expect(runtime.honesty).toMatch(/without downloading first/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/trainingNeeded/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/not a hosted inventory ERP/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/The giveaway Worker version pin in this repo moves with the package, the manifest, and glama\.json and is 1\.0\.0/);
    expect(RUNTIME_MANIFEST.honesty).toMatch(/This cut does not Make Release/);
    expect(RUNTIME_MANIFEST.honesty).not.toMatch(/pre-0\.4\.4/);
    expect(RUNTIME_MANIFEST.honesty).not.toMatch(/Version remains 0\.3\.4/);
    expect(runtime.honesty).toMatch(/Glama Latest\/releaseVersion is 1\.0\.0-local/);
    expect(runtime.honesty).toMatch(/does not match the in-repo Softwares cite tip 1\.0\.0/);
    expect(runtime.honesty).not.toMatch(/The badge matches the Softwares cite tip/);
    expect(runtime.honesty).toMatch(/BYO local ServiceTitan \+ ProBooks/);
    expect(runtime.honesty).toMatch(/Option C code-ready \/ pilot not started/);
    expect(runtime.honesty).toMatch(/Option D not started/);
    expect(runtime.launch_options?.C?.status).toBe("code-ready-pilot-not-started");
    expect(runtime.launch_options?.C?.software).toBe("code-ready");
    expect(runtime.launch_options?.C?.pilot).toBe("not-started");
    expect(runtime.launch_options?.C?.prep).toBe("local-runbook");
    expect(runtime.launch_options?.C?.pilot_started).toBe(false);
    expect(runtime.launch_options?.D?.status).toBe("not-started");
    expect(RUNTIME_MANIFEST.launch_options.C.status).toBe("code-ready-pilot-not-started");
    expect(RUNTIME_MANIFEST.launch_options.C.pilot_started).toBe(false);
    expect(RUNTIME_MANIFEST.launch_options.C.prep).toBe("local-runbook");
    expect(RUNTIME_MANIFEST.launch_options.D.status).toBe("not-started");
    expect(readFileSync("README.md", "utf8")).toMatch(/\*\*Version:\*\* 1\.0\.0/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-VENDOR-2026-09-25/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-BOT-2026-09-17/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-BYO-2026-09-17/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-AUDIT-2026-09-18C/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-AUDIT-2026-09-18B/);
    expect(readFileSync("README.md", "utf8")).toMatch(/trades-runtime\.vibelock\.workers\.dev/);
    expect(readFileSync("README.md", "utf8")).toMatch(/data\/inbound\/servicetitan/);
    expect(readFileSync("README.md", "utf8")).toMatch(/data\/inbound\/probooks/);
    expect(readFileSync("README.md", "utf8")).toMatch(/data\/inbound\/trades-app/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-DESK-2026-09-25/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-DESK-POLISH-2026-09-25/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-CALLS-2026-09-26/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-HUDDLE-2026-09-26/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-SOFTWARES-2026-09-27/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-DRIVE-2026-09-27/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-QUALITY-2026-09-27/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/inbound-quality/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/alert-actions/);
    expect(readFileSync("README.md", "utf8")).toMatch(/Option C remains prep/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/drive/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/performance/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/work-together/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/friction/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/stock/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/huddle/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/calls\/week\.json/);
    expect(readFileSync("README.md", "utf8")).toMatch(/Latest\/releaseVersion is \*\*1\.0\.0-local\*\*/);
    expect(readFileSync("README.md", "utf8")).toMatch(/does not match the in-repo Softwares cite tip 1\.0\.0/);
    expect(readFileSync("README.md", "utf8")).not.toMatch(/The badge matches the Softwares cite tip/);
    expect(readFileSync("README.md", "utf8")).not.toMatch(/pre-0\.4\.4/);
    expect(readFileSync("README.md", "utf8")).not.toMatch(/\*\*0\.3\.4\*\*/);
    expect(readFileSync("README.md", "utf8")).toMatch(/giveaway Worker version pin is 1\.0\.0/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-1\.0-GATE-2026-09-28/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/time-tracking/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/coverage/);
    expect(readFileSync("README.md", "utf8")).toMatch(/\/api\/right-tech/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-OPS-2026-09-27/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-COMMANDS-2026-09-27/);
    expect(readFileSync("README.md", "utf8")).toMatch(/npx tsx src\/cli\.ts softwares/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-ALERTS-2026-09-25/);
    expect(readFileSync("README.md", "utf8")).toMatch(/TR-OPTION-C-PREP-2026-09-25/);
    expect(readFileSync("README.md", "utf8")).toMatch(/npm run pilot:prep/);
    expect(readFileSync("README.md", "utf8")).toMatch(/data\/runtime\/alerts\.json\.example/);
    expect(readFileSync("README.md", "utf8")).toMatch(/npx tsx src\/cli\.ts desk/);
    expect(readFileSync("README.md", "utf8")).toMatch(/Option C code-ready \/ pilot not started/);
    expect(readFileSync("README.md", "utf8")).toMatch(/Option D not started/);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "probooks-shadow")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "byo-admit-demo")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "engagement-rules")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "shadow-branch")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "settlement-harness")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "shadow-sealed-demo")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "trades-app-shadow")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "drop-in")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "operator-desk")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "call-class")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "huddle-board")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "drive-miles")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "performance-board")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "work-together")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "friction-rate")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "inbound-quality")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "time-tracking")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "coverage-map")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "right-tech")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "alert-actions")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "option-c-start-gate")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "callback-week")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "option-c-prep")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "health-local")).toBe(true);
    expect(RUNTIME_MANIFEST.modules.some((module) => module.slug === "engagement-receipt")).toBe(true);
    const workerPkg = JSON.parse(readFileSync("workers/giveaway/package.json", "utf8")) as {
      version: string;
      author: string;
    };
    const workerWrangler = readFileSync("workers/giveaway/wrangler.jsonc", "utf8");
    expect(workerPkg.version).toBe(PRODUCT);
    expect(workerPkg.author).toBe(IDENTITY);
    expect(workerWrangler).toMatch(/"name": "trades-runtime"/);
    expect(workerWrangler).toMatch(/"binding": "COUNTS"/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/export const VERSION = "1\.0\.0";/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/GLAMA_PUBLIC_VERSION = "1\.0\.0-local";/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/GLAMA_PUBLIC_LATEST = "1\.0\.0-local";/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/DEPLOYED_WORKER_VERSION = "1\.0\.0";/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/OBSERVED_LIVE_WORKER_VERSION = "1\.0\.0"/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/OBSERVED_LIVE_WORKER_CHECKED = "2026-12-18"/);
    expect(readFileSync("workers/giveaway/src/identity.ts", "utf8")).toMatch(/GLAMA_LISTING_STALE = true/);
    expect(readFileSync("README.md", "utf8")).toMatch(/Public giveaway Worker/);
    expect(readFileSync("README.md", "utf8")).toMatch(/glama\.ai\/mcp\/servers\/AzielEliab\/trades-runtime/);
    expect(readFileSync("README.md", "utf8")).toMatch(/docs\/GLAMA\.md/);
    const glama = JSON.parse(readFileSync("glama.json", "utf8")) as {
      maintainers: string[];
      name: string;
      version: string;
      description: string;
      homepage?: string;
      documentation?: string;
    };
    const glamaDocs = readFileSync("docs/GLAMA.md", "utf8");
    expect(glama.maintainers).toEqual(["AzielEliab"]);
    expect(glama.version).toBe(PRODUCT);
    expect(glama.name).toMatch(/Trades Runtime/i);
    expect(glama.description).toMatch(/live_backends false/);
    expect(glama.description).toMatch(/local-first BYO field-trades runtime/);
    expect(glama.description).toMatch(/Aziel Eliab/);
    expect(glama.description).not.toMatch(/Not a hosted company OS/);
    expect(glama.description).not.toMatch(/Not a FragGate/);
    expect(glama.description).not.toMatch(/Zenodo/);
    expect(glama.description).not.toMatch(/AI-coach/i);
    expect(glama.homepage).toBe("https://glama.ai/mcp/servers/AzielEliab/trades-runtime");
    expect(glama.documentation).toBe(
      "https://github.com/AzielEliab/trades-runtime/blob/main/docs/GLAMA.md"
    );
    expect(cite.glama_listing).toBe(false);
    expect(cite.version).toBe("1.0.0");
    expect(cite.glama_public_version).toBe("1.0.0-local");
    expect(cite.glama_public_latest).toBe("1.0.0-local");
    expect(cite.glama_public_version).not.toBe(cite.version);
    expect(cite.deployed_worker_version).toBe("1.0.0");
    expect(cite.observed_live_worker_version).toBe("1.0.0");
    expect(cite.observed_live_worker_checked).toBe("2026-11-13");
    expect(cite.glama_listing_stale).toBe(true);
    expect(cite.glama_note).toContain(
      "Official MCP Registry (io.github.AzielEliab/trades-runtime) is live at 1.0.0"
    );
    expect(cite.glama_note).toContain("Glama's public mirror remains at 1.0.0-local");
    expect(cite.glama_note).toContain("paid Make Release is not used");
    expect(cite.glama_note).not.toContain("Official MCP Registry still measures");
    expect(cite.version).toBe(cite.deployed_worker_version);
    expect(pkg.scripts).toMatchObject({
      mcp: "node cli/mcp-stdio.mjs",
      "pilot:prep": "tsx src/cli.ts pilot-prep",
      "health:local": "tsx src/cli.ts health-local"
    });
    expect(existsSync("cli/mcp-stdio.mjs")).toBe(true);
    expect(existsSync("Dockerfile")).toBe(true);
    expect(existsSync("docs/GLAMA.md")).toBe(true);
    expect(readFileSync("Dockerfile", "utf8")).toMatch(/npm install --omit=dev/);
    expect(readFileSync("Dockerfile", "utf8")).toMatch(/CMD \["node", "cli\/mcp-stdio\.mjs"\]/);
    expect(readFileSync("Dockerfile", "utf8")).toMatch(/Mozilla\/5\.0|TRADES_RUNTIME_URL/);
    expect(glamaDocs).toMatch(/claim-file version \(`1\.0\.0`\)/);
    expect(glamaDocs).toMatch(/Glama Latest\/releaseVersion is 1\.0\.0-local/);
    expect(glamaDocs).toMatch(/does not match the in-repo Softwares cite tip 1\.0\.0/);
    expect(glamaDocs).not.toMatch(/The badge matches the Softwares cite tip/);
    expect(glamaDocs).toMatch(/not Office Softwares 1\.0/);
    expect(glamaDocs).not.toMatch(/pre-0\.4\.4/);
    expect(glamaDocs).not.toMatch(/stays parked/);
    expect(glamaDocs).not.toMatch(/Glama Latest is 0\.4/);
    expect(glamaDocs).not.toMatch(/`0\.3\.3`/);
    expect(glamaDocs).toMatch(/\["npm install --omit=dev"\]/);
    expect(glamaDocs).toMatch(/\["node", "cli\/mcp-stdio\.mjs"\]/);
    expect(glamaDocs).toMatch(/homepage/);
    expect(glamaDocs).toMatch(/documentation/);
    expect(glamaDocs).toMatch(/do \*\*not\*\* treat Install Server as LIVE/);
    expect(glamaDocs).not.toMatch(/Install Server is LIVE/);
    expect(readFileSync("cli/mcp-stdio.mjs", "utf8")).toMatch(/Mozilla\/5\.0/);
    expect(readFileSync("cli/mcp-stdio.mjs", "utf8")).toMatch(/trades-runtime\.vibelock\.workers\.dev\/mcp/);
    expect(pkg.author).toBe(IDENTITY);
    expect(RUNTIME_MANIFEST.author).toBe(IDENTITY);
    expect(RUNTIME_MANIFEST.identity).toBe(IDENTITY);
    expect(runtime.author).toBe(IDENTITY);
    expect(runtime.identity).toBe(IDENTITY);
    expect(cite.author).toBe(IDENTITY);
    expect(cite.identity).toBe(IDENTITY);
  });

  it("records the 2026-12-28 MCP directory status", () => {
    const log = readFileSync("docs/mcp-directories.md", "utf8");
    expect(log).toMatch(/Updated 2026-12-28/);
    expect(log).toContain("### Live");
    expect(log).toContain("### Pending external review");
    expect(log).toContain("### Parked");
    expect(log).toContain("io.github.AzielEliab/trades-runtime at 1.0.0");
    expect(log).toContain("https://mcpmarket.com/server/trades-runtime");
    expect(log).toContain("https://mcpservers.org/servers/azieleliab/trades-runtime");
    expect(log).toContain("https://www.mcphub.space/servers/trades-runtime");
    expect(log).toContain("https://www.mcphub.space/servers/aziel-runtime");
    expect(log).toMatch(/MCPHub\.space \| Not live\. Public page no longer shows the server\. On 2026-12-28 the site returned HTTP 402 DEPLOYMENT_DISABLED/);
    expect(log).not.toMatch(/MCPHub\.space \| Live\. Public page shows the server/);
    expect(log).toContain("Live at 1.0.0-local");
    expect(log).toContain("https://github.com/punkpeye/awesome-mcp-servers/pull/20101");
    expect(log).toContain("https://github.com/docker/mcp-registry/pull/5417");
    expect(log).toMatch(/mcp\.directory \| Submitted\. Pending review/);
    expect(log).toContain("OTP required");
    expect(log).toContain("OIDC sign-in required");
    expect(log).toContain("Vercel checkpoint");
    expect(log).toContain("Submissions paused");
    expect(log).toContain("Paid path only");
    expect(log).not.toContain("Official MCP Registry | Listed and active as io.github.AzielEliab/trades-runtime 1.0.0-local");
  });

  it("locks public identity to Aziel Eliab only", () => {
    expect(existsSync("IDENTITY.md")).toBe(true);
    const identity = readFileSync("IDENTITY.md", "utf8");
    expect(identity).toMatch(/Aziel Eliab only/);
    expect(identity).toMatch(/legal name/);
    expect(identity).toMatch(/home address/);
    expect(identity).toMatch(/county/);
    expect(identity).not.toMatch(/Elroi/);
    expect(readFileSync("README.md", "utf8")).toMatch(/IDENTITY\.md/);
    for (const path of PRODUCT_SURFACES) {
      const text = readFileSync(path, "utf8");
      expect(text).toMatch(/Aziel Eliab/);
      expect(text).not.toMatch(/Elroi/);
    }
  });

  it("lists only canonical communications / pricebook / truck-stock modules", () => {
    expect(existsSync("src/domain/comms.ts")).toBe(false);
    expect(existsSync("src/domain/pricebook-stock.ts")).toBe(false);
    expect(existsSync("src/domain/communications.ts")).toBe(true);
    expect(existsSync("src/domain/pricebook.ts")).toBe(true);
    expect(existsSync("src/domain/truck-stock.ts")).toBe(true);
    const paths = RUNTIME_MANIFEST.modules.map((module) => module.path);
    expect(paths).not.toContain("src/domain/comms.ts");
    expect(paths).not.toContain("src/domain/pricebook-stock.ts");
    expect(paths).toContain("src/domain/communications.ts");
    expect(paths).toContain("src/domain/pricebook.ts");
    expect(paths).toContain("src/domain/truck-stock.ts");
  });

  it("does not ship a Pages deploy workflow", () => {
    expect(existsSync(".github/workflows/pages.yml")).toBe(false);
    const workflows = readdirSync(".github/workflows");
    expect(workflows).toEqual(["ci.yml"]);
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).not.toMatch(/pages:\s*write/);
    expect(ci).not.toMatch(/id-token:\s*write/);
    expect(readFileSync("README.md", "utf8")).toMatch(/intentionally disabled/);
  });
});
