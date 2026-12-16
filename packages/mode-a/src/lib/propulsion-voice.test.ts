import { PropulsionIntervalSchema } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { buildMounts } from "./build-renderer";
import { STABILIZER_STRENGTH } from "./schemas/ion";
import { defaultLoadout, PARTS } from "./schemas/loadout";
import { ShipProfileIdSchema } from "./schemas/ship-profile";
import {
  Simulation,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
  stockSettings,
} from "./simulation";
import { stabilizerGroup } from "./stabilizers";

const idle = { leftThruster: false, rightThruster: false, fire: false };
const both = { ...idle, leftThruster: true, rightThruster: true };
const left = { ...idle, leftThruster: true };

function run(side: "ion" | "plasma" = "ion") {
  const loadout = defaultLoadout("fighter");
  loadout.side = side;
  loadout.aft = ["heavy-ion", "plasma"];
  const sim = new Simulation({
    ...stockSettings("fighter"),
    loadout,
    mode: "practice",
  });
  sim.star.pos.set(100000, 100000);
  sim.planets.length = 0;
  sim.start();
  return sim;
}

describe("physical propulsion intervals", () => {
  it("collects only on request and clears old intervals even when stopped", () => {
    const sim = run();
    sim.step(both);
    expect(sim.propulsion).toHaveLength(0);
    sim.step(both, true);
    expect(sim.propulsion).toHaveLength(SUBSTEP_COUNT);
    sim.step(both, false);
    expect(sim.propulsion).toHaveLength(0);
    sim.step(both, true);
    expect(sim.propulsion[0].start).toBeCloseTo(3 * STEP);
    sim.state.status = "GAME_OVER";
    sim.step(idle, true);
    expect(sim.propulsion).toHaveLength(0);
  });

  it("maps every mounted engine and installed stabilizer to its delivered output", () => {
    for (const chassis of ShipProfileIdSchema.options) {
      const loadout = defaultLoadout(chassis);
      const sim = new Simulation({
        ...stockSettings(chassis),
        loadout,
        mode: "practice",
      });
      sim.star.pos.set(100000, 100000);
      sim.planets.length = 0;
      sim.start();
      sim.step(left, true);
      const outlets = sim.propulsion.at(-1)?.outlets ?? [];
      const mounts = buildMounts(loadout).filter(
        (mount) => mount.part && PARTS[mount.part].category === "E",
      );
      for (const mount of mounts) {
        const expected =
          mount.group === "aft"
            ? sim.engineOutput.aft[mount.index]
            : chassis === "corvette-mk1"
              ? mount.index === 1
                ? sim.engineOutput.side2[mount.y < 0 ? 0 : 1]
                : mount.y < 0
                  ? sim.engineOutput.left
                  : sim.engineOutput.right
              : mount.index === 0
                ? sim.engineOutput.left
                : sim.engineOutput.right;
        expect(
          outlets.find((outlet) => outlet.id === `engine:${mount.key}`)?.load,
        ).toBe(expected);
      }
      const stabilizers = outlets.filter((outlet) =>
        outlet.id.startsWith("stabilizer:"),
      );
      expect(stabilizers).toHaveLength(
        stabilizerGroup(chassis).pairs.length * 2,
      );
      for (const [index, outlet] of stabilizers.entries()) {
        expect(outlet.strength).toBe(STABILIZER_STRENGTH);
        expect(outlet.load).toBe(
          sim.engineOutput.stabilizers[index] / STABILIZER_STRENGTH,
        );
      }
    }
  });

  it("does not report uninstalled optional stabilizers", () => {
    const loadout = defaultLoadout("fighter");
    loadout.stabilizers = false;
    const sim = new Simulation({
      ...stockSettings("fighter"),
      loadout,
      mode: "practice",
    });
    sim.start();
    sim.step(left, true);
    expect(
      sim.propulsion[0].outlets.some((outlet) =>
        outlet.id.startsWith("stabilizer:"),
      ),
    ).toBe(false);
  });
  it("reports separate paired and mixed devices over each substep, without frame accumulation", () => {
    const sim = run();
    sim.step(idle, true);
    expect(sim.propulsion).toHaveLength(SUBSTEP_COUNT);
    expect(
      sim.propulsion.every((interval) =>
        interval.outlets.every((outlet) => outlet.load === 0),
      ),
    ).toBe(true);
    sim.step(both, true);
    expect(sim.propulsion).toHaveLength(SUBSTEP_COUNT);
    sim.propulsion.forEach((interval, i) => {
      expect(PropulsionIntervalSchema.safeParse(interval).success).toBe(true);
      expect(interval.start).toBeCloseTo(STEP + i * SUBSTEP_DT);
      expect(interval.duration).toBe(SUBSTEP_DT);
      const engines = interval.outlets.filter((outlet) =>
        outlet.id.startsWith("engine:"),
      );
      expect(new Set(engines.map((engine) => engine.id)).size).toBe(
        engines.length,
      );
      expect(
        engines.filter((engine) => engine.family === "ion" && engine.load > 0)
          .length,
      ).toBeGreaterThanOrEqual(3);
      expect(engines.some((engine) => engine.family === "other")).toBe(true);
    });
    const snapshot = structuredClone(sim.propulsion);
    expect(sim.propulsion).toEqual(snapshot);
    sim.step(idle, true);
    expect(sim.propulsion).toHaveLength(SUBSTEP_COUNT);
    expect(sim.propulsion[0].start).toBeCloseTo(2 * STEP);
  });
  it("keeps asymmetric main delivery attached to its own outlet", () => {
    const sim = run();
    sim.step(left, true);
    const outlets = sim.propulsion[0].outlets;
    expect(
      outlets.find((outlet) => outlet.id === "engine:left")?.load,
    ).toBeGreaterThan(0);
    expect(outlets.find((outlet) => outlet.id === "engine:right")?.load).toBe(
      0,
    );
  });
  it("distinguishes asymmetric thrust and automatic braking with non-Ion mains", () => {
    const sim = run("plasma");
    sim.step(left, true);
    expect(
      sim.propulsion.some((frame) =>
        frame.outlets.some(
          (outlet) => outlet.id.startsWith("stabilizer:") && outlet.load > 0,
        ),
      ),
    ).toBe(true);
    sim.step(idle, true);
    expect(
      sim.propulsion.some((frame) =>
        frame.outlets.some(
          (outlet) => outlet.id.startsWith("stabilizer:") && outlet.load > 0,
        ),
      ),
    ).toBe(true);
    expect(
      sim.propulsion.every((frame) =>
        frame.outlets
          .filter((outlet) => outlet.id.startsWith("engine:"))
          .every((outlet) => outlet.load === 0),
      ),
    ).toBe(true);
  });
  it("reports no delivery for held input without power", () => {
    const sim = run();
    // Leave practice's unlimited supply and all external collection behind.
    Object.assign(sim.settings, { mode: "survival" });
    sim.state.resources.power = 0;
    sim.step(both, true);
    expect(sim.propulsion).toHaveLength(SUBSTEP_COUNT);
    expect(
      sim.propulsion.every((frame) =>
        frame.outlets.every((outlet) => outlet.load === 0),
      ),
    ).toBe(true);
  });
});
