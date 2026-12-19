import { initializePlanets, Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { type AhkPilotState, planAhk } from "./ahk-pilot";
import { createStar } from "./game-loop";
import {
  createAhk,
  NO_PILOT_COMMAND,
  stepGauntletActor,
  updateEnemyObjective,
} from "./gauntlet";
import {
  PLAYGROUND_HOSTILE_ARRIVALS,
  playgroundHostileType,
} from "./hostile-encounter";
import { ASSEMBLED_ION_DEFAULTS } from "./schemas/ion";
import { AHK_LOADOUT } from "./schemas/loadout";
import { DRONE_LAUNCHER, ION_CANNON, POINT_DEFENCE } from "./schemas/salvage";
import { scoutFlightProfile } from "./scout-predictor";
import {
  gameSettings,
  Simulation,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
} from "./simulation";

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
  it("predicts translated stellar gravity rather than the unshifted well", () => {
    const { actor, target, star } = fixture();
    actor.resources.power = 0.000001;
    star.massWell = {
      mass: 5250,
      cutoff: 50,
      falloff: "inverse-square",
      radiusDelta: 100,
    };
    const translated = planAhk(actor, target, star, []);
    star.massWell = { ...star.massWell, radiusDelta: 0 };
    const unshifted = planAhk(actor, target, star, []);
    expect(translated.command).toEqual(unshifted.command);
    expect(translated.path[1].x).toBeLessThan(unshifted.path[1].x);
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
  it("approaches and holds the schema-derived standoff zone", () => {
    const { target, star } = fixture();
    star.pos.set(10000, 10000);
    target.pos.set(1500, 540);
    const actor = createAhk(0);
    actor.lifecycle = "active";
    actor.ship.pos.set(600, 540);
    actor.ship.vel.set(0, 0);
    actor.ship.rotation = 0;
    const inner = Math.floor(POINT_DEFENCE.reach) + 1;
    let inBand = 0;
    let minimum = Infinity;
    let command = NO_PILOT_COMMAND;
    // Match Simulation's four physics substeps and eight-tick plan cadence.
    for (let tick = 0; tick < 38 / STEP; tick++) {
      for (let sub = 0; sub < SUBSTEP_COUNT; sub++) {
        if (tick % 8 === 0 && sub === 1)
          command = planAhk(actor, target, star, []).command;
        stepGauntletActor(actor, command, SUBSTEP_DT, star, []);
      }
      const distance = Math.hypot(
        actor.ship.pos.x - target.pos.x,
        actor.ship.pos.y - target.pos.y,
      );
      minimum = Math.min(minimum, distance);
      if (
        tick >= 8 / STEP &&
        distance >= inner &&
        distance <= DRONE_LAUNCHER.range
      )
        inBand++;
    }
    expect(minimum).toBeGreaterThan(POINT_DEFENCE.reach * 0.75);
    expect(inBand / (30 / STEP)).toBeGreaterThanOrEqual(0.9);
  });
  it("opens range after a straight incoming player crosses the inner edge", () => {
    const { target, star } = fixture();
    star.pos.set(10000, 10000);
    const actor = createAhk(0);
    actor.lifecycle = "active";
    actor.ship.pos.set(800, 540);
    actor.ship.vel.set(0, 0);
    actor.ship.rotation = 0;
    target.pos.set(1100, 540);
    target.vel.set(-20, 0);
    const inner = Math.floor(POINT_DEFENCE.reach) + 1;
    let crossed = false;
    let minimum = Infinity;
    let maximumAfterMinimum = 0;
    let command = NO_PILOT_COMMAND;
    for (let tick = 0; tick < 12 / STEP; tick++) {
      updateEnemyObjective(actor, 0, []);
      expect(actor.objective).toBe("attack");
      for (let sub = 0; sub < SUBSTEP_COUNT; sub++) {
        if (tick % 8 === 0 && sub === 1)
          command = planAhk(actor, target, star, []).command;
        stepGauntletActor(actor, command, SUBSTEP_DT, star, []);
        target.pos.x += target.vel.x * SUBSTEP_DT;
      }
      const distance = Math.hypot(
        actor.ship.pos.x - target.pos.x,
        actor.ship.pos.y - target.pos.y,
      );
      if (distance < inner) crossed = true;
      expect(target.pos.x).toBeGreaterThan(actor.ship.pos.x);
      if (crossed) {
        if (distance < minimum) {
          minimum = distance;
          maximumAfterMinimum = distance;
        } else maximumAfterMinimum = Math.max(maximumAfterMinimum, distance);
      }
    }
    expect(crossed).toBe(true);
    expect(maximumAfterMinimum).toBeGreaterThan(inner);
  });
  it("launches a full salvo while staying in the standoff zone", () => {
    const seed = Array.from({ length: 100 }, (_, i) => i).find(
      (i) => playgroundHostileType(i, 0) === "ahk-mk1",
    );
    if (seed === undefined) throw new Error("Expected carrier seed");
    const sim = new Simulation(
      {
        ...gameSettings("wasp"),
        experimental: "On",
        seed,
      },
      PLAYGROUND_HOSTILE_ARRIVALS,
    );
    sim.planets.length = 0;
    sim.star.pos.set(10000, 10000);
    if (!sim.salvage) throw new Error("Expected salvage");
    sim.salvage.nextPass = Infinity;
    sim.salvage.weapons.length = 0;
    sim.start();
    const idle = { leftThruster: false, rightThruster: false, fire: false };
    sim.ticks =
      Math.round(PLAYGROUND_HOSTILE_ARRIVALS.firstArrivalSeconds / STEP) - 1;
    sim.step(idle);
    const actor = sim.opponent;
    if (actor?.kind !== "ahk-mk1") throw new Error("Expected carrier");
    actor.lifecycle = "active";
    actor.ship.pos.set(1300, 540);
    actor.ship.vel.set(0, 0);
    actor.ship.rotation = 0;
    sim.ship.pos.set(1300 + (ION_CANNON.range + DRONE_LAUNCHER.range) / 2, 540);
    sim.ship.vel.set(0, 0);
    let min = Infinity,
      max = 0,
      firstLaunch = 0;
    for (
      let tick = 0;
      tick < 12 / STEP &&
      !(
        sim.droneFlight.drones.length === DRONE_LAUNCHER.airborneLimit &&
        sim.droneFlight.drones.every((drone) => drone.released)
      );
      tick++
    ) {
      sim.step(idle);
      // Preserve naturally released drones away from the player so detonation
      // does not free slots before the full salvo has cleared the carrier.
      for (const drone of sim.droneFlight.drones) {
        if (drone.released)
          Object.assign(drone, { x: 1800, y: 900, vx: 0, vy: 0 });
      }
      const distance = Math.hypot(
        actor.ship.pos.x - sim.ship.pos.x,
        actor.ship.pos.y - sim.ship.pos.y,
      );
      min = Math.min(min, distance);
      max = Math.max(max, distance);
      if (!firstLaunch && sim.droneFlight.drones.length) firstLaunch = distance;
    }
    expect(min).toBeGreaterThanOrEqual(Math.floor(POINT_DEFENCE.reach) + 1);
    expect(max).toBeLessThanOrEqual(DRONE_LAUNCHER.range);
    expect(firstLaunch).toBeGreaterThan(ION_CANNON.range);
    expect(sim.droneFlight.drones).toHaveLength(DRONE_LAUNCHER.airborneLimit);
    expect(sim.droneFlight.drones.every((drone) => drone.released)).toBe(true);
  });
  it("evaluates retreat as well as attack without planets", () => {
    const { actor, target, star } = fixture();
    actor.objective = "energy-retreat";
    expect(Number.isFinite(planAhk(actor, target, star, []).score)).toBe(true);
  });
});
