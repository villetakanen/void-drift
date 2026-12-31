import { CONTACT_HULLS, CollisionWorld, Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { applyBuildEngines } from "./build-flight";
import { buildStats, starterLoadout } from "./schemas/loadout";
import { stabilizerGroup } from "./stabilizers";

const dt = 1 / 240;
const rad = Math.PI / 180;

function flight(lead: number) {
  function make(
    id: "fighter-mk2" | "wasp",
    x: number,
    y: number,
    vx: number,
    spin: number,
  ) {
    const build = starterLoadout(id);
    const stats = buildStats(build);
    return {
      id,
      kind: "dynamic" as const,
      shape: CONTACT_HULLS[id],
      start: { x, y, rotation: 0 },
      end: { x, y, rotation: 0 },
      vx,
      vy: 0,
      spin,
      mass: stats.mass,
      inertia: stats.mass * stabilizerGroup(id).inertiaPerMass,
      maxSpin: 180 * rad,
      build,
    };
  }
  const fighter = make("fighter-mk2", 0, 0, 0, 180 * rad);
  const wasp = make("wasp", -lead, 40, 100, 0);
  const world = new CollisionWorld();
  let hits = 0;
  let damage = 0;
  let first = false;
  let deflection = 0;
  let spin = 0;
  let peakSpin = 0;
  for (let i = 0; i < 480; i++) {
    if (!first) fighter.spin = i * dt < 0.5 ? 180 * rad : 0;
    else
      for (const body of [fighter, wasp]) {
        const ship = {
          pos: new Vec2(body.end.x, body.end.y),
          vel: new Vec2(body.vx, body.vy),
          acc: new Vec2(0, 0),
          rotation: body.end.rotation,
          radius: 1,
        };
        const motion = { velocity: body.spin };
        applyBuildEngines(
          ship,
          body.build,
          { leftThruster: false, rightThruster: false, fire: false },
          dt,
          true,
          {},
          1,
          motion,
          undefined,
          undefined,
          undefined,
          false,
        );
        body.spin = motion.velocity;
        body.vx = ship.vel.x;
        body.vy = ship.vel.y;
      }
    for (const body of [fighter, wasp]) {
      body.start = { ...body.end };
      body.end = {
        x: body.start.x + body.vx * dt,
        y: body.start.y + body.vy * dt,
        rotation: body.start.rotation + body.spin * dt,
      };
    }
    world.resolve([fighter, wasp], dt, (_a, _b, _when, _contact, allowed) => {
      hits++;
      if (allowed) damage += 5;
      first = true;
    });
    if (first && hits === 1 && spin === 0) {
      deflection = Math.atan2(wasp.vy, wasp.vx) / rad;
      spin = wasp.spin / rad;
    }
    if (first) peakSpin = Math.max(peakSpin, Math.abs(wasp.spin / rad));
  }
  return { hits, damage, deflection, spin, peakSpin, forward: wasp.vx };
}

describe("Wasp grazing a turning Fighter", () => {
  it("progresses from a near-undisturbed clip to substantial impacts and exits forward", () => {
    const [tip, shallow, deeper, direct] = [18, 20, 25, 40].map(flight);
    for (const result of [tip, shallow, deeper, direct]) {
      expect(result.hits).toBe(1);
      expect(result.damage).toBe(5);
      expect(result.forward).toBeGreaterThan(50);
    }
    expect(Math.abs(tip.deflection)).toBeLessThan(1);
    expect(Math.abs(tip.peakSpin)).toBeLessThan(5);
    expect(shallow.deflection).toBeGreaterThan(tip.deflection);
    expect(shallow.deflection).toBeLessThan(deeper.deflection);
    expect(shallow.peakSpin).toBeGreaterThan(tip.peakSpin);
    expect(shallow.peakSpin).toBeLessThan(deeper.peakSpin);
    expect(deeper.deflection).toBeGreaterThan(30);
    expect(direct.deflection).toBeGreaterThan(30);
    expect(Math.abs(direct.spin)).toBeGreaterThan(80);
  });
});
