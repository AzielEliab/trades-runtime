import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { INSTALL_PS1, INSTALL_SH } from "../src/install/public-scripts.js";

const repoRoot = process.cwd();
const packScript = join(repoRoot, "workers/giveaway/scripts/pack-release.mjs");
const tarballPath = join(repoRoot, "workers/giveaway/release/trades-runtime-1.0.0.tgz");

function installerLockfilePresent(dir: string): boolean {
  return existsSync(join(dir, "npm-shrinkwrap.json")) || existsSync(join(dir, "package-lock.json"));
}

describe("download tarball lockfile", () => {
  it("packs npm-shrinkwrap.json and lets npm ci --ignore-scripts run from the extract", () => {
    execFileSync(process.execPath, [packScript], { cwd: repoRoot, stdio: "pipe" });
    expect(existsSync(tarballPath)).toBe(true);

    const listing = execFileSync("tar", ["-tzf", tarballPath], { encoding: "utf8" });
    const packedFiles = listing.split("\n").filter(Boolean);
    expect(
      packedFiles.includes("package/npm-shrinkwrap.json") || packedFiles.includes("package/package-lock.json")
    ).toBe(true);
    expect(packedFiles).toContain("package/npm-shrinkwrap.json");

    const extractDir = mkdtempSync(join(tmpdir(), "trades-runtime-pack-"));
    try {
      execFileSync("tar", ["-xzf", tarballPath, "-C", extractDir]);
      const packageDir = join(extractDir, "package");
      expect(existsSync(join(packageDir, "package.json"))).toBe(true);
      expect(installerLockfilePresent(packageDir)).toBe(true);

      const shrinkwrap = JSON.parse(readFileSync(join(packageDir, "npm-shrinkwrap.json"), "utf8")) as {
        lockfileVersion?: number;
        packages?: Record<string, unknown>;
      };
      expect(shrinkwrap.lockfileVersion).toBeGreaterThanOrEqual(2);
      expect(shrinkwrap.packages).toBeTruthy();

      expect(INSTALL_SH).toContain("npm-shrinkwrap.json or package-lock.json is required for npm ci.");
      expect(INSTALL_PS1).toContain("npm-shrinkwrap.json or package-lock.json is required for npm ci.");
      expect(readFileSync(join(repoRoot, "scripts/install/install.sh"), "utf8")).toContain(
        "npm-shrinkwrap.json or package-lock.json is required for npm ci."
      );

      execFileSync("npm", ["ci", "--ignore-scripts", "--dry-run"], {
        cwd: packageDir,
        stdio: "pipe",
        env: { ...process.env, npm_config_fund: "false", npm_config_audit: "false" }
      });
    } finally {
      rmSync(extractDir, { recursive: true, force: true });
    }
  }, 120_000);
});
