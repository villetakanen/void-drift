import {
  CURRENT_ARENA_RADIUS,
  ENGINE_CUTOFF,
  EnginePlume,
  type GameObject,
  type Planet,
  type PlumeEmitter,
  type Resources,
  type Star,
  updateShip,
  Vec2,
} from "@void-drift/core";
import type { z } from "zod";
import { type AhkObjective, updateAhkObjective } from "./ahk-objective";
import {
  applyBuildEngines,
  buildDrain,
  buyFissionIgnition,
  type FissionTick,
  solarCharge,
} from "./build-flight";
import { buildCollisionRadius, buildPlumeEmitters } from "./build-renderer";
import {
  EnemyCapabilitiesSchema,
  type EnemyObjective,
  updateEnemyObjectiveForCapacity,
} from "./enemy-ai";
import { gravityCollectionRate, gravitySource } from "./gravity-collection";
import { SalvageSystem, type WeaponEvent, type WeaponState } from "./salvage";
import {
  GauntletActorIdSchema,
  GauntletAllegianceSchema,
  GauntletLifecycleSchema,
} from "./schemas/gauntlet";
import {
  ASSEMBLED_ION_DEFAULTS,
  type AssembledIonSettings,
} from "./schemas/ion";
import {
  AHK_LOADOUT,
  buildStats,
  defaultLoadout,
  type FlightLoadout,
  type FlightParts,
  type Loadout,
  LoadoutSchema,
  PARTS,
} from "./schemas/loadout";
import { ENCOUNTER } from "./schemas/salvage";
import { planScout } from "./scout-pilot";

export type GauntletLifecycle = z.infer<typeof GauntletLifecycleSchema>;
export const GAUNTLET_SHIP_CONTACT = { restitution: 0.25, damage: 5 } as const;
interface GauntletActorCommon {
  id: z.infer<typeof GauntletActorIdSchema>;
  fissionReadyAt: FissionTick["readyAt"];
  readonly stats: ReturnType<typeof buildStats>;
  allegiance: "hostile";
  lifecycle: GauntletLifecycle;
  ship: GameObject;
  loadout: FlightLoadout;
  resources: Resources;
  engineTimers: Record<string, number>;
  angularMotion: { velocity: number };
  engineOutput: ReturnType<typeof applyBuildEngines>;
  plume: EnginePlume;
  emitters: PlumeEmitter[];
  weapons: WeaponState[];
  weaponEvents: WeaponEvent[];
  combat: SalvageSystem;
}

export type GauntletActor = GauntletActorCommon &
  (
    | {
        kind: "scout";
        name: "Scout";
        objective: EnemyObjective;
        loadout: Loadout;
      }
    | {
        kind: "ahk-mk1";
        name: "A/H-K Mk.1";
        objective: AhkObjective;
        loadout: typeof AHK_LOADOUT;
      }
  );

export function isLiveGauntletActor(actor: GauntletActor): boolean {
  return actor.lifecycle !== "destroyed" && actor.lifecycle !== "departed";
}

export interface MountedActorState {
  ship: GameObject;
  loadout: FlightLoadout;
  resources: Resources;
  engineTimers: Record<string, number>;
  angularMotion: { velocity: number };
  engineOutput: ReturnType<typeof applyBuildEngines>;
}

export interface MountedStepResult {
  solarCollected: number;
  collected: number;
  gravityDirection?: number;
}

/** Shared mounted-actor substep for the player and enemy ships. */
export function stepMountedActor(
  actor: MountedActorState,
  input: { leftThruster: boolean; rightThruster: boolean; fire: boolean },
  dt: number,
  star: Star,
  planets: Planet[],
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  profile = { thrustMultiplier: 1, turnMultiplier: 1, hullMultiplier: 1 },
  practice = false,
  parts: FlightParts = PARTS,
  advancePlanets = true,
  stats = buildStats(actor.loadout, parts),
  fission?: FissionTick,
  onBoundary?: (ship: GameObject) => boolean,
  onDepleted?: () => void,
  playgroundOn = false,
  arenaRadius = CURRENT_ARENA_RADIUS,
  sharedContacts = false,
): MountedStepResult {
  if (playgroundOn && actor.loadout.chassis === "fighter-mk2")
    stats = buildStats(actor.loadout, parts, true);
  const distance = Math.hypot(
    actor.ship.pos.x - star.pos.x,
    actor.ship.pos.y - star.pos.y,
  );
  const solar = solarCharge(distance, star, stats.coils);
  const supplied =
    actor.resources.power + (solar - stats.lifeSupportDrain) * dt;
  if (!practice && supplied <= 0) onDepleted?.();
  const source = gravitySource(actor.ship, planets);
  const gravityDirection = source
    ? Math.atan2(
        actor.ship.pos.y - source.pos.y,
        actor.ship.pos.x - source.pos.x,
      )
    : undefined;
  const collected = source
    ? Math.max(
        0,
        Math.min(
          stats.capacity - supplied,
          gravityCollectionRate(actor.loadout) * dt,
        ),
      )
    : 0;
  const available = practice
    ? stats.capacity
    : Math.max(0, Math.min(stats.capacity, supplied + collected));
  const requested = Math.max(
    0,
    (buildDrain(
      actor.loadout,
      input,
      actor.angularMotion.velocity,
      dt,
      ion,
      1,
      stats.mass,
      parts,
      undefined,
      playgroundOn,
    ) -
      stats.lifeSupportDrain) *
      dt,
  );
  const spent = practice ? requested : Math.min(available, requested);
  const fraction = practice ? 1 : requested > 0 ? spent / requested : 0;
  actor.resources.power = practice ? stats.capacity : available - spent;
  actor.engineOutput = applyBuildEngines(
    actor.ship,
    actor.loadout,
    input,
    dt,
    fraction > 0,
    actor.engineTimers,
    fraction,
    actor.angularMotion,
    ion,
    parts,
    stats,
  );
  if (fission)
    buyFissionIgnition(
      actor.ship,
      actor.loadout,
      input,
      actor.resources,
      actor.angularMotion,
      ion,
      parts,
      stats,
      fission,
      playgroundOn,
    );
  updateShip(
    actor.ship,
    { leftThruster: false, rightThruster: false, fire: false },
    dt,
    1920,
    1080,
    star,
    planets,
    actor.resources,
    undefined,
    profile,
    { drag: 0, speedLimit: null },
    "inverse-square",
    600,
    ENGINE_CUTOFF,
    advancePlanets,
    onBoundary,
    arenaRadius,
    sharedContacts,
  );
  return {
    solarCollected: solar * dt,
    collected,
    ...(gravityDirection === undefined ? {} : { gravityDirection }),
  };
}

export function pirateLoadout(): Loadout {
  const loadout = defaultLoadout("scout");
  loadout.side = "ion";
  loadout.hull[0] = "plasma-rifle";
  loadout.aft[0] = "light-ion-cannon";
  return LoadoutSchema.parse(loadout);
}

export function createPirate(
  angle: number,
  seed = 1,
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  id: GauntletActor["id"] = "pirate-1",
  arenaRadius = CURRENT_ARENA_RADIUS,
): GauntletActor {
  return createActor("scout", angle, seed, ion, id, arenaRadius);
}

export function createAhk(
  angle: number,
  seed = 1,
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  arenaRadius = CURRENT_ARENA_RADIUS,
): GauntletActor & { kind: "ahk-mk1" } {
  return createActor(
    "ahk-mk1",
    angle,
    seed,
    ion,
    "ahk-mk1",
    arenaRadius,
  ) as GauntletActor & { kind: "ahk-mk1" };
}

function createActor(
  kind: "scout" | "ahk-mk1",
  angle: number,
  seed: number,
  ion: AssembledIonSettings,
  id: GauntletActor["id"],
  arenaRadius: number,
): GauntletActor {
  const allegiance = GauntletAllegianceSchema.parse("hostile");
  if (allegiance !== "hostile")
    throw new Error("Pirate allegiance schema mismatch");
  const loadout = kind === "scout" ? pirateLoadout() : AHK_LOADOUT;
  const stats = buildStats(loadout);
  const radius = buildCollisionRadius(loadout);
  const emitters = buildPlumeEmitters(loadout);
  const combat = new SalvageSystem(loadout, seed, ion, {
    ...ENCOUNTER,
    radius: arenaRadius,
  });
  const ship: GameObject = {
    pos: new Vec2(
      960 + (arenaRadius - 20) * Math.cos(angle),
      540 + (arenaRadius - 20) * Math.sin(angle),
    ),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: angle + Math.PI + Math.PI / 6,
    radius,
  };
  ship.vel.set(600 * Math.cos(ship.rotation), 600 * Math.sin(ship.rotation));
  const common = {
    id: GauntletActorIdSchema.parse(id),
    fissionReadyAt: {},
    allegiance,
    lifecycle: GauntletLifecycleSchema.parse("arriving"),
    ship,
    loadout,
    resources: { hull: 100 * stats.hullMultiplier, power: stats.capacity },
    engineTimers: {},
    angularMotion: { velocity: 0 },
    engineOutput: {
      left: 0,
      right: 0,
      side2: [0, 0],
      aft: [0],
      stabilizers: [0, 0],
    },
    plume: new EnginePlume(),
    emitters,
    weapons: combat.weapons,
    weaponEvents: [],
    combat,
  };
  let fittedBuild = loadout;
  let fittedStats = stats;
  return kind === "scout"
    ? {
        ...common,
        kind,
        name: "Scout",
        objective: "pursue",
        loadout: loadout as Loadout,
        get stats() {
          if (fittedBuild !== this.loadout) {
            fittedBuild = this.loadout;
            fittedStats = buildStats(fittedBuild);
          }
          return fittedStats;
        },
      }
    : {
        ...common,
        kind,
        name: "A/H-K Mk.1",
        objective: "attack",
        loadout: AHK_LOADOUT,
        stats,
      };
}

export type PilotCommand = {
  leftThruster: boolean;
  rightThruster: boolean;
  fire: false;
};
export const NO_PILOT_COMMAND: PilotCommand = {
  leftThruster: false,
  rightThruster: false,
  fire: false,
};

/** One live enemy flight substep; the simulation owns the planetary clock. */
export function stepGauntletActor(
  actor: GauntletActor,
  input: PilotCommand,
  dt: number,
  star: Star,
  planets: Planet[],
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  fission?: Omit<FissionTick, "readyAt">,
  arenaRadius = CURRENT_ARENA_RADIUS,
  sharedContacts = false,
) {
  if (!isLiveGauntletActor(actor)) return;
  if (actor.kind === "ahk-mk1" && actor.resources.power <= 0)
    actor.objective = "depart";
  stepMountedActor(
    actor,
    input,
    dt,
    star,
    planets,
    ion,
    undefined,
    false,
    PARTS,
    false,
    actor.stats,
    fission && { ...fission, readyAt: actor.fissionReadyAt },
    () => {
      if (actor.kind !== "ahk-mk1") return false;
      if (actor.resources.power <= 0) actor.objective = "depart";
      if (actor.objective !== "depart") return false;
      actor.lifecycle = GauntletLifecycleSchema.parse("departed");
      return true;
    },
    () => {
      if (actor.kind === "ahk-mk1") actor.objective = "depart";
    },
    false,
    arenaRadius,
    sharedContacts,
  );
  if (actor.kind === "ahk-mk1" && actor.resources.power <= 0)
    actor.objective = "depart";
}

const scoutCapabilities = EnemyCapabilitiesSchema.parse({
  solarRecovery: true,
});

export function updateEnemyObjective(
  actor: GauntletActor,
  airborneDrones = 0,
  planets: readonly Planet[] = [],
) {
  if (actor.kind === "ahk-mk1") {
    actor.objective = updateAhkObjective({
      priorObjective: actor.objective,
      energy: actor.resources.power,
      capacity: actor.stats.capacity,
      airborneDrones,
      inPlanetaryWell: !!gravitySource(actor.ship, planets),
    });
    return actor.objective;
  }
  return updateEnemyObjectiveForCapacity(
    actor,
    actor.stats.capacity,
    scoutCapabilities.solarRecovery,
  );
}

export interface PiratePilotPlan {
  command: PilotCommand;
  horizonSeconds: number;
  candidateCount: number;
  score: number;
  path: Array<{ x: number; y: number }>;
}

/** Gauntlet supplies the Scout pilot with its actor and current target. */
export function planPirate(
  actor: GauntletActor,
  target: GameObject,
  star: Star,
  planets: Planet[],
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  arenaRadius?: number,
): PiratePilotPlan {
  if (actor.kind !== "scout") throw new Error("planPirate requires a Scout");
  return planScout(actor, target, star, planets, ion, arenaRadius);
}

export function planPirateCommand(
  actor: GauntletActor,
  target: GameObject,
  star: Star,
  planets: Planet[],
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  arenaRadius?: number,
) {
  return planPirate(actor, target, star, planets, ion, arenaRadius).command;
}
