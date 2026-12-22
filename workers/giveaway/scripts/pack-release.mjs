#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const workerRoot = join(here, "..");
const repoRoot = join(workerRoot, "..", "..");
const releaseDir = join(workerRoot, "release");
const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
const version = pkg.version;
const filename = `trades-runtime-${version}.tgz`;
const lockPath = join(repoRoot, "package-lock.json");
const shrinkwrapPath = join(repoRoot, "npm-shrinkwrap.json");

if (!existsSync(lockPath)) {
  throw new Error("package-lock.json is required to build the download tarball");
}

mkdirSync(releaseDir, { recursive: true });

// npm pack always strips package-lock.json. npm-shrinkwrap.json is the publishable
// lockfile that npm ci reads, so generate it from the repo lockfile for this pack.
copyFileSync(lockPath, shrinkwrapPath);

try {
  execFileSync("npm", ["pack", "--pack-destination", releaseDir], {
    cwd: repoRoot,
    stdio: "inherit"
  });
} finally {
  if (existsSync(shrinkwrapPath)) {
    unlinkSync(shrinkwrapPath);
  }
}

const packed = readdirSync(releaseDir).find((name) => name.endsWith(".tgz"));
if (!packed) {
  throw new Error("npm pack did not write a .tgz");
}

const packedPath = join(releaseDir, packed);
const destPath = join(releaseDir, filename);
if (packed !== filename) {
  copyFileSync(packedPath, destPath);
}

const bytes = readFileSync(destPath);
if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
  throw new Error(`${filename} is not gzip`);
}

const listing = execFileSync("tar", ["-tzf", destPath], { encoding: "utf8" });
const packedFiles = new Set(listing.split("\n").filter(Boolean));
if (!packedFiles.has("package/npm-shrinkwrap.json") && !packedFiles.has("package/package-lock.json")) {
  throw new Error(`${filename} is missing npm-shrinkwrap.json and package-lock.json`);
}

const sha256 = createHash("sha256").update(bytes).digest("hex");
writeFileSync(
  join(releaseDir, "manifest.json"),
  JSON.stringify(
    {
      product: "trades-runtime",
      version,
      filename,
      bytes: bytes.byteLength,
      sha256,
      author: "Aziel Eliab",
      note: "Built by workers/giveaway/scripts/pack-release.mjs from the TypeScript package. Not a seeded counter."
    },
    null,
    2
  ) + "\n"
);

process.stdout.write(`packed ${filename} ${bytes.byteLength} bytes sha256=${sha256}\n`);
