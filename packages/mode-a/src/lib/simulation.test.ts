import { STANDARD_SUN, SURVIVAL_CONFIG } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { gameSettings, Simulation, stockSettings } from "./simulation";
import { generateSolarSystem } from "./solar-system";
import { GRAVITY_TUNING } from "./tuning";
import { applyYellowFamilyProfile } from "./yellow-star-family";

const both = { leftThruster: true, rightThruster: true, fire: false };
const idle = { leftThruster: false, rightThruster: false, fire: false };

describe("flight contract", () => {
  it("selects seasonal geometry only for Survival with Playground Off", () => {
    const settings = gameSettings("wasp");
    const ranked = new Simulation({
      ...settings,
      mode: "survival",
      arrival: true,
    });
    expect(ranked.arenaRadius).toBe(1200);
    const frozen = generateSolarSystem(
      { seed: settings.seed, centerX: 960, centerY: 540 },
      true,
    );
    expect(ranked.star).toEqual(frozen.star);
    expect(ranked.planets).toEqual(frozen.planets);
    expect(
      Math.hypot(ranked.ship.pos.x - 960, ranked.ship.pos.y - 540),
    ).toBeCloseTo(1180);
    for (const mode of [
      "practice",
      "derelicts",
      "gauntlet",
      "survival",
    ] as const) {
      const sim = new Simulation({
        ...settings,
        mode,
        experimental: "On",
        arrival: true,
      });
      expect(sim.arenaRadius).toBe(1600);
      if (mode !== "practice")
        expect(
          Math.hypot(sim.ship.pos.x - 960, sim.ship.pos.y - 540),
        ).toBeCloseTo(1580);
    }
    for (const mode of ["practice", "derelicts", "gauntlet"] as const)
      expect(new Simulation({ ...settings, mode }).arenaRadius).toBe(1600);
  });
  it("selects seeded worlds or stamped Sirius B at launch and reports the actual type", () => {
    const settings = gameSettings("wasp");
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const gauntlet = new Simulation({ ...settings, seed, mode: "gauntlet" });
      const stamped = generateSolarSystem({ seed, starSelection: "sirius-b" });
      expect(gauntlet.star).toEqual(stamped.star);
      expect(gauntlet.planets).toEqual(stamped.planets);
      expect(gauntlet.star.name).toBe("Sirius B");
      expect(gauntlet.state.sunType).toBe("D");
      for (const mode of ["derelicts", "survival"] as const) {
        const sim = new Simulation({
          ...settings,
          seed,
          mode,
          experimental: "On",
        });
        const seeded = generateSolarSystem({ seed });
        expect(sim.star).toEqual(seeded.star);
        expect(sim.state.sunType).toBe(sim.star.type);
        seen.add(sim.star.type);
      }
      const ranked = new Simulation({
        ...settings,
        seed,
        mode: "survival",
        experimental: "Off",
      });
      expect(ranked.star).toEqual(generateSolarSystem({ seed }, true).star);
      expect(ranked.state.sunType).toBe("G");
    }
    expect(seen).toEqual(new Set(["G", "D"]));
    const practice = new Simulation({ ...settings, mode: "practice" });
    expect(practice.state.sunType).toBe("G");
  });
  it("crosses Sirius B's collection and damage fields in gameplay", () => {
    const sim = new Simulation({ ...gameSettings(), mode: "gauntlet" });
    sim.planets.length = 0;
    sim.opponents.length = 0;
    sim.start();
    sim.state.resources.power = 50;
    const { collectionField, damageField } = sim.star;
    if (!collectionField || !damageField)
      throw new Error("Sirius B requires collection and damage fields");
    const c = collectionField.reach;
    const h = damageField.reach;
    const sample = (radius: number) => {
      sim.ship.pos.set(sim.star.pos.x + radius, sim.star.pos.y);
      sim.ship.vel.set(0, 0);
      const before = { ...sim.state.resources };
      sim.step(idle);
      return {
        power: sim.state.resources.power - before.power,
        hull: sim.state.resources.hull - before.hull,
      };
    };
    const outside = sample(c + 10);
    const safe = sample((c + h) / 2);
    const hazardous = sample((h + sim.star.radius) / 2);
    expect(safe.power).toBeGreaterThan(outside.power);
    expect(safe.hull).toBe(0);
    expect(hazardous.power).toBeGreaterThan(outside.power);
    expect(hazardous.hull).toBeLessThan(0);
  });
  it("numbers a generated system's planets outward and contiguously from 1", () => {
    const survival = new Simulation(gameSettings("wasp"));
    const outward = [...survival.planets].sort(
      (a, b) => a.orbitRadius - b.orbitRadius,
    );
    expect(outward.map((planet) => planet.systemPosition)).toEqual(
      outward.map((_, index) => index + 1),
    );
  });
  it("slows a Practice ship in The Cradle's air and keeps its hull full", () => {
    const fly = (withAir: boolean) => {
      const sim = new Simulation({ ...stockSettings(), mode: "practice" });
      sim.start();
      const cradle = sim.planets.find((planet) => planet.id === "cradle");
      if (!cradle?.atmosphere) throw new Error("The Cradle has no air");
      if (!withAir) cradle.atmosphere = undefined;
      const out = cradle.radius + sim.ship.radius + 3;
      const angle = cradle.orbitAngle;
      sim.ship.pos.set(
        cradle.pos.x + Math.cos(angle) * out,
        cradle.pos.y + Math.sin(angle) * out,
      );
      sim.ship.vel.set(-Math.sin(angle) * 300, Math.cos(angle) * 300);
      sim.step({ leftThruster: false, rightThruster: false, fire: false });
      return sim;
    };
    const inAir = fly(true);
    const noAir = fly(false);
    expect(inAir.ship.vel.mag()).toBeLessThan(noAir.ship.vel.mag());
    expect(inAir.airSample?.density).toBeGreaterThan(0);
    expect(noAir.airSample).toBeNull();
    expect(inAir.state.resources.hull).toBe(100);
  });

  it("reproduces validated replay exactly", () => {
    const a = new Simulation(),
      b = new Simulation();
    a.start();
    b.start();
    const inputs = [
      { ...both, ticks: 180 },
      { ...idle, leftThruster: true, ticks: 90 },
      { ...both, ticks: 180 },
    ];
    a.replay(inputs);
    b.replay(inputs);
    expect(a.ship).toEqual(b.ship);
    expect(a.state).toEqual(b.state);
    expect(() => a.replay([{ ...both, ticks: Infinity }])).toThrow();
  });
  it.each([
    { inStar: true, hull: 0, power: 0, cause: "STAR" },
    { inStar: false, hull: 0, power: 0, cause: "HULL" },
    { inStar: false, hull: 0, power: 50, cause: "HULL" },
  ])(
    "ends a run on the first cause that applies: star, then hull, then energy (%o)",
    ({ inStar, hull, power, cause }) => {
      const s = new Simulation();
      s.planets.length = 0;
      s.ship.pos.set(inStar ? s.star.pos.x : 2000, s.star.pos.y);
      s.start();
      s.state.resources.hull = hull;
      s.state.resources.power = power;
      s.step(idle);
      expect(s.state.status).toBe("GAME_OVER");
      expect(s.state.deathCause).toBe(cause);
    },
  );
  it("dies from depletion and freezes time", () => {
    const s = new Simulation();
    s.planets.length = 0;
    s.star.massWell = undefined;
    s.star.influenceRadius = 0;
    s.ship.pos.set(2000, 540);
    s.ship.vel.set(0, 0);
    s.start();
    s.replay([{ ...idle, ticks: 10000 }]);
    expect(s.state.status).toBe("GAME_OVER");
    expect(s.state.deathCause).toBe("POWER");
    const ticks = s.ticks;
    s.step(both);
    expect(s.ticks).toBe(ticks);
  });
  it("standard Sun exposure applies the same hull rate to stock profiles", () => {
    const settings = stockSettings();
    const runs = [1, 2].map(
      (hullMultiplier) =>
        new Simulation({
          ...settings,
          profile: { ...settings.profile, hullMultiplier },
        }),
    );
    for (const sim of runs) {
      sim.start();
      sim.ship.pos.set(
        sim.star.pos.x + (STANDARD_SUN.shoulder + STANDARD_SUN.damageReach) / 2,
        sim.star.pos.y,
      );
      sim.step(idle);
    }
    expect(runs[0].state.resources.hull).toBeCloseTo(
      runs[1].state.resources.hull,
    );
  });
});

describe("integrated gravity flight", () => {
  it("coasts without drag or a speed cap", () => {
    const s = new Simulation(stockSettings("scout"));
    applyYellowFamilyProfile(s.star, 70, GRAVITY_TUNING, true);
    s.planets.length = 0;
    s.ship.pos.set(1500, 540);
    s.ship.vel.set(1500, 0);
    s.start();
    s.step(idle);
    expect(s.ship.vel.x).toBe(1500);
  });
  it("planet contact damages the hull", () => {
    const s = new Simulation();
    s.start();
    const planet = s.planets[0];
    s.planets.splice(1);
    planet.orbitCenter.set(1500, 540);
    planet.orbitRadius = 0;
    planet.orbitSpeed = 0;
    s.ship.pos.set(1500 - planet.radius - 15, 540);
    s.ship.vel.set(100, 0);
    s.step(idle);
    expect(s.state.resources.hull).toBeLessThan(SURVIVAL_CONFIG.INITIAL_HULL);
  });
});

describe("elapsedSeconds", () => {
  it("keeps millisecond precision and stays within a second of the whole seconds", () => {
    const simulation = new Simulation(stockSettings("wasp"));
    for (let tick = 0; tick < 1500; tick++) {
      const { elapsedSeconds, wholeSeconds } = simulation;
      expect(
        Math.abs(elapsedSeconds * 1000 - Math.round(elapsedSeconds * 1000)),
      ).toBeLessThan(1e-6);
      expect(elapsedSeconds - wholeSeconds).toBeGreaterThanOrEqual(0);
      expect(elapsedSeconds - wholeSeconds).toBeLessThan(1);
      simulation.ticks++;
    }
  });
});
