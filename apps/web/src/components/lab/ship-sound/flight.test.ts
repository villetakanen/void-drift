import { describe, expect, it } from "vitest";
import { BURN_IDS, inputAt, TOTAL_TICKS } from "../../../lib/instrument/burns";
import { FITTINGS } from "./fittings";
import { BenchRun } from "./flight";

describe("ship sound flight", () => {
  it("flies every complete canonical burn for every fitting with stable normalized devices", () => {
    for (const fitting of FITTINGS)
      for (const burn of BURN_IDS) {
        const run = new BenchRun(fitting.id);
        let ids: string[] = [];
        let output = false;
        let ignition = false;
        let charge = false;
        let coastTicks = 0;
        for (let tick = 0; tick < TOTAL_TICKS; tick++) {
          const devices = run.step(burn, null);
          expect(
            run.sim.state.status,
            `${fitting.id} ${burn} tick ${tick}`,
          ).toBe("PLAYING");
          expect(run.sim.ticks).toBe(tick + 1);
          expect(devices.length).toBe(run.sim.emitters.length);
          devices.forEach((device, index) => {
            expect(device.output).toBeCloseTo(
              run.sim.emitters[index].output ?? 0,
              10,
            );
            expect(device.charge).toBeCloseTo(
              run.sim.emitters[index].charge ?? 0,
              10,
            );
          });
          const input = inputAt(burn, tick);
          if (!input.left && !input.right) {
            coastTicks++;
          }
          if (!tick) {
            ids = devices.map((device) => device.id);
            expect(
              devices
                .slice(0, run.engines.length)
                .map((device) => [device.id, device.part]),
            ).toEqual(
              run.engines.map((engine) => [
                `engine:${engine.key}`,
                engine.part,
              ]),
            );
          }
          expect(devices.map((device) => device.id)).toEqual(ids);
          expect(new Set(ids).size).toBe(ids.length);
          for (const device of devices) {
            expect(device.output).toBeGreaterThanOrEqual(0);
            expect(device.output).toBeLessThanOrEqual(1);
            expect(device.charge).toBeGreaterThanOrEqual(0);
            expect(device.charge).toBeLessThanOrEqual(1);
            if (device.ignited) expect(device.part).toBe("fusion");
            output ||= device.output > 0;
            charge ||= device.charge > 0;
            ignition ||= device.ignited;
          }
        }
        expect(coastTicks).toBe(
          burn === "course" ? 300 : burn === "turn" ? 60 : 0,
        );
        expect(run.tick).toBe(840);
        expect(output).toBe(true);
        if (fitting.id === "wasp-fission") expect(ignition).toBe(true);
        if (fitting.id.includes("plasma") || fitting.id === "corvette-mixed")
          expect(charge).toBe(true);
      }
  });
  it("fires stabilizers during B3 Weave for every fitting", () => {
    for (const fitting of FITTINGS) {
      const run = new BenchRun(fitting.id);
      const fired = new Set<string>();
      for (let tick = 0; tick < TOTAL_TICKS; tick++) {
        for (const device of run.step("weave", null))
          if (device.part === "stabilizers" && device.output > 0)
            fired.add(device.id);
      }
      expect(fired.has("stabilizer:0"), fitting.id).toBe(true);
    }
  });
  it("coasts without thrust and can be tapped again", () => {
    const run = new BenchRun("wasp-heavy-ion");
    expect(run.step("course", true).some((device) => device.output > 0)).toBe(
      true,
    );
    for (let i = 0; i < 480; i++) {
      const devices = run.step("course", false);
      expect(devices.every((device) => device.output === 0)).toBe(true);
      expect(run.sim.state.status).toBe("PLAYING");
    }
    expect(run.sim.ticks).toBe(481);
    expect(run.step("course", true).some((device) => device.output > 0)).toBe(
      true,
    );
    const restarted = new BenchRun("wasp-heavy-ion");
    expect(
      restarted.step("course", true).some((device) => device.output > 0),
    ).toBe(true);
    expect(restarted.sim.state.status).toBe("PLAYING");
    expect(restarted.sim.ticks).toBe(1);
  });
});
