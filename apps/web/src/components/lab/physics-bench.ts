import {
  airDensity,
  bounceOffSurface,
  CONTACT_HULLS,
  type CollisionBody,
  CollisionWorld,
  getPlanetInfluenceRadius,
} from "@void-drift/core";
import {
  acquireFleetTargets,
  buildCollisionRadius,
  buildMounts,
  buildPlumeEmitters,
  createPirate,
  defaultLoadout,
  SUBSTEP_DT as dt,
  LoadoutSchema,
  liveShipBody,
  PARTS,
  resolveLegacyPair,
  SalvageSystem,
  Simulation,
  STEP,
  SUBSTEP_COUNT,
  stabilizerGroup,
  stepMountedActor,
  stockSettings,
} from "@void-drift/mode-a";

export type Model = "Current" | "Legacy";
export type Fleet = "18 Bugs" | "Mixed";
const mixed = [
  "bug",
  "corvette-mk1",
  "wasp",
  "fighter-mk2",
  "bug",
  "wasp",
  "fighter-mk2",
  "bug",
  "wasp",
  "bug",
  "wasp",
  "fighter-mk2",
  "bug",
  "wasp",
  "corvette-mk1",
  "bug",
  "fighter-mk2",
  "wasp",
] as const;
const count = mixed.length;
function fitting(chassis: (typeof mixed)[number]) {
  const build = defaultLoadout(chassis);
  build.hull[0] = "ion-point-defence";
  const loadout = LoadoutSchema.parse(build);
  const engines = buildMounts(loadout).filter(
    (m) => m.part && PARTS[m.part].category === "E",
  );
  return {
    loadout,
    engines,
    hull: CONTACT_HULLS[chassis],
    circle: { radius: buildCollisionRadius(loadout) },
  };
}
const origin = { x: 960, y: 540, rotation: 0 };

export class PhysicsBench {
  readonly sim = new Simulation({
    ...stockSettings(),
    mode: "practice",
    arrival: false,
  });
  readonly earth;
  readonly reach;
  readonly shapes: CollisionBody["shape"][] = [];
  private readonly fittings: ReturnType<typeof fitting>[] = [];
  private world = new CollisionWorld();
  shipContacts = 0;
  planetContacts = 0;
  shots = 0;
  collisionMs = 0;
  weaponMs = 0;
  constructor(
    readonly model: Model,
    readonly fleet: Fleet = "18 Bugs",
  ) {
    const sim = this.sim;
    sim.start();
    const earth = sim.planets.find((p) => p.id === "cradle");
    if (!earth) throw new Error("Missing Practice Earth body");
    this.earth = earth;
    earth.displayName = "Earth";
    earth.orbitSpeed = 0;
    earth.pos.set(origin.x, origin.y);
    sim.planets.splice(0, sim.planets.length, earth);
    this.reach = getPlanetInfluenceRadius(earth);
    sim.star.pos.set(-100000, -100000);
    sim.ship.pos.set(-100000, -100000);
    sim.opponents.length = 0;

    for (let i = 0; i < count; i++) {
      const fit = fitting(fleet === "Mixed" ? mixed[i] : "bug");
      this.fittings.push(fit);
      const { loadout, hull, circle } = fit;
      this.shapes.push(model === "Current" ? hull : circle);
      const actor = createPirate(0, i + 1);
      const angle = (i * 2 * Math.PI) / count;
      // Stagger the larger hulls across two rings without changing the Bug baseline.
      const distance =
        earth.radius +
        (fleet === "Mixed" ? 50 + (i % 2) * 56 : 32 + (i % 3) * 22);
      actor.loadout = loadout;
      actor.ship.collisionShape = hull;
      actor.ship.radius = hull.radius;
      actor.ship.pos.set(
        origin.x + distance * Math.cos(angle),
        origin.y + distance * Math.sin(angle),
      );
      const speed = i % 2 ? 55 : -55;
      actor.ship.vel.set(-speed * Math.sin(angle), speed * Math.cos(angle));
      actor.ship.rotation = angle + Math.PI;
      actor.resources = { hull: 100, power: actor.stats.capacity };
      actor.emitters = buildPlumeEmitters(loadout);
      actor.combat = new SalvageSystem(loadout, i + 1);
      actor.weapons = actor.combat.weapons;
      actor.lifecycle = "active";
      sim.opponents.push(actor);
    }
  }
  get population() {
    let gravity = 0,
      air = 0;
    for (const { ship } of this.sim.opponents) {
      if (
        Math.hypot(ship.pos.x - origin.x, ship.pos.y - origin.y) <= this.reach
      )
        gravity++;
      if (airDensity(ship, this.earth) > 0) air++;
    }
    return { gravity, air };
  }
  step() {
    const { sim } = this;
    const fleet = sim.opponents;
    for (let sub = 0; sub < SUBSTEP_COUNT; sub++) {
      const previous = fleet.map(({ ship }) => ({
        x: ship.pos.x,
        y: ship.pos.y,
        rotation: ship.rotation,
      }));
      // Legacy planet bounces precede position integration.
      if (this.model === "Legacy") {
        const before = performance.now();
        for (const [i, { ship }] of fleet.entries()) {
          if (
            bounceOffSurface(
              ship,
              this.earth.pos,
              this.earth.radius + this.shapes[i].radius,
            ) !== null
          )
            this.planetContacts++;
        }
        this.collisionMs += performance.now() - before;
      }
      for (const [i, actor] of fleet.entries()) {
        const phase =
          (sim.ticks * SUBSTEP_COUNT + sub + Math.floor(i / count / dt)) %
          Math.round(1 / dt);
        const input = {
          leftThruster: true,
          rightThruster: phase >= 0.5 / dt,
          fire: false,
        };
        // Practice supply sustains thrust and keeps production mount funding active.
        stepMountedActor(
          actor,
          input,
          dt,
          sim.star,
          sim.planets,
          sim.settings.ion,
          undefined,
          true,
          undefined,
          false,
          actor.stats,
          undefined,
          undefined,
          undefined,
          false,
          sim.arenaRadius,
          true,
        );
      }
      const start = performance.now();
      if (this.model === "Legacy") {
        for (const [i, { ship }] of fleet.entries())
          ship.radius = this.shapes[i].radius;
        for (const [i, a] of fleet.entries()) {
          for (let j = i + 1; j < fleet.length; j++) {
            if (resolveLegacyPair(a, fleet[j], previous[i], previous[j], dt))
              this.shipContacts++;
          }
        }
        for (const [i, { ship }] of fleet.entries())
          ship.radius = this.fittings[i].hull.radius;
      } else {
        const bodies: CollisionBody[] = fleet.map(
          ({ ship, angularMotion, stats, loadout }, i) => ({
            id: `ship:${i + 1}`,
            kind: "dynamic",
            shape: this.shapes[i],
            start: previous[i],
            end: { x: ship.pos.x, y: ship.pos.y, rotation: ship.rotation },
            vx: ship.vel.x,
            vy: ship.vel.y,
            spin: angularMotion.velocity,
            mass: stats.mass,
            inertia:
              stats.mass * stabilizerGroup(loadout.chassis).inertiaPerMass,
            maxSpin:
              ((stats.maxTurn ?? sim.settings.ion.maxTurn) * Math.PI) / 180,
          }),
        );
        const planet: CollisionBody = {
          id: "world:planet:earth",
          kind: "kinematic",
          shape: { radius: this.earth.radius },
          start: origin,
          end: origin,
          vx: 0,
          vy: 0,
          spin: 0,
          mass: Infinity,
          inertia: Infinity,
        };
        this.world.resolve([...bodies, planet], dt, (a, b) => {
          if (a === planet || b === planet) this.planetContacts++;
          else this.shipContacts++;
        });
        for (const [i, body] of bodies.entries()) {
          const { ship, angularMotion } = fleet[i];
          ship.pos.set(body.end.x, body.end.y);
          ship.vel.set(body.vx, body.vy);
          ship.rotation = body.end.rotation;
          angularMotion.velocity = body.spin;
        }
      }
      const weaponStart = performance.now();
      this.collisionMs += weaponStart - start;
      const roster = fleet.map(({ ship, resources }, i) =>
        liveShipBody(i + 1, ship, resources.hull, () => {}),
      );
      const targets = acquireFleetTargets(
        roster,
        fleet.map(({ ship, combat }, i) => ({
          ship,
          system: combat,
          shooterId: i + 1,
        })),
        sim.star,
        sim.planets,
        dt,
      );
      for (const [i, actor] of fleet.entries()) {
        const { combat } = actor;
        const before = combat.pointDefenceDischarges;
        combat.stepWeapons(
          dt,
          actor.ship,
          sim.star,
          actor.resources,
          actor.stats.capacity,
          sim.planets,
          roster,
          undefined,
          { shooterId: i + 1 },
          targets.get(combat),
          previous[i],
        );
        actor.weaponEvents = combat.events;
        this.shots += combat.pointDefenceDischarges - before;
      }
      this.weaponMs += performance.now() - weaponStart;
    }
    for (const [index, actor] of fleet.entries()) {
      const { engines } = this.fittings[index];
      const output = actor.engineOutput;
      actor.emitters.forEach((e, i) => {
        const mount = engines[i];
        if (!mount) e.output = output.stabilizers[i - engines.length] ?? 0;
        else if (actor.loadout.chassis === "corvette-mk1") {
          const port = mount.y < 0;
          e.output =
            mount.index === 1
              ? output.side2[port ? 0 : 1]
              : port
                ? output.left
                : output.right;
        } else e.output = mount.index === 0 ? output.left : output.right;
      });
      actor.plume.stepMounted(STEP, actor.ship, actor.emitters);
    }
    sim.ticks++;
  }
}
