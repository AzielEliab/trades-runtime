import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { startOperatorDesk } from "../src/desk/server.js";

describe("local desk expansion routes", () => {
  it("serves growth, ollama, 5D Map, and lattice on loopback", async () => {
    const cwd = mkdtempSync(join(tmpdir(), "trades-expansion-"));
    const desk = await startOperatorDesk({ cwd, port: 0, persistLocalReports: false, persistAlertState: false });
    try {
      const growth = await (await fetch(`${desk.url}api/growth`)).json() as {
        execute: { executed: boolean };
        shadow: { mode: string; projectedLeads: number; costPerBookedJob: number | null };
        adMonitor: unknown[];
        channelCalibration: unknown[];
      };
      expect(growth.shadow.mode).toBe("shadow");
      expect(growth.shadow.projectedLeads).toBeGreaterThanOrEqual(5);
      expect(growth.shadow.projectedLeads).toBeLessThanOrEqual(15);
      expect(growth.shadow.costPerBookedJob).toBeGreaterThan(50);
      expect(growth.execute.executed).toBe(false);
      expect(growth.adMonitor).toEqual([]);
      expect(growth.channelCalibration.length).toBe(6);

      const status = await (await fetch(`${desk.url}api/ollama/status`)).json() as { localOnly: boolean };
      expect(status.localOnly).toBe(true);

      const advise = await (await fetch(`${desk.url}api/ollama/advise?mode=morning_huddle`)).json() as { fallback: boolean; localOnly: boolean };
      expect(advise.localOnly).toBe(true);
      expect(advise.fallback).toBe(true);

      const map = await (await fetch(`${desk.url}api/client-map-5d`)).json() as { mapName: string; modifiesAzielRuntime: boolean };
      expect(map.mapName).toBe("5D Map");
      expect(map.modifiesAzielRuntime).toBe(false);
      const badSeason = await fetch(`${desk.url}api/client-map-5d?season=monsoon`);
      expect(badSeason.status).toBe(400);

      const lattice = await (await fetch(`${desk.url}api/decision-lattice`)).json() as { verify: { valid: boolean }; lattice: { count: number; tipHash: string } };
      expect(lattice.verify.valid).toBe(true);
      expect(lattice.lattice.count).toBeGreaterThan(0);
      const verify = await (await fetch(`${desk.url}api/decision-lattice/verify`)).json() as { valid: boolean; count: number };
      expect(verify.valid).toBe(true);
      expect(verify.count).toBe(lattice.lattice.count);
    } finally {
      await desk.close();
    }
  });
});
