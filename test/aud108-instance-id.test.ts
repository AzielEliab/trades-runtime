import { describe, expect, it } from "vitest";
import { isolateRoot, sanitizeInstanceId } from "../src/spine/runtime-isolate.js";

describe("AUD-108 sanitizeInstanceId traversal containment", () => {
  it("rejects dot, dot-dot, leading dot, consecutive dots, and path separators", () => {
    for (const bad of [".", "..", "...", ".hidden", ".env", "a..b", "../escape", "..\\escape", "a/b", "a\\b", "   "]) {
      expect(() => sanitizeInstanceId(bad), `expected reject for ${JSON.stringify(bad)}`).toThrow(/instance id/);
    }
  });

  it("keeps isolateRoot strictly inside data/runtime for valid local instance ids", () => {
    expect(sanitizeInstanceId("local")).toBe("local");
    expect(sanitizeInstanceId("Shop-01_a.1")).toBe("shop-01_a.1");
    expect(isolateRoot("shop-01")).toBe("data/runtime/shop-01");
  });
});
