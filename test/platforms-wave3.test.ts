import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WAVE3_KINDS } from "../src/spine/platforms/catalog-wave3.js";
import { PLATFORM_KINDS, PLATFORM_SPECS } from "../src/spine/platforms/catalog.js";
import { mapPlatformDocument } from "../src/spine/platforms/mappings.js";
import { PULL_PLANS } from "../src/spine/platforms/pull-plans.js";
import { runPlatformPull } from "../src/spine/platforms/live-pull.js";
import { admitDropInDocument } from "../src/spine/drop-in.js";

const FIX = join(__dirname, "fixtures/platforms");
const RECEIVED = "2026-10-19T12:00:00.000Z";

describe("wave-3 field apps and distributors", () => {
  it("adds HomePro, the field apps, and 16 distributors as file-drop peers", () => {
    expect(WAVE3_KINDS).toHaveLength(20);
    expect(PLATFORM_KINDS).toContain("jobber");
    expect(PLATFORM_KINDS).toContain("homepro");
    for (const kind of WAVE3_KINDS) {
      const spec = PLATFORM_SPECS[kind];
      expect(spec.api.livePull, kind).toBe(false);
      expect(PULL_PLANS[kind], kind).toBeUndefined();
      expect(spec.honesty).toContain("Not tested against a live tenant.");
      expect(spec.mappingNote.length).toBeGreaterThan(40);
      expect(["documented", "partial", "guessed"]).toContain(spec.mappingConfidence);
      const doc = JSON.parse(readFileSync(join(FIX, `${kind}-export.json`), "utf8")) as Record<string, unknown>;
      expect(mapPlatformDocument(kind, doc).length, kind).toBeGreaterThan(0);
      const admitted = admitDropInDocument(doc, { receivedAt: RECEIVED, preferClass: kind });
      expect(admitted.ok, kind).toBe(true);
      if (admitted.ok) {
        expect(admitted.peerClass).toBe(kind);
        expect(admitted.write).toBe(false);
      }
    }
    expect(PLATFORM_SPECS.homepro.mappingConfidence).toBe("guessed");
    expect(PLATFORM_SPECS.bluon.mappingConfidence).toBe("partial");
    expect(PLATFORM_SPECS["servicetitan-field-app"].mappingConfidence).toBe("partial");
    expect(PLATFORM_SPECS["fieldpiece-app"].mappingConfidence).toBe("guessed");
    expect(PLATFORM_SPECS.ferguson.objectMap.PurchaseOrder).toBe("invoice");
    expect(PLATFORM_SPECS.jobber.api.livePull).toBe(true);
  });

  it("does not fetch for a file-drop distributor", async () => {
    const seen: string[] = [];
    const result = await runPlatformPull({
      kind: "grainger",
      cwd: "/tmp",
      fetchImpl: async (url) => {
        seen.push(url);
        return { ok: true, status: 200, text: async () => "{}" };
      }
    });
    expect(result.outcome).toBe("file-drop-only");
    expect(seen).toEqual([]);
  });
});
