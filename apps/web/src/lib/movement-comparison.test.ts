import { Vec2 } from "@void-drift/core";
import {
  AHK_CHASSIS,
  ASSEMBLED_ION_DEFAULTS,
  applyBuildEngines,
  buildStats,
  CHASSIS,
  DRONE_BODY,
  defaultLoadout,
  ION_REFERENCE_MASS,
  PARTS,
  SHIP_PROFILES,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  movementBurnTimes,
  movementComparisonRows,
} from "./movement-comparison";

describe("movement comparison", () => {
  it("follows the Hangar fleet order, then hostile and other bodies", () => {
    expect(movementComparisonRows.map((row) => row.id)).toEqual([
      ...SHIP_PROFILES.map(({ id }) => id),
      "ahk-mk1",
      "drone",
      "derelict",
    ]);
    expect(
      movementComparisonRows
        .slice(-2)
        .every((row) => row.chassis === undefined),
    ).toBe(true);
  });

  it("uses the analytical discrete ion burn and bare chassis values", () => {
    for (const row of movementComparisonRows.slice(0, -2)) {
      const chassis =
        row.id === "ahk-mk1"
          ? AHK_CHASSIS
          : CHASSIS[row.chassis as keyof typeof CHASSIS];
      const acceleration =
        (ASSEMBLED_ION_DEFAULTS.acceleration *
          ION_REFERENCE_MASS *
          (PARTS.ion.ion?.strength ?? 0)) /
        (chassis.mass + PARTS.ion.mass);
      const ceiling = chassis.baseSpeed + PARTS.ion.speedContribution;
      expect(row.mass).toBe(chassis.mass);
      expect(row.baseSpeed).toBe(chassis.baseSpeed);
      expect(row.initialAcceleration).toBeCloseTo(acceleration);
      const speeds = row.burnSpeeds as readonly number[];
      movementBurnTimes.forEach((time, index) => {
        const impulses = Math.round(time / STEP) * SUBSTEP_COUNT;
        expect(speeds[index]).toBeCloseTo(
          ceiling *
            (1 - (1 - (acceleration * SUBSTEP_DT) / ceiling) ** impulses),
        );
      });
    }
  });

  it("turns clockwise with stabilizers alone, independent of fitted engines", () => {
    const build = { ...defaultLoadout("fighter"), stabilizers: true };
    const stats = { ...buildStats(build), mass: CHASSIS.fighter.mass };
    const makeBody = () => ({
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 1,
    });
    const turn = (side: typeof build.side) => {
      const ship = makeBody();
      const motion = { velocity: 0 };
      const output = applyBuildEngines(
        ship,
        { ...build, side },
        { leftThruster: true, rightThruster: false, fire: false },
        SUBSTEP_DT,
        true,
        {},
        1,
        motion,
        ASSEMBLED_ION_DEFAULTS,
        PARTS,
        stats,
        false,
      );
      expect(output.left).toBe(0);
      expect(output.right).toBe(0);
      expect(motion.velocity).toBeGreaterThan(0);
      return motion.velocity;
    };
    expect(turn("ion")).toBe(turn("fusion"));
    expect(
      movementComparisonRows.find((row) => row.id === "fighter")?.turn,
    ).toBeCloseTo(ASSEMBLED_ION_DEFAULTS.maxTurn);
    expect(
      movementComparisonRows.find((row) => row.id === "ahk-mk1")?.turn,
    ).toBeCloseTo(AHK_CHASSIS.maxTurn ?? ASSEMBLED_ION_DEFAULTS.maxTurn);
  });

  it("measures the Drone with one Light ion and its own stabilizers", () => {
    const drone = movementComparisonRows.find((row) => row.id === "drone");
    if (!drone) throw new Error("Missing drone");
    const acceleration =
      (ASSEMBLED_ION_DEFAULTS.acceleration *
        ION_REFERENCE_MASS *
        (PARTS.ion.ion?.strength ?? 0)) /
      (DRONE_BODY.mass + PARTS.ion.mass);
    const ceiling = DRONE_BODY.baseSpeed + PARTS.ion.speedContribution;
    expect(drone.mass).toBe(DRONE_BODY.mass);
    expect(drone.baseSpeed).toBe(DRONE_BODY.baseSpeed);
    expect(drone.turn).toBeCloseTo(DRONE_BODY.maxTurn);
    expect(drone.initialAcceleration).toBeCloseTo(acceleration);
    const speeds = drone.burnSpeeds as readonly number[];
    expect(speeds).toHaveLength(movementBurnTimes.length);
    movementBurnTimes.forEach((time, index) => {
      const impulses = Math.round(time / STEP) * SUBSTEP_COUNT;
      expect(speeds[index]).toBeCloseTo(
        ceiling * (1 - (1 - (acceleration * SUBSTEP_DT) / ceiling) ** impulses),
      );
    });
    expect(drone.note).toContain("Experimental centered Light ion");
    expect(drone.note).toContain("accepts no fitting");
    expect(drone.boundary).toContain("keeps its velocity");
  });

  it("explains experimental fittings and distinct body rules", () => {
    const row = (id: string) => {
      const found = movementComparisonRows.find((entry) => entry.id === id);
      if (!found) throw new Error(`Missing row ${id}`);
      return found;
    };
    expect(row("wasp").note).toBeUndefined();
    expect(row("fiddler").note).toContain("Experimental");
    expect(row("ahk-mk1").note).toContain("combat fitting excluded from both");
    expect(row("ahk-mk1").boundary).toContain("depleted energy");
    expect(row("derelict").turn).toBe("No stabilizers");
    expect(row("derelict").burnSpeeds).toBe("No engine");
  });
});
