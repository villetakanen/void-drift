import { initializePlanets, Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { type AhkPilotState, planAhk } from "./ahk-pilot";
import { createStar } from "./game-loop";
import { createAhk, stepGauntletActor } from "./gauntlet";
import { ASSEMBLED_ION_DEFAULTS } from "./schemas/ion";
import { AHK_LOADOUT } from "./schemas/loadout";
import { scoutFlightProfile } from "./scout-predictor";

function fixture() {
  const ship = {
    pos: new Vec2(1300, 540),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 20,
  };
  const actor: AhkPilotState = {
    ship,
    loadout: AHK_LOADOUT,
    resources: { power: 100 },
    angularMotion: { velocity: 0 },
    objective: "attack",
  };
  return {
    actor,
    target: { ...ship, pos: new Vec2(1700, 540), vel: new Vec2(0, 0) },
    star: createStar("G", 960, 540),
    planets: initializePlanets(960, 540),
  };
}

describe("A/H-K planner", () => {
  it("uses the carrier's flight limits and caches the production table", () => {
    const profile = scoutFlightProfile(AHK_LOADOUT, ASSEMBLED_ION_DEFAULTS);
    expect(profile.stats).toMatchObject({
      mass: 137.5,
      poweredCruiseCeiling: 381,
      maxTurn: 195,
      lifeSupportDrain: 0.2,
      coils: 0,
      gravityGeneration: 1,
    });
    expect(profile.speedLimit).toBe(381);
    expect(profile.spinBins.at(-1)).toBeCloseTo((195 * Math.PI) / 180);
    expect(scoutFlightProfile(AHK_LOADOUT, ASSEMBLED_ION_DEFAULTS)).toBe(
      profile,
    );
  });
  it("is deterministic and leaves actor, target and moving planets untouched", () => {
    const { actor, target, star, planets } = fixture();
    const snapshot = JSON.stringify({ actor, target, star, planets });
    const first = planAhk(actor, target, star, planets);
    expect(planAhk(actor, target, star, planets)).toEqual(first);
    expect(JSON.stringify({ actor, target, star, planets })).toBe(snapshot);
    expect(first.candidateCount).toBe(10);
    expect(first.path.length).toBeGreaterThan(1);
  });
  it("advances towards a distant target when already facing it", () => {
    const { actor, target, star } = fixture();
    const plan = planAhk(actor, target, star, []);
    expect(plan.path.at(-1)?.x).toBeGreaterThan(actor.ship.pos.x);
  });
  it("coasts on permanent departure even with remaining power", () => {
    const { actor, target, star, planets } = fixture();
    actor.objective = "depart";
    expect(planAhk(actor, target, star, planets).command).toEqual({
      leftThruster: false,
      rightThruster: false,
      fire: false,
    });
  });
  it("keeps predicted departure latched across a boundary and a later well", () => {
    const { actor, target, star, planets } = fixture();
    star.pos.set(10000, 10000);
    actor.ship.pos.set(2150, 540);
    actor.ship.vel.set(100, 0);
    actor.resources.power = 0.001;
    actor.objective = "energy-retreat";
    const planet = {
      ...planets[0],
      pos: new Vec2(2200, 540),
      orbitCenter: new Vec2(2200, 540),
      orbitRadius: 0,
      orbitSpeed: 0,
      radius: 1,
      mass: 0,
      massWell: undefined,
      well: { reach: 30, strength: 0 },
    };
    const plan = planAhk(actor, target, star, [planet]);
    const withoutWell = planAhk(actor, target, star, []);
    expect(plan.path.at(-1)?.x).toBeGreaterThan(2200);
    expect(plan.path).toEqual(withoutWell.path);
    expect(plan.score).toBeGreaterThan(900000);
  });
  it("turns towards a well behind it and makes progress in live actor flight", () => {
    const { target, star, planets } = fixture();
    star.pos.set(10000, 10000);
    const planet = {
      ...planets[0],
      pos: new Vec2(700, 540),
      orbitCenter: new Vec2(700, 540),
      orbitRadius: 0,
      orbitSpeed: 0,
    };
    const actor = createAhk(0);
    actor.lifecycle = "active";
    actor.objective = "energy-retreat";
    actor.resources.power = 60;
    actor.ship.pos.set(planet.pos.x + 450, planet.pos.y);
    actor.ship.vel.set(0, 0);
    actor.ship.rotation = 0;
    const initialDistance = Math.hypot(
      actor.ship.pos.x - planet.pos.x,
      actor.ship.pos.y - planet.pos.y,
    );
    let maxTurn = 0;
    for (let tick = 0; tick < 240; tick++) {
      const command = planAhk(actor, target, star, [planet]).command;
      stepGauntletActor(actor, command, 1 / 30, star, [planet]);
      maxTurn = Math.max(maxTurn, Math.abs(actor.ship.rotation));
    }
    expect(maxTurn).toBeGreaterThan(0.5);
    expect(
      Math.hypot(
        actor.ship.pos.x - planet.pos.x,
        actor.ship.pos.y - planet.pos.y,
      ),
    ).toBeLessThan(initialDistance - 100);
    expect(actor.resources.power).toBeGreaterThan(0);
  });
  it("evaluates retreat as well as attack without planets", () => {
    const { actor, target, star } = fixture();
    actor.objective = "energy-retreat";
    expect(Number.isFinite(planAhk(actor, target, star, []).score)).toBe(true);
  });
});
