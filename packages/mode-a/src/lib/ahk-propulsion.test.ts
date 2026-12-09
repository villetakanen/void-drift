import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { applyBuildEngines, buildDrain, stabilizerBurn } from "./build-flight";
import { buildMounts } from "./build-renderer";
import { gravityCollectionRate } from "./gravity-collection";
import {
  ASSEMBLED_ION_DEFAULTS,
  ION_REFERENCE_MASS,
  STABILIZER_ENERGY,
  STABILIZER_STRENGTH,
} from "./schemas/ion";
import {
  AHK_LOADOUT,
  buildStats,
  defaultLoadout,
  PARTS,
} from "./schemas/loadout";
import { AHK_STABILIZERS, stabilizerMount } from "./stabilizers";

const idle = { leftThruster: false, rightThruster: false, fire: false };
const left = { ...idle, leftThruster: true };
const right = { ...idle, rightThruster: true };
function ship() {
  return {
    pos: new Vec2(0, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 16,
  };
}

describe("Mk.1 propulsion", () => {
  it("uses the physical side engine and both same-side stabilizer moments", () => {
    const stats = buildStats(AHK_LOADOUT);
    const mount = buildMounts(AHK_LOADOUT)[0];
    const mainLever =
      mount.x * Math.sin(mount.angle) - mount.y * Math.cos(mount.angle);
    const lever = Object.values(AHK_STABILIZERS).reduce(
      (sum, m) => sum + m.x * m.fy + m.y * m.fx,
      0,
    );
    const motion = { velocity: 0 };
    const output = applyBuildEngines(
      ship(),
      AHK_LOADOUT,
      left,
      0.01,
      true,
      {},
      1,
      motion,
    );
    const thrust = ASSEMBLED_ION_DEFAULTS.acceleration * ION_REFERENCE_MASS;
    expect(motion.velocity).toBeCloseTo(
      ((PARTS["heavy-ion"].thrust * mainLever +
        thrust * STABILIZER_STRENGTH * lever) /
        (stats.mass * stabilizerMount(AHK_LOADOUT.chassis).inertiaPerMass)) *
        0.01,
    );
    expect(output.stabilizers[0]).toBeGreaterThan(0);
    expect(output.stabilizers[2]).toBe(output.stabilizers[0]);
    expect(output.stabilizers[1]).toBe(0);
    expect(output.stabilizers[3]).toBe(0);
    const opposite = applyBuildEngines(ship(), AHK_LOADOUT, right, 0.01, true);
    expect(opposite.stabilizers[1]).toBeGreaterThan(0);
    expect(opposite.stabilizers[3]).toBe(opposite.stabilizers[1]);
  });

  it("prices both pairs and fractional braking without reversing spin", () => {
    const spin = 0.001;
    const dt = 0.1;
    const burn = stabilizerBurn(AHK_LOADOUT, idle, spin, dt);
    expect(burn.duty).toBeGreaterThan(0);
    expect(burn.duty).toBeLessThan(1);
    expect(buildDrain(AHK_LOADOUT, idle, spin, dt)).toBeCloseTo(
      0.2 + 2 * burn.duty * STABILIZER_ENERGY * PARTS.ion.draw,
    );
    expect(buildDrain(AHK_LOADOUT, left)).toBeCloseTo(
      0.2 + PARTS["heavy-ion"].draw + 2 * STABILIZER_ENERGY * PARTS.ion.draw,
    );
    const motion = { velocity: spin };
    const output = applyBuildEngines(
      ship(),
      AHK_LOADOUT,
      idle,
      dt,
      true,
      {},
      1,
      motion,
    );
    expect(motion.velocity).toBeCloseTo(0, 10);
    expect(output.stabilizers[1]).toBeGreaterThan(0);
    expect(output.stabilizers[3]).toBe(output.stabilizers[1]);
    expect(
      applyBuildEngines(ship(), AHK_LOADOUT, left, dt, false).stabilizers,
    ).toEqual([0, 0, 0, 0]);
  });

  it("caps turn at 195 degrees per second", () => {
    const motion = { velocity: 0 };
    const craft = ship();
    for (let i = 0; i < 1000; i++)
      applyBuildEngines(craft, AHK_LOADOUT, left, 0.01, true, {}, 1, motion);
    expect(motion.velocity).toBeCloseTo((195 * Math.PI) / 180);
  });

  it("adds built-in gravity generation without changing player coils", () => {
    expect(gravityCollectionRate(AHK_LOADOUT)).toBe(1);
    const player = defaultLoadout("fighter");
    expect(gravityCollectionRate(player)).toBe(0);
    player.hull[0] = "gravity-coil";
    player.hull[1] = "gravity-coil";
    expect(gravityCollectionRate(player)).toBe(2);
    expect(buildDrain(player, idle)).toBe(0.8);
  });
});
