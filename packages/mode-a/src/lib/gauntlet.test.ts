import { starPull, Vec2 } from "@void-drift/core";
import { describe, expect, it, vi } from "vitest";
import * as gauntlet from "./gauntlet";
import { planPirate } from "./gauntlet";
import { liveShipBody, SalvageSystem } from "./salvage";
import { defaultLoadout } from "./schemas/loadout";
import { SCOUT_PREDICTOR_STEP } from "./scout-predictor";
import { gameSettings, Simulation, STEP, stockSettings } from "./simulation";

const still = { leftThruster: false, rightThruster: false, fire: false };

function ionCombatLoadout() {
  const loadout = defaultLoadout("scout");
  loadout.hull[0] = "ion-point-defence";
  loadout.aft[0] = "light-ion-cannon";
  return loadout;
}

describe("Gauntlet flight and combat", () => {
  it("does not repeatedly damage Scouts during a close contact", () => {
    const sim = new Simulation({
      ...stockSettings("scout"),
      mode: "gauntlet",
      arrival: true,
      seed: 248901,
      loadout: defaultLoadout("scout"),
    });
    sim.start();
    for (let tick = 0; tick < 1998; tick++) sim.step(still);
    const before = sim.opponents
      .slice(1, 3)
      .map((actor) => actor.resources.hull);
    for (let tick = 1998; tick < 2020; tick++) sim.step(still);
    expect(
      sim.opponents.slice(1, 3).map((actor) => actor.resources.hull),
    ).toEqual(before.map((hull) => hull - 5));
  });

  it("opens with the Mk.1 and issues seven Scouts from 10 to 70 seconds", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: true,
      seed: 73,
    });
    expect(sim.opponents).toHaveLength(1);
    expect(sim.opponents.map((actor) => [actor.id, actor.kind])).toEqual([
      ["ahk-mk1", "ahk-mk1"],
    ]);
    sim.star.pos.set(10000, 10000);
    sim.planets.length = 0;
    sim.start();
    for (let wave = 1; wave <= 7; wave++) {
      sim.ticks = wave * 600 - 2;
      sim.step(still);
      expect(sim.opponents).toHaveLength(wave);
      sim.step(still);
      expect(sim.opponents).toHaveLength(wave + 1);
      expect([sim.opponents[wave].id, sim.opponents[wave].kind]).toEqual([
        `pirate-${wave}`,
        "scout",
      ]);
    }
    expect(new Set(sim.opponents.map((actor) => actor.combat)).size).toBe(8);
    expect(sim.opponents[0].lifecycle).not.toBe("destroyed");
    sim.opponents.slice(1).forEach((actor) => {
      actor.resources.hull = 0;
    });
    sim.step(still);
    expect(sim.gauntletResult).toMatchObject({
      winner: "player",
      scoutsDestroyed: 0,
    });
  });

  it("freezes the schedule while stopped and reproduces cleared arrivals", () => {
    const make = () =>
      new Simulation({
        ...gameSettings("fighter"),
        mode: "gauntlet",
        arrival: false,
        seed: 231,
      });
    const a = make(),
      b = make();
    for (const sim of [a, b]) {
      sim.ticks = 599;
      sim.step(still);
      expect(sim.opponents).toHaveLength(1);
      sim.start();
      sim.step(still);
      expect(sim.opponents).toHaveLength(2);
      const spawn = sim.opponents[1].ship;
      expect(
        Math.hypot(spawn.pos.x - sim.ship.pos.x, spawn.pos.y - sim.ship.pos.y),
      ).toBeGreaterThan(spawn.radius + sim.ship.radius);
    }
    expect(a.opponents[1].ship.pos).toEqual(b.opponents[1].ship.pos);
    for (let wave = 2; wave <= 7; wave++) {
      for (const sim of [a, b]) {
        sim.ticks = wave * 600 - 1;
        sim.step(still);
      }
      const shape = (sim: Simulation) => {
        const actor = sim.opponents[wave];
        return [
          actor.id,
          actor.kind,
          actor.ship.pos,
          actor.ship.vel,
          actor.ship.rotation,
        ];
      };
      expect(shape(a)).toEqual(shape(b));
    }
  });

  it("records the player's own cause and zero Scout kills on an early defeat", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: false,
    });
    sim.start();
    sim.ship.pos.set(sim.star.pos.x, sim.star.pos.y);
    sim.step(still);
    expect(sim.gauntletResult).toMatchObject({
      winner: "pirate",
      scoutsDestroyed: 0,
    });
    expect(sim.state.deathCause).toBe("STAR");
  });

  it("lets player and reinforcement fire on approach and keeps player weapons Off across entry", () => {
    const sim = new Simulation({
      ...gameSettings("scout"),
      loadout: ionCombatLoadout(),
      mode: "gauntlet",
      arrival: true,
      seed: 75,
    });
    sim.star.pos.set(10000, 10000);
    sim.planets.splice(0);
    sim.ship.pos.set(960 + sim.arenaRadius - 20, 540);
    sim.ship.vel.set(0, 0);
    sim.ship.rotation = -Math.PI / 2;
    sim.start();
    sim.ticks = 599;
    sim.step(still);
    const pirate = sim.opponents[1];
    if (pirate.kind !== "scout") throw new Error("Expected Scout");
    pirate.ship.pos.set(960 + sim.arenaRadius - 20, 420);
    pirate.ship.vel.set(0, 0);
    pirate.ship.rotation = Math.PI / 2;
    pirate.lifecycle = "arriving";
    pirate.loadout = ionCombatLoadout();
    pirate.combat = new SalvageSystem(pirate.loadout, 75);
    pirate.weapons = pirate.combat.weapons;
    const playerWeapons = sim.salvage;
    if (!playerWeapons) throw new Error("Expected a fitted player");
    const readyWeapons = () => {
      for (const weapon of playerWeapons.weapons) {
        weapon.readyAt = 0;
        weapon.angle = 0;
      }
      for (const weapon of pirate.weapons) {
        weapon.readyAt = weapon.kind === "light-ion-cannon" ? 0 : Infinity;
        weapon.angle = 0;
      }
    };
    readyWeapons();
    expect(sim.weaponsEnergyEmergency).toBe(false);
    expect(sim.weaponsChoice).toBe("auto");
    sim.step(still);
    const playerShots = () => [
      playerWeapons.ionDischarges,
      playerWeapons.pointDefenceDischarges,
    ];
    expect(pirate.lifecycle).toBe("arriving");
    const autoShots = playerShots();
    for (const shots of autoShots) expect(shots).toBeGreaterThan(0);
    const enemyShots = pirate.combat.ionDischarges;
    expect(enemyShots).toBeGreaterThan(0);
    expect(sim.state.resources.hull).toBeLessThan(100);

    expect(sim.toggleWeapons()).toBe(true);
    const spent = playerWeapons.energySpent;
    sim.ship.pos.set(2000, 540);
    sim.ship.vel.set(0, 0);
    sim.ship.rotation = Math.PI;
    pirate.ship.pos.set(1880, 540);
    pirate.ship.vel.set(0, 0);
    pirate.ship.rotation = 0;
    readyWeapons();
    sim.step(still);
    expect(pirate.combat.ionDischarges).toBeGreaterThan(enemyShots);
    expect(playerShots()).toEqual(autoShots);
    expect(playerWeapons.energySpent).toBe(spent);
  });

  it("suppresses recovery fire while advancing emitted plasma", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: false,
    });
    sim.star.pos.set(10000, 10000);
    sim.planets.length = 0;
    sim.start();
    sim.ticks = 599;
    sim.step(still);
    const pirate = sim.opponents[1];
    pirate.resources.power = 1;
    const fire = vi.spyOn(pirate.combat, "stepWeapons");
    const streams = vi.spyOn(pirate.combat, "stepPlasmaStreams");
    sim.start();
    sim.step(still);
    expect(pirate.objective).toBe("recover");
    expect(fire).not.toHaveBeenCalled();
    expect(streams).toHaveBeenCalled();
    expect(pirate.combat.time).toBeCloseTo(STEP);
  });

  it("assigns every active pilot a distinct planning tick", () => {
    const pilot = vi.spyOn(gauntlet, "planPirate").mockReturnValue({
      command: gauntlet.NO_PILOT_COMMAND,
      horizonSeconds: 0,
      candidateCount: 0,
      score: 0,
      path: [],
    });
    try {
      const sim = new Simulation({
        ...gameSettings("fighter"),
        mode: "gauntlet",
        arrival: false,
      });
      sim.star.pos.set(10000, 10000);
      sim.planets.length = 0;
      sim.start();
      for (let wave = 1; wave <= 7; wave++) {
        sim.ticks = wave * 600 - 1;
        sim.step(still);
      }
      sim.opponents[0].lifecycle = "destroyed";
      sim.opponents.slice(1).forEach((actor, index) => {
        actor.lifecycle = "active";
        actor.ship.pos.set(300 + index * 150, 400);
        actor.ship.vel.set(0, 0);
      });
      sim.ship.pos.set(1500, 800);
      pilot.mockClear();
      sim.ticks = 0;
      for (let tick = 0; tick < 8; tick++) {
        const before = pilot.mock.calls.length;
        sim.step(still);
        expect(pilot.mock.calls.length - before).toBeLessThanOrEqual(1);
      }
      expect(new Set(pilot.mock.calls.map(([actor]) => actor.id)).size).toBe(7);
    } finally {
      pilot.mockRestore();
    }
  });

  it("has the first Scout pilot choose a plan against the player", () => {
    const pilot = vi.spyOn(gauntlet, "planPirate");
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: true,
      seed: 74,
    });
    sim.start();
    sim.ticks = 599;
    sim.step(still);
    for (let tick = 0; tick < 12; tick++) sim.step(still);
    const calls = pilot.mock.calls.filter(
      (args) => args[0] === sim.opponents[1],
    );
    expect(calls.length).toBeGreaterThan(0);
    for (const [, target] of calls) expect(target).toBe(sim.ship);
    pilot.mockRestore();
  });

  it("allows a lethal facing exchange to resolve as same-substep mutual destruction", () => {
    const sim = new Simulation({
      ...gameSettings("scout"),
      loadout: ionCombatLoadout(),
      mode: "gauntlet",
      arrival: false,
      seed: 75,
    });
    sim.start();
    sim.star.pos.set(10000, 10000);
    sim.planets.splice(0);
    for (let wave = 1; wave <= 7; wave++) {
      if (wave > 1) {
        sim.opponents[wave - 1].resources.hull = 0;
        sim.opponents[wave - 1].lifecycle = "destroyed";
      }
      sim.ticks = wave * 600 - 1;
      sim.step(still);
    }
    const pirate = sim.opponents[7];
    if (pirate.kind !== "scout") throw new Error("Expected Scout");
    pirate.lifecycle = "active";
    sim.ship.pos.set(1280, 700);
    sim.ship.vel.set(0, 0);
    sim.ship.rotation = 0;
    sim.state.resources.hull = 1;
    pirate.ship.pos.set(1400, 700);
    pirate.ship.vel.set(0, 0);
    pirate.ship.rotation = Math.PI;
    pirate.resources.hull = 1;
    pirate.loadout = ionCombatLoadout();
    pirate.combat = new SalvageSystem(pirate.loadout, 75);
    pirate.weapons = pirate.combat.weapons;
    for (const weapon of [
      ...(sim.salvage?.weapons ?? []),
      ...pirate.combat.weapons,
    ]) {
      weapon.readyAt = weapon.kind === "light-ion-cannon" ? 0 : Infinity;
      weapon.angle = 0;
    }
    sim.step(still);
    expect(sim.salvage?.ionDischarges).toBeGreaterThan(0);
    expect(pirate.combat.ionDischarges).toBeGreaterThan(0);
    expect(sim.gauntletResult).toMatchObject({
      winner: "mutual",
      scoutsDestroyed: 1,
    });
    expect(sim.state.status).toBe("GAME_OVER");
    expect(sim.state.resources.hull).toBe(0);
    expect(pirate.resources.hull).toBe(0);
  });

  it.each([1, 100])(
    "only allows a player surviving earlier damage to ram (hull %i)",
    (hull) => {
      const sim = new Simulation({
        ...gameSettings("fighter"),
        mode: "gauntlet",
        arrival: false,
      });
      sim.star.pos.set(10000, 10000);
      sim.planets.length = 0;
      sim.start();
      const actor = sim.opponents[0];
      actor.ship.pos.set(1300, 700);
      actor.ship.vel.set(0, 0);
      sim.ship.pos.set(1700, 700);
      sim.ship.vel.set(0, 0);
      sim.state.resources.hull = hull;
      const before = actor.resources.hull;
      sim.droneFlight.waves.push({
        carrierId: -1,
        x: 0,
        y: 0,
        id: 1,
        time: 100,
        hit: new Set(),
      });
      let calls = 0;
      vi.spyOn(sim.droneFlight, "resolve").mockImplementation(
        (_dt, _start, roster, _star, _planets, damage) => {
          if (calls++ !== 0) return;
          const player = roster[0];
          if (!player) throw new Error("Missing player body");
          damage(player, 1, -1);
          sim.ship.pos.set(actor.ship.pos.x + 60, actor.ship.pos.y);
          sim.ship.vel.set(-5000, 0);
        },
      );
      sim.step(still);
      if (hull === 1) expect(actor.resources.hull).toBe(before);
      else expect(actor.resources.hull).toBeLessThan(before);
    },
  );

  it("finishes in-flight damage after a STAR landing and retains the cause", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: false,
    });
    sim.planets.length = 0;
    sim.start();
    sim.ticks = 599;
    sim.step(still);
    const scout = sim.opponents[1];
    scout.ship.pos.set(1500, 800);
    scout.ship.vel.set(0, 0);
    sim.ship.pos.set(960, 540);
    sim.ship.vel.set(0, 0);
    const before = scout.resources.hull;
    sim.droneFlight.waves.push({
      carrierId: -1,
      x: 0,
      y: 0,
      id: 1,
      time: 100,
      hit: new Set(),
    });
    let calls = 0;
    vi.spyOn(sim.droneFlight, "resolve").mockImplementation(
      (_dt, _start, roster, _star, _planets, damage) => {
        if (++calls !== 3) return;
        const body = roster.find((item) => item.id === 900002);
        if (!body) throw new Error("Missing Scout body");
        damage(body, 3, -1);
      },
    );
    const shots = sim.salvage?.ionDischarges;
    sim.step(still);
    expect(calls).toBe(4);
    expect(scout.resources.hull).toBeLessThan(before);
    expect(sim.salvage?.ionDischarges).toBe(shots);
    expect(sim.state.deathCause).toBe("STAR");
    expect(sim.gauntletResult?.winner).toBe("pirate");
  });

  it("advances shared planet time once per world step", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: true,
      seed: 812,
    });
    sim.start();
    const before = sim.planets.map((planet) => planet.orbitAngle);
    sim.step(still);
    for (const [index, planet] of sim.planets.entries())
      expect(planet.orbitAngle - before[index]).toBeCloseTo(
        planet.orbitSpeed * STEP,
        8,
      );
  });

  it.each([1200, 1600])(
    "predicts the remaining sideways flight at radius %i",
    (radius) => {
      const sim = new Simulation({
        ...gameSettings("fighter"),
        mode: "gauntlet",
        seed: 812,
      });
      sim.start();
      sim.ticks = 599;
      sim.step(still);
      const actor = sim.opponents[1];
      actor.ship.pos.set(960 + radius - 20, 540);
      actor.ship.vel.set(475, 365);
      actor.ship.rotation = Math.atan2(365, 475) + Math.PI / 2;
      const plan = planPirate(
        actor,
        sim.ship,
        sim.star,
        [],
        sim.settings.ion,
        radius,
      );
      for (let step = 0; step < 48; step++) {
        gauntlet.stepGauntletActor(
          actor,
          plan.command,
          1 / 240,
          sim.star,
          [],
          sim.settings.ion,
          undefined,
          radius,
        );
      }
      const predicted = plan.path[1]; // First 0.2-second waypoint
      expect(actor.ship.pos.x).toBeLessThan(960);
      expect(
        Math.hypot(
          actor.ship.pos.x - predicted.x,
          actor.ship.pos.y - predicted.y,
        ),
      ).toBeLessThan(actor.ship.radius);
    },
  );

  it("predicts translated stellar gravity for a Scout", () => {
    const sim = new Simulation(gameSettings("fighter"));
    const actor = gauntlet.createPirate(0);
    actor.ship.pos.set(1300, 540);
    actor.ship.vel.set(0, 0);
    actor.resources.power = 0;
    sim.star.pos.set(960, 540);
    sim.star.massWell = {
      mass: 5250,
      cutoff: 50,
      falloff: "inverse-square",
      radiusDelta: 100,
    };
    sim.star.collectionField = {
      reach: 1,
      shoulder: 0,
      peak: 0,
      outerFraction: 0,
    };
    const translated = planPirate(actor, sim.ship, sim.star, []);
    const dt = SCOUT_PREDICTOR_STEP;
    const acceleration = starPull(actor.ship.pos, sim.star, "inverse-square").x;
    const firstX = actor.ship.pos.x + (acceleration * dt * dt) / 2;
    const nextAcceleration = starPull(
      new Vec2(firstX, 540),
      sim.star,
      "inverse-square",
    ).x;
    const expectedX =
      firstX + (acceleration * dt + (nextAcceleration * dt) / 2) * dt;
    expect(translated.path[1].x).toBeCloseTo(expectedX, 8);
    sim.star.massWell = { ...sim.star.massWell, radiusDelta: 0 };
    const unshifted = planPirate(actor, sim.ship, sim.star, []);
    expect(translated.path[1].x).toBeLessThan(unshifted.path[1].x);
  });

  it("keeps prediction deterministic and isolated from the live actor and world", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      arrival: true,
      seed: 913,
    });
    sim.start();
    sim.ticks = 599;
    sim.step(still);
    const scouts = sim.opponents.filter((actor) => actor.kind === "scout");
    const actorsBefore = scouts.map((pirate) => ({
      pos: { x: pirate.ship.pos.x, y: pirate.ship.pos.y },
      vel: { x: pirate.ship.vel.x, y: pirate.ship.vel.y },
      resources: { ...pirate.resources },
      timers: { ...pirate.engineTimers },
      angularMotion: { ...pirate.angularMotion },
      engineOutput: structuredClone(pirate.engineOutput),
      weapons: structuredClone(pirate.combat.weapons),
      weaponEvents: structuredClone(pirate.weaponEvents),
      emitters: pirate.emitters.map(({ output, thrustSeconds, charge }) => ({
        output,
        thrustSeconds,
        charge,
      })),
    }));
    const playerBefore = {
      x: sim.ship.pos.x,
      y: sim.ship.pos.y,
      vx: sim.ship.vel.x,
      vy: sim.ship.vel.y,
    };
    const planetsBefore = sim.planets.map((planet) => ({
      angle: planet.orbitAngle,
      x: planet.pos.x,
      y: planet.pos.y,
    }));
    const plans = scouts.map((pirate) =>
      planPirate(pirate, sim.ship, sim.star, sim.planets, sim.settings.ion),
    );
    expect(
      scouts.map((pirate) =>
        planPirate(pirate, sim.ship, sim.star, sim.planets, sim.settings.ion),
      ),
    ).toEqual(plans);
    expect(
      scouts.map((pirate) => ({
        pos: { x: pirate.ship.pos.x, y: pirate.ship.pos.y },
        vel: { x: pirate.ship.vel.x, y: pirate.ship.vel.y },
        resources: pirate.resources,
        timers: pirate.engineTimers,
        angularMotion: pirate.angularMotion,
        engineOutput: pirate.engineOutput,
        weapons: pirate.combat.weapons,
        weaponEvents: pirate.weaponEvents,
        emitters: pirate.emitters.map(({ output, thrustSeconds, charge }) => ({
          output,
          thrustSeconds,
          charge,
        })),
      })),
    ).toEqual(actorsBefore);
    expect({
      x: sim.ship.pos.x,
      y: sim.ship.pos.y,
      vx: sim.ship.vel.x,
      vy: sim.ship.vel.y,
    }).toEqual(playerBefore);
    expect(
      sim.planets.map((planet) => ({
        angle: planet.orbitAngle,
        x: planet.pos.x,
        y: planet.pos.y,
      })),
    ).toEqual(planetsBefore);
  });

  it("lets a star block ion fire at a live ship", () => {
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 20,
    };
    const target = { ...ship, pos: new Vec2(150, 0), radius: 12 };
    const damageWith = (starPos: Vec2) => {
      const system = new SalvageSystem(ionCombatLoadout(), 19);
      const star = { ...new Simulation().star, pos: starPos, radius: 25 };
      let damage = 0;
      for (let i = 0; i < 30; i++)
        system.stepWeapons(
          1 / 240,
          ship,
          star,
          { hull: 100, power: 100 },
          100,
          [],
          liveShipBody(900001, target, 100, (amount) => (damage += amount)),
        );
      return damage;
    };
    expect(damageWith(new Vec2(10000, 10000))).toBeGreaterThan(0);
    expect(damageWith(new Vec2(75, 0))).toBe(0);
  });

  it("lets a pirate hit an allied blocker while aiming at the player", () => {
    const system = new SalvageSystem(ionCombatLoadout(), 191);
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 20,
    };
    const player = { ...ship, pos: new Vec2(150, 0), radius: 12 };
    const ally = { ...ship, pos: new Vec2(75, 0), radius: 12 };
    const star = { ...new Simulation().star, pos: new Vec2(10000, 10000) };
    let playerDamage = 0,
      allyDamage = 0;
    const selfTarget = liveShipBody(900002, ship, 100, () => {
      throw new Error("shooter hit itself");
    });
    const playerTarget = liveShipBody(900000, player, 100, (amount) => {
      playerDamage += amount;
    });
    const allyTarget = liveShipBody(900001, ally, 100, (amount) => {
      allyDamage += amount;
    });
    for (let tick = 0; tick < 30; tick++)
      system.stepWeapons(
        1 / 240,
        ship,
        star,
        { hull: 100, power: 100 },
        100,
        [],
        [selfTarget, playerTarget, allyTarget],
        undefined,
        { shooterId: 900002, aimId: 900000 },
      );
    expect(allyDamage).toBeGreaterThan(0);
    expect(playerDamage).toBe(0);
  });

  it("keeps the pirate turret's target on the player while the ally is closer", () => {
    const system = new SalvageSystem(ionCombatLoadout(), 192);
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 20,
    };
    const player = { ...ship, pos: new Vec2(150, 0), radius: 12 };
    const ally = { ...ship, pos: new Vec2(75, 0), radius: 12 };
    const selfTarget = liveShipBody(900002, ship, 100, () => {
      throw new Error("shooter hit itself");
    });
    const playerTarget = liveShipBody(900000, player, 100, () => {});
    const allyTarget = liveShipBody(900001, ally, 100, () => {});
    system.stepWeapons(
      1 / 240,
      ship,
      { ...new Simulation().star, pos: new Vec2(10000, 10000) },
      { hull: 100, power: 100 },
      100,
      [],
      [selfTarget, playerTarget, allyTarget],
      undefined,
      { shooterId: 900002, aimId: 900000 },
    );
    expect(
      system.weapons.find((weapon) => weapon.kind === "ion-point-defence")
        ?.target,
    ).toBe(900000);
    system.stepWeapons(
      1 / 240,
      ship,
      { ...new Simulation().star, pos: new Vec2(10000, 10000) },
      { hull: 100, power: 100 },
      100,
      [],
      [allyTarget],
    );
    expect(
      system.weapons.find((weapon) => weapon.kind === "ion-point-defence")
        ?.target,
    ).toBe(900001);
  });

  it("keeps saved rail fittings inert against a live ship", () => {
    const loadout = defaultLoadout("fighter");
    loadout.hull[0] = "rail";
    const system = new SalvageSystem(loadout, 22);
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 20,
    };
    const target = {
      ...ship,
      pos: new Vec2(120, 0),
      vel: new Vec2(-300, 0),
      radius: 12,
    };
    const star = { ...new Simulation().star, pos: new Vec2(10000, 10000) };
    let damage = 0;
    for (let i = 0; i < 60; i++) {
      const previous = { x: target.pos.x, y: target.pos.y };
      target.pos.x += target.vel.x / 240;
      system.stepWeapons(
        1 / 240,
        ship,
        star,
        { hull: 100, power: 100 },
        100,
        [],
        liveShipBody(
          900001,
          target,
          100,
          (amount) => (damage += amount),
          previous,
        ),
      );
    }
    expect(system.shotsFired).toBe(0);
    expect(damage).toBe(0);
    expect(ship.vel.x).toBe(0);
  });
});
