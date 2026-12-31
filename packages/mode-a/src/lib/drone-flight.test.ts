import {
  type CollisionBody,
  CollisionWorld,
  type GameObject,
  planetPull,
  starPull,
  Vec2,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { buildMounts, droneRailPose } from "./build-renderer";
import { sweptFront } from "./drone-contact";
import { droneContacts } from "./drone-contacts";
import { DRONE_WAVE_SECONDS, DroneFlight } from "./drone-flight";
import { advanceDroneAngle, applyDroneForwardImpulse } from "./drone-motion";
import { predictTick } from "./drone-pilot";
import { createStar } from "./game-loop";
import { RANKED_HOSTILE_ARRIVALS } from "./hostile-encounter";
import { liveShipBody, type SalvageBody, SalvageSystem } from "./salvage";
import { DRONE_BODY } from "./schemas/drone-body";
import { defaultLoadout } from "./schemas/loadout";
import { DRONE_LAUNCHER } from "./schemas/salvage";
import { gameSettings, Simulation, STEP } from "./simulation";
import { acquireFleetTargets, PLAYER_BODY_ID } from "./targeting";

const star = createStar("G", 10000, 10000);
const idle = { leftThruster: false, rightThruster: false, fire: false };
const quarter = STEP / 4;
function ship(x = 0, y = 0): GameObject {
  return {
    pos: new Vec2(x, y),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    radius: 10,
    rotation: 0,
  };
}
function launcher() {
  const build = defaultLoadout("fighter");
  build.hull[0] = "drone-launcher";
  return build;
}
function damage(body: SalvageBody, amount: number) {
  body.onDamage?.(amount);
  body.hull = Math.max(0, body.hull - amount);
}
function craft(id: number, x: number, y = 0) {
  return liveShipBody(id, ship(x, y), 100, () => {});
}
function flightWithDrone(
  carrier = ship(),
  id = PLAYER_BODY_ID,
  target = PLAYER_BODY_ID + 1,
) {
  const flight = new DroneFlight();
  const mount = buildMounts(launcher()).find(
    (m) => m.part === "drone-launcher",
  );
  if (!mount) throw new Error("Launcher mount absent");
  expect(flight.launch(id, carrier, mount, target)).toBe(true);
  return { flight, drone: flight.drones[0], mount };
}
describe("Encounter drone flight", () => {
  it("applies the ship's configured star and planet pulls during coast and drift", () => {
    const sim = new Simulation();
    const planet = sim.planets[0];
    const x = planet.pos.x + planet.radius + 20;
    const y = planet.pos.y;
    const { flight, drone } = flightWithDrone();
    for (const age of [0.2, 1]) {
      Object.assign(drone, { released: true, x, y, vx: 0, vy: 0, age });
      const p = planetPull({ x, y }, 3, planet);
      const s = starPull({ x, y }, sim.star, "inverse-square");
      expect(Math.hypot(p.x, p.y)).toBeGreaterThan(0);
      flight.move(quarter, [], sim.star, [planet]);
      expect(drone.vx).toBeCloseTo((p.x + s.x) * quarter);
      expect(drone.vy).toBeCloseTo((p.y + s.y) * quarter);
      expect(drone.x).toBeCloseTo(x + drone.vx * quarter);
      expect(drone.y).toBeCloseTo(y + drone.vy * quarter);
      expect(drone.thrust).toBe(0);
    }
  });
  it("applies gravity after the existing powered impulse", () => {
    const sim = new Simulation();
    const planet = sim.planets[0];
    const x = planet.pos.x + planet.radius + 20;
    const y = planet.pos.y;
    const a = flightWithDrone();
    const b = flightWithDrone();
    for (const drone of [a.drone, b.drone])
      Object.assign(drone, { released: true, x, y, vx: 0, vy: 0, age: 1 });
    const roster = [craft(PLAYER_BODY_ID + 1, x + 100, y)];
    a.flight.move(quarter, roster);
    b.flight.move(quarter, roster, sim.star, [planet]);
    const p = planetPull({ x, y }, 3, planet);
    const s = starPull({ x, y }, sim.star, "inverse-square");
    expect(a.drone.thrust).toBeGreaterThan(0);
    expect(b.drone.vx - a.drone.vx).toBeCloseTo((p.x + s.x) * quarter);
    expect(b.drone.vy - a.drone.vy).toBeCloseTo((p.y + s.y) * quarter);
  });
  it("holds attached drones to the rail and applies gravity only after clearance", () => {
    const sim = new Simulation();
    const planet = sim.planets[0];
    const carrier = ship(planet.pos.x + planet.radius + 20, planet.pos.y);
    const a = flightWithDrone(carrier);
    const b = flightWithDrone(carrier);
    const roster = [liveShipBody(PLAYER_BODY_ID, carrier, 100, () => {})];
    a.flight.move(quarter, roster);
    b.flight.move(quarter, roster, sim.star, [planet]);
    expect(b.drone.released).toBe(false);
    expect(b.drone.vx).toBe(a.drone.vx);
    expect(b.drone.vy).toBe(a.drone.vy);
    const length = Math.hypot(
      a.drone.rail.muzzleX - a.drone.rail.x,
      a.drone.rail.muzzleY - a.drone.rail.y,
    );
    a.drone.age = b.drone.age = length / 70 - quarter / 2;
    a.flight.move(quarter, roster);
    b.flight.move(quarter, roster, sim.star, [planet]);
    const free = quarter / 2;
    const x = a.drone.x - a.drone.vx * free;
    const y = a.drone.y - a.drone.vy * free;
    const p = planetPull({ x, y }, 3, planet);
    const s = starPull({ x, y }, sim.star, "inverse-square");
    expect(b.drone.released).toBe(true);
    expect(Math.hypot(p.x + s.x, p.y + s.y)).toBeGreaterThan(0);
    expect(b.drone.vx - a.drone.vx).toBeCloseTo((p.x + s.x) * free);
    expect(b.drone.vy - a.drone.vy).toBeCloseTo((p.y + s.y) * free);
  });
  it("gravity carries a powered drone above its ceiling without engine clipping", () => {
    const sim = new Simulation();
    const planet = sim.planets[0];
    const x = planet.pos.x + planet.radius + 20;
    const y = planet.pos.y;
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      released: true,
      x,
      y,
      vx: -362,
      vy: 0,
      rotation: Math.PI,
      age: 1,
      command: 3,
      nextPlan: Infinity,
      destination: PLAYER_BODY_ID + 1,
    });
    flight.move(quarter, [craft(PLAYER_BODY_ID + 1, x - 100, y)], undefined, [
      planet,
    ]);
    expect(drone.vx).toBeLessThan(-362);
    expect(drone.thrust).toBe(0);
    expect(drone.armed).toBe(false);
    const previousVx = drone.vx;
    flight.move(quarter, [craft(PLAYER_BODY_ID + 1, x - 100, y)], undefined, [
      planet,
    ]);
    expect(drone.vx).toBeLessThan(previousVx);
    expect(drone.thrust).toBe(0);
    expect(drone.armed).toBe(false);
  });
  it("removes only a named carrier's drones while its existing wave continues", () => {
    const carrierId = 42;
    const { flight, mount } = flightWithDrone(ship(), carrierId);
    expect(flight.launch(carrierId, ship(), mount, 99)).toBe(true);
    expect(flight.launch(43, ship(), mount, 99)).toBe(true);
    const survivor = flight.drones[2];
    const wave = {
      id: -100,
      carrierId,
      x: 0,
      y: 0,
      time: 0,
      hit: new Set<number>(),
    };
    flight.waves.push(wave);

    flight.removeCarrierDrones(carrierId);
    flight.removeCarrierDrones(carrierId);
    expect(flight.drones).toEqual([survivor]);
    expect(flight.bodies().map((body) => body.id)).toEqual([survivor.id]);
    expect(flight.waves).toEqual([wave]);
    expect(flight.events).toEqual([]);

    const derelict: SalvageBody = { ...craft(100, 80), kind: "wreck" };
    for (let tick = 0; tick < 60; tick++)
      flight.resolve(STEP, tick * STEP, [derelict], star, [], damage, () => {
        throw new Error("Unexpected refund");
      });
    expect(derelict.hull).toBe(97);
    expect(
      flight.events.filter((event) => event.kind === "detonation"),
    ).toEqual([]);
    expect(flight.drones).toEqual([survivor]);
  });
  it("predicts a sustained drone turn above the Fighter spin limit", () => {
    const body = ship();
    let spin = 0;
    let predictedSpin = 0;
    let angle = 0;
    for (let tick = 0; tick < 120; tick++) {
      for (let substep = 0; substep < 4; substep++) {
        const steering = advanceDroneAngle(angle, spin, 1, quarter);
        angle = steering.angle;
        spin = steering.velocity;
      }
      predictedSpin = predictTick(body, predictedSpin, 2);
    }
    expect(spin).toBeCloseTo((DRONE_BODY.maxTurn * Math.PI) / 180);
    expect(predictedSpin).toBeCloseTo(spin);
    expect(body.rotation).toBeCloseTo(angle, 2);
  });

  it("matches production substeps for a powered turn and straight cruise", () => {
    for (const command of [2, 3]) {
      const predicted = ship();
      const actual = ship();
      let predictedSpin = 0;
      let spin = 0;
      for (let tick = 0; tick < 360; tick++) {
        predictedSpin = predictTick(predicted, predictedSpin, command);
        for (let substep = 0; substep < 4; substep++) {
          const motion = advanceDroneAngle(
            actual.rotation,
            spin,
            command === 2 ? 1 : 0,
            quarter,
          );
          actual.rotation = motion.angle;
          spin = motion.velocity;
          applyDroneForwardImpulse(actual, quarter);
          actual.pos.x += actual.vel.x * quarter;
          actual.pos.y += actual.vel.y * quarter;
        }
      }
      expect(predicted.pos.x).toBeCloseTo(actual.pos.x, 0);
      expect(predicted.pos.y).toBeCloseTo(actual.pos.y, 0);
      expect(predictedSpin).toBeCloseTo(spin, 2);
      if (command === 3) expect(actual.vel.mag()).toBeCloseTo(362, 0);
    }
  });

  it("sustains straight and turning powered encounter motion through the caps", () => {
    for (const command of [2, 3]) {
      const { flight, drone } = flightWithDrone();
      Object.assign(drone, {
        released: true,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rotation: 0,
        spin: 0,
        age: 1,
        command,
        nextPlan: Infinity,
        destination: PLAYER_BODY_ID + 1,
      });
      const target = craft(PLAYER_BODY_ID + 1, 200);
      const expected = ship();
      if (command === 3) drone.vx = expected.vel.x = 360;
      let spin = 0;
      for (let step = 0; step < 240; step++) {
        const angular = advanceDroneAngle(
          expected.rotation,
          spin,
          command === 2 ? 1 : 0,
          quarter,
        );
        expected.rotation = angular.angle;
        spin = angular.velocity;
        const delivered = applyDroneForwardImpulse(expected, quarter);
        expected.pos.x += expected.vel.x * quarter;
        expected.pos.y += expected.vel.y * quarter;
        flight.move(quarter, [target]);
        expect(drone.thrust).toBeCloseTo(delivered, 10);
      }
      expect(drone.x).toBeCloseTo(expected.pos.x, 8);
      expect(drone.y).toBeCloseTo(expected.pos.y, 8);
      expect(drone.spin).toBeCloseTo(spin, 10);
      expect(drone.armed).toBe(true);
      if (command === 2)
        expect(spin).toBeCloseTo((DRONE_BODY.maxTurn * Math.PI) / 180);
      else expect(drone.vx).toBeCloseTo(362, 0);
    }
  });

  it("uses full centred thrust while turning and arms on delivery", () => {
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      released: true,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rotation: 0,
      spin: 0,
      age: 1,
      command: 2,
      nextPlan: Infinity,
      destination: PLAYER_BODY_ID + 1,
    });
    const expected = ship();
    const angle = advanceDroneAngle(0, 0, 1, quarter);
    expected.rotation = angle.angle;
    const delivered = applyDroneForwardImpulse(expected, quarter);
    flight.move(quarter, [craft(PLAYER_BODY_ID + 1, 200)]);
    expect(drone.spin).toBeCloseTo(angle.velocity);
    expect(drone.vx).toBeCloseTo(expected.vel.x);
    expect(drone.vy).toBeCloseTo(expected.vel.y);
    expect(drone.thrust).toBeCloseTo(delivered);
    expect(drone.thrust).toBeCloseTo(1);
    expect(drone.armed).toBe(true);
    expect(drone.armedFrom).toBeCloseTo(0);
  });

  it("keeps a rotating seat through clearance, inherits tangential velocity and stays unarmed through coast", () => {
    const carrier = ship();
    carrier.vel.set(30, 0);
    const { flight, drone, mount } = flightWithDrone(carrier);
    for (let i = 0; i < 36; i++) {
      const previous = { ...carrier.pos };
      carrier.pos.x += 30 * quarter;
      carrier.rotation += quarter * 2;
      const roster = [
        liveShipBody(PLAYER_BODY_ID, carrier, 100, () => {}, previous),
        craft(PLAYER_BODY_ID + 1, 300),
        ...flight.bodies(),
      ];
      flight.move(quarter, roster);
      if (!drone.released) {
        const seat = droneRailPose(carrier, mount);
        expect(drone.x).toBeCloseTo(
          seat.x + Math.cos(seat.angle) * drone.age * 70,
        );
        expect(drone.y).toBeCloseTo(
          seat.y + Math.sin(seat.angle) * drone.age * 70,
        );
      } else {
        expect(
          Math.hypot(
            drone.vx - 30 - 70 * Math.cos(drone.rotation),
            drone.vy - 70 * Math.sin(drone.rotation),
          ),
        ).toBeGreaterThan(1);
      }
      expect(drone.armed).toBe(false);
    }
  });
  it("carries a seated drone through the carrier's warp without sweeping the arena", () => {
    const carrier = ship(2159, 540);
    const { flight, drone, mount } = flightWithDrone(carrier);
    const previous = { ...carrier.pos };
    carrier.pos.set(-230, 540);
    const roster = [
      liveShipBody(PLAYER_BODY_ID, carrier, 100, () => {}, previous),
      ...flight.bodies(),
    ];
    flight.move(quarter, roster);
    const seat = droneRailPose(carrier, mount);
    expect(drone.x).toBeCloseTo(seat.x + Math.cos(seat.angle) * quarter * 70);
    expect(drone.y).toBeCloseTo(seat.y + Math.sin(seat.angle) * quarter * 70);
    expect(roster[1].previousX).toBeCloseTo(seat.x);
    expect(drone.released).toBe(false);
  });
  it("warps a coasting drone past the central star in a live encounter", () => {
    const sim = new Simulation({
      ...gameSettings("fighter"),
      loadout: launcher(),
      seed: 12,
    });
    sim.planets.length = 0;
    sim.star.pos.set(960, 540);
    const mount = buildMounts(launcher()).find(
      (m) => m.part === "drone-launcher",
    );
    if (!mount) throw new Error("Launcher mount absent");
    sim.start();
    sim.droneFlight.launch(PLAYER_BODY_ID, sim.ship, mount, 42);
    const drone = sim.droneFlight.drones[0];
    Object.assign(drone, {
      released: true,
      x: 960 + sim.arenaRadius - 0.1,
      y: 540,
      vx: 60,
      vy: 0,
      spin: 1.5,
      age: 0.2,
    });
    sim.step(idle);
    expect(sim.droneFlight.drones).toContain(drone);
    expect(drone.x).toBeCloseTo(
      960 - (sim.arenaRadius - 10) + 3 * quarter * 60,
    );
    expect(drone.y).toBe(540);
    expect(drone.vx).toBe(60);
    expect(drone.spin).toBe(1.5);
    expect(drone.age).toBeCloseTo(0.2 + STEP);
    expect(sim.droneFlight.events).toHaveLength(0);
  });
  it("keeps a live enemy strictly inside seek radius, breaks ties by ID and falls back after carrier loss", () => {
    const { drone } = flightWithDrone();
    Object.assign(drone, { x: 0, y: 0, target: 20 });
    const roster = [
      craft(20, DRONE_LAUNCHER.seekRadius - 1),
      craft(11, 10),
      craft(10, -10),
      craft(PLAYER_BODY_ID, 1),
    ];
    const acquire = () =>
      acquireFleetTargets(roster, [], star, [], quarter, undefined, [drone]);
    acquire();
    expect(drone.target).toBe(20);
    roster[0].x = DRONE_LAUNCHER.seekRadius;
    acquire();
    expect(drone.target).toBe(10);
    roster[2].hull = 0;
    acquire();
    expect(drone.target).toBe(11);
    roster[3].hull = 0;
    acquire();
    expect(drone.target).toBe(11);
  });
  it("returns only when the carrier is strictly inside seek radius", () => {
    for (const [distance, returns] of [
      [DRONE_LAUNCHER.seekRadius - 1, true],
      [DRONE_LAUNCHER.seekRadius, false],
      [DRONE_LAUNCHER.seekRadius + 1, false],
    ] as const) {
      const { flight, drone } = flightWithDrone();
      Object.assign(drone, {
        released: true,
        age: 1,
        x: 0,
        y: 0,
        target: null,
      });
      flight.move(quarter, [craft(PLAYER_BODY_ID, distance)]);
      expect(drone.destination === PLAYER_BODY_ID).toBe(returns);
      expect(drone.thrust > 0).toBe(returns);
    }
  });
  it("replans a return immediately when an enemy enters range just before carrier contact", () => {
    const { flight, drone } = flightWithDrone(ship(960, 540));
    Object.assign(drone, {
      released: true,
      age: 1,
      x: 974,
      y: 540,
      vx: -200,
      vy: 0,
    });
    const carrier = craft(PLAYER_BODY_ID, 960, 540);
    const enemy = craft(
      PLAYER_BODY_ID + 1,
      974 + DRONE_LAUNCHER.seekRadius + 10,
      540,
    );
    const refunds: number[] = [];
    const advance = () => {
      const roster = [carrier, enemy, ...flight.bodies()];
      acquireFleetTargets(roster, [], star, [], quarter, undefined, [drone]);
      flight.move(quarter, roster);
      flight.resolve(quarter, drone.age, roster, star, [], damage, (id) =>
        refunds.push(id),
      );
    };
    advance();
    expect(drone.destination).toBe(carrier.id);
    expect(drone.x - carrier.x).toBeGreaterThan(carrier.radius + 3);
    const nextReturnPlan = drone.nextPlan;
    enemy.x = 1400;
    advance();
    expect(drone.age).toBeLessThan(nextReturnPlan);
    expect(drone.nextPlan).toBeGreaterThan(nextReturnPlan);
    expect(drone.destination).toBe(enemy.id);
    expect(drone.x - carrier.x).toBeLessThan(carrier.radius + 3);
    expect(flight.drones).toContain(drone);
    expect(refunds).toEqual([]);
  });
  it("recovers only on returning hull contact, once, with the same carrier identity", () => {
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      x: 0,
      y: 0,
      previousX: 60,
      previousY: 0,
      target: null,
      destination: PLAYER_BODY_ID,
    });
    const refunds: number[] = [];
    const roster = [craft(PLAYER_BODY_ID, 0), ...flight.bodies()];
    for (let tick = 0; tick < 2; tick++)
      flight.resolve(quarter, quarter * tick, roster, star, [], damage, (id) =>
        refunds.push(id),
      );
    expect(refunds).toEqual([PLAYER_BODY_ID]);
    expect(flight.drones).toHaveLength(0);
  });
  it("fuses on the first swept enemy hull even while pursuing another ship", () => {
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      previousX: 0,
      previousY: 0,
      x: 100,
      y: 0,
      armed: true,
      armedFrom: 0,
    });
    const roster: SalvageBody[] = [
      craft(PLAYER_BODY_ID + 1, 110),
      { ...craft(3, 20), kind: "wreck" },
      { ...craft(-3, 25), carrierId: 42 },
      { ...craft(4, 30), hull: 0 },
      craft(5, 80),
      ...flight.bodies(),
    ];
    flight.resolve(quarter, 0, roster, star, [], damage, () => {});
    expect(
      flight.events.find((event) => event.kind === "detonation")?.x,
    ).toBeCloseTo(45);
  });
  it("protects a carrier from the armed fuse but forces terrain bursts even during coast", () => {
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      x: 0,
      y: 0,
      previousX: 0,
      previousY: 0,
      armed: true,
      armedFrom: 0,
    });
    const carrier = craft(PLAYER_BODY_ID, 45),
      enemy = craft(PLAYER_BODY_ID + 1, 12);
    const outside = craft(42, 45.01);
    const roster = [carrier, enemy, outside, ...flight.bodies()];
    flight.resolve(quarter, 0, roster, star, [], damage, () => {});
    expect(flight.events).toHaveLength(0);
    drone.armed = false;
    flight.resolve(
      quarter,
      quarter,
      roster,
      createStar("G", 60, 0),
      [],
      damage,
      () => {},
    );
    expect(flight.events.filter((e) => e.kind === "detonation")).toHaveLength(
      1,
    );
    expect(carrier.hull).toBe(70);
    expect(outside.hull).toBe(100);
    expect(enemy.hull).toBe(67);
  });
  it("orders moving terrain contacts against earlier fuse events", () => {
    for (const armed of [false, true]) {
      const { flight, drone } = flightWithDrone();
      Object.assign(drone, {
        released: true,
        previousX: 0,
        previousY: 0,
        x: 100,
        y: 0,
        vx: 100,
        vy: 0,
        armed,
        armedFrom: 0,
      });
      const world: CollisionBody = {
        id: "world:planet:1",
        kind: "kinematic",
        shape: { radius: 5 },
        start: { x: 90, y: 0, rotation: 0 },
        end: { x: 50, y: 0, rotation: 0 },
        vx: -40,
        vy: 0,
        spin: 0,
        mass: Infinity,
        inertia: Infinity,
      };
      const bodies = [world];
      const contacts = droneContacts(flight, 1, [], bodies);
      new CollisionWorld().resolve(bodies, 1, contacts.impact);
      contacts.finish();
      const roster = [craft(PLAYER_BODY_ID + 1, 55), ...flight.bodies()];
      flight.resolve(1, 0, roster, star, [], damage, () => {});
      const event = flight.events.find((entry) => entry.kind === "detonation");
      expect(event).toBeDefined();
      expect(event?.x).toBeCloseTo(armed ? 20 : (100 * 82) / 140, 3);
    }
  });
  it("resolves a lethal wave before a later proximity fuse and gives each overlapping front one hit", () => {
    const { flight, drone } = flightWithDrone();
    Object.assign(drone, {
      x: 100,
      y: 0,
      previousX: 40,
      previousY: 0,
      armed: true,
      armedFrom: 0,
      hull: 3,
    });
    const enemy = craft(PLAYER_BODY_ID + 1, 105);
    const adapter = flight.bodies()[0];
    Object.assign(adapter, { previousX: 40, sweepEndX: 100 });
    const bystander: SalvageBody = { ...craft(12, 70), kind: "wreck" };
    for (const id of [-20, -21])
      flight.waves.push({
        id,
        carrierId: PLAYER_BODY_ID,
        x: 0,
        y: 0,
        time: -0.16,
        hit: new Set(),
      });
    const roster = [enemy, adapter, bystander];
    flight.resolve(quarter, 0, roster, star, [], damage, () => {});
    expect(flight.drones).toHaveLength(0);
    expect(flight.events.some((e) => e.kind === "detonation")).toBe(false);
    for (let tick = 1; tick < 200; tick++)
      flight.resolve(
        quarter,
        tick * quarter,
        roster,
        star,
        [],
        damage,
        () => {},
      );
    expect(bystander.hull).toBe(94);
    expect(flight.waves).toHaveLength(0);
  });
  it("sweeps fast translating material across both sides of the expanding front and ignores missing material", () => {
    const fragment: SalvageBody = {
      ...craft(123, -220),
      kind: "fragment",
      previousX: 220,
      x: -220,
      y: 18,
      previousY: 18,
      rotation: 0.5,
      previousRotation: 0,
      shardIndex: 1,
    };
    const hit = sweptFront(
      fragment,
      { x: 0, y: 0 },
      0,
      1,
      35,
      35 + (166 * quarter) / DRONE_WAVE_SECONDS,
    );
    expect(hit?.t).toBeGreaterThan(0);
    expect(hit?.t).toBeLessThan(0.5);
    expect(
      sweptFront(
        { ...fragment, kind: "wreck", releasedMask: 255 },
        { x: 0, y: 0 },
        0,
        1,
        35,
        36,
      ),
    ).toBeUndefined();
  });
  it("releases three of four ready mounts in a fitted Gauntlet and continues a moving intercept while Off", () => {
    const build = launcher();
    build.hull.fill("drone-launcher");
    build.aft.fill("drone-launcher");
    const sim = new Simulation({
      ...gameSettings("fighter"),
      mode: "gauntlet",
      loadout: build,
      arrival: false,
      seed: 342,
    });
    sim.planets.length = 0;
    sim.star.pos.set(10000, 10000);
    sim.ship.pos.set(400, 540);
    sim.ship.vel.set(0, 0);
    sim.ship.rotation = 0;
    const pirate = sim.opponents[0];
    pirate.ship.pos.set(630, 540);
    pirate.ship.vel.set(5, 0);
    for (const weapon of pirate.weapons) weapon.readyAt = Infinity;
    sim.start();
    sim.step(idle);
    expect(sim.droneFlight.drones).toHaveLength(3);
    expect(sim.salvage?.energySpent).toBe(6);
    expect(sim.salvage?.weapons.filter((w) => w.readyAt > 0)).toHaveLength(3);
    expect(sim.toggleWeapons()).toBe(true);
    let ignited = false,
      burst = false;
    for (let tick = 0; tick < 500 && !burst; tick++) {
      // Keep the intercept independent of the Mk.1 pilot and its fitting.
      pirate.ship.pos.set(630 + 5 * (tick + 1) * STEP, 540);
      pirate.ship.vel.set(5, 0);
      sim.step(idle);
      ignited ||= sim.droneFlight.drones.some((d) => d.armed && d.thrust > 0);
      burst ||= sim.droneFlight.events.some((e) => e.kind === "detonation");
    }
    expect(ignited).toBe(true);
    expect(burst).toBe(true);
    expect(pirate.ship.pos.x).toBeGreaterThan(630);
    expect(pirate.resources.hull).toBeLessThan(100);
    expect(sim.salvage?.energySpent).toBe(6);
  });
  it("lets Survival point defence intercept a hostile drone after its carrier dies", () => {
    const build = defaultLoadout("fighter-mk2");
    build.hull[0] = "ion-point-defence";
    const sim = new Simulation({
      ...gameSettings("fighter-mk2"),
      loadout: build,
      seed: 12,
    });
    sim.planets.length = 0;
    sim.star.pos.set(10000, 10000);
    sim.ship.pos.set(400, 500);
    sim.ship.vel.set(0, 0);
    sim.ship.rotation = 0;
    sim.start();
    sim.ticks = 45 * 60 - 1;
    sim.step(idle);
    const pirate = sim.opponent;
    if (!pirate || !sim.salvage) throw new Error("Expected Survival opponents");
    pirate.ship.pos.set(480, 500);
    pirate.ship.vel.set(0, 0);
    pirate.ship.rotation = Math.PI;
    pirate.combat = new SalvageSystem(launcher(), 12);
    pirate.weapons = pirate.combat.weapons;
    sim.salvage.weapons[0].readyAt = Infinity;
    sim.step(idle);
    const drone = sim.droneFlight.drones[0];
    expect(drone).toBeDefined();
    pirate.resources.hull = 0;
    sim.step(idle);
    expect(sim.opponent).toBeNull();
    const untargeted = sim.salvage.pointDefenceDischarges;
    sim.salvage.weapons[0].readyAt = 0;
    for (let i = 0; i < 90 && sim.droneFlight.drones.length; i++)
      sim.step(idle);
    expect(sim.salvage.pointDefenceDischarges).toBeGreaterThan(untargeted);
    expect(sim.droneFlight.drones).toHaveLength(0);
    expect(
      sim.droneFlight.events.filter((e) => e.kind === "detonation"),
    ).toHaveLength(0);
  });
  it("does not recover onto a replacement pirate at the same roster index", () => {
    // Isolate carrier identity from the replacement's point defence.
    const sim = new Simulation(
      { ...gameSettings("fighter-mk2"), seed: 37 },
      {
        ...RANKED_HOSTILE_ARRIVALS,
        roster: [{ type: "scout", weight: 1 }],
      },
    );
    sim.planets.length = 0;
    sim.star.pos.set(10000, 10000);
    sim.ship.pos.set(450, 540);
    sim.start();
    sim.ticks = 45 * 60 - 1;
    sim.step(idle);
    const first = sim.opponent;
    if (!first) throw new Error("Expected Survival arrival");
    first.ship.pos.set(650, 540);
    first.ship.vel.set(0, 0);
    first.combat = new SalvageSystem(launcher(), 37);
    first.weapons = first.combat.weapons;
    sim.step(idle);
    const drone = sim.droneFlight.drones[0];
    expect(drone).toBeDefined();
    first.resources.hull = 0;
    sim.step(idle);
    // Keep the orphan clear of other contacts until the replacement arrives.
    Object.assign(drone, { released: true, x: 800, y: 540, vx: 0, vy: 0 });
    sim.ship.pos.set(1600, 540);
    for (let i = 0; i < 61 * 60 && !sim.opponent; i++) sim.step(idle);
    const next = sim.opponents[0];
    if (!next) throw new Error("Expected replacement arrival");
    Object.assign(drone, { x: 800, y: 540, vx: 0, vy: 0 });
    next.ship.pos.set(drone.x, drone.y);
    next.resources.power = 1;
    Object.assign(drone, { age: 2, released: true, armed: true, armedFrom: 0 });
    sim.step(idle);
    expect(drone.destination).toBeNull();
    expect(sim.droneFlight.drones).toContain(drone);
    expect(next.resources.power).toBeLessThan(2);
  });
});
