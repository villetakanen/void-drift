import type {
  AirSample,
  GameObject,
  MassWell,
  Planet,
  PlumeEmitter,
  PropulsionInterval,
  Star,
} from "@void-drift/core";
import {
  ARENA_RADIUS,
  assignPlanetSystemPositions,
  CONFIG,
  CONTACT_HULLS,
  CollisionWorld,
  CURRENT_ARENA_RADIUS,
  densestAirSample,
  ENGINE_CUTOFF,
  EnginePlume,
  GravityFlightSchema,
  initializePlanets,
  massWellReach,
  StarWorldHudIdentitySchema,
  sweepContact,
  updateHull,
  updatePlanetOrbit,
  updatePower,
  updateShip,
  Vec2,
} from "@void-drift/core";
import { ahkAllowsLaunch } from "./ahk-objective";
import { planAhk } from "./ahk-pilot";
import { type FissionIgnitionEvent, solarCharge } from "./build-flight";
import {
  buildCollisionRadius,
  buildMounts,
  buildPlumeEmitters,
} from "./build-renderer";
import { SHIP_PROFILE_BY_ID } from "./config";
import { droneContacts } from "./drone-contacts";
import { DroneFlight } from "./drone-flight";
import { type FissionContact, FissionFlight } from "./fission-contact";
import { type ContactShip, shipContactImpact } from "./flight-contacts";
import { createStar } from "./game-loop";
import {
  createAhk,
  createPirate,
  GAUNTLET_SHIP_CONTACT,
  type GauntletActor,
  isLiveGauntletActor,
  NO_PILOT_COMMAND,
  type PilotCommand,
  type PiratePilotPlan,
  pirateLoadout,
  planPirate,
  stepGauntletActor,
  stepMountedActor,
  updateEnemyObjective,
} from "./gauntlet";
import { GRAVITY_COLLECTION } from "./gravity-collection";
import { habitableMass } from "./habitable-world";
import {
  GAUNTLET_ROSTER,
  HostileArrivalConfigSchema,
  type HostileType,
  RANKED_HOSTILE_ARRIVALS,
  selectHostileType,
} from "./hostile-encounter";
import {
  applyMercurialGravity,
  MERCURIAL_ROCK_RADIUS,
  mercurialMass,
  PRACTICE_MERCURY_ORBIT,
  PRACTICE_MERCURY_TRAVEL_SPEED,
} from "./mercurial-rock";
import {
  PRACTICE_CRADLE_COLOR,
  PRACTICE_CRADLE_ORBIT,
  PRACTICE_CRADLE_RADIUS,
  PRACTICE_CRADLE_TRAVEL_SPEED,
} from "./practice-cradle";
import {
  PRACTICE_VENUS_ORBIT,
  PRACTICE_VENUS_RADIUS,
  PRACTICE_VENUS_TRAVEL_SPEED,
} from "./practice-venus";
import { isRankedRun } from "./ranked-run";
import type {
  SalvageBody,
  TargetingMetrics,
  WeaponEvent,
  WeaponState,
} from "./salvage";
import {
  contactTime,
  type FlightTickInput,
  fittedWeaponKinds,
  liveShipBody,
  SalvageSystem,
  weaponsEnergyEmergency,
} from "./salvage";
import { salvageContacts } from "./salvage-contacts";
import {
  type FlightSettings,
  FlightSettingsSchema,
  ReplaySchema,
} from "./schemas/flight";
import { createInitialGameState } from "./schemas/game-state";
import { type GauntletResult, GauntletResultSchema } from "./schemas/gauntlet";
import type { GravityTuning } from "./schemas/gravity";
import { STABILIZER_STRENGTH } from "./schemas/ion";
import {
  AHK_LOADOUT,
  buildStats,
  defaultLoadout,
  type FlightLoadout,
  type FlightParts,
  PARTS,
  partIon,
  starterLoadout,
} from "./schemas/loadout";
import {
  type DerelictsResult,
  DerelictsResultSchema,
  DRONE_LAUNCHER,
  ENCOUNTER,
  RANKED_SURVIVAL_ENCOUNTER,
  SURVIVAL_ENCOUNTER,
} from "./schemas/salvage";
import type { ShipProfileId } from "./schemas/ship-profile";
import { STEP, SUBSTEP_COUNT, SUBSTEP_DT } from "./simulation-timing";
import { generateSolarSystem } from "./solar-system";
import { stabilizerGroup } from "./stabilizers";
import {
  acquireFleetTargets,
  PLAYER_BODY_ID,
  type WeaponAcquisition,
} from "./targeting";
import { ATMOSPHERE_TUNING, GRAVITY_TUNING, PRACTICE_SYSTEM } from "./tuning";
import { applyYellowFamilyProfile } from "./yellow-star-family";

export { STEP, SUBSTEP_COUNT, SUBSTEP_DT } from "./simulation-timing";
/** Survival score points for each collected derelict energy cell. */
export const CELL_SCORE = 20;
export { CHALLENGE } from "../schemas/highscore";
export const GRAVITY_FLIGHT = GravityFlightSchema.parse({
  engineSpeedScale: 600,
});
/** A configured body's well under the gravity tuning's mass law. */
export function tunedMassWell(
  mass: number,
  tuning: GravityTuning = GRAVITY_TUNING,
): MassWell {
  return { mass, cutoff: tuning.cutoff, falloff: tuning.falloff };
}
/** A configured planet's mass from the tuning file; every configured planet needs one. */
/** The densest air the ship is in this tick, or null outside every atmosphere. */
export function playerAirSample(
  ship: GameObject,
  planets: readonly Planet[],
): AirSample | null {
  return densestAirSample(ship, planets);
}
export function planetMass(
  id: string | undefined,
  tuning: GravityTuning = GRAVITY_TUNING,
  radius: number = tuning.mercurial.referenceRadius * 1.5,
  seasonal = false,
): number {
  if (id === "moon" || id === "outer-mercurial" || id === "outer-mercurial-2")
    return mercurialMass(radius, tuning.mercurial, seasonal);
  if (id === "habitable" || id === "habitable-2")
    return habitableMass(radius, tuning.habitable, seasonal);
  const mass = id === undefined ? undefined : tuning.planetMass[id];
  if (mass === undefined)
    throw new Error(`No mass for planet ${id ?? "(no id)"} in the tuning file`);
  return mass;
}
/** Puts the play sun and configured planets on the mass law. */
export function applyGravityTuning(
  star: Star,
  planets: Planet[],
  tuning: GravityTuning = GRAVITY_TUNING,
  seasonal = false,
) {
  setStarMassWell(star, {
    ...tunedMassWell(tuning.sunMass, tuning),
    ...(!seasonal && star.massWell?.radiusDelta !== undefined
      ? { radiusDelta: star.massWell.radiusDelta }
      : {}),
  });
  for (const planet of planets) {
    if (
      planet.id === "moon" ||
      planet.id === "outer-mercurial" ||
      planet.id === "outer-mercurial-2"
    )
      applyMercurialGravity(planet, tuning, seasonal);
    else {
      const mass = planetMass(planet.id, tuning, planet.radius, seasonal);
      if (planet.id === "habitable" || planet.id === "habitable-2")
        planet.mass = mass;
      planet.massWell = {
        ...tunedMassWell(mass, tuning),
        ...(seasonal ? {} : { radiusDelta: planet.radius / 3 }),
      };
    }
  }
}
/** Gives the star a mass well and makes its reach follow it. */
export function setStarMassWell(star: Star, well: MassWell) {
  star.massWell = well;
  star.influenceRadius = massWellReach(
    well.mass,
    well.cutoff,
    well.falloff,
    well.radiusDelta,
  );
}
export const CHALLENGE_SEED = 2026;

function arrivalBearing(seed: number) {
  return ((Math.imul(seed, 2654435761) >>> 0) / 4294967296) * Math.PI * 2;
}
export function stockSettings(id: ShipProfileId = "fighter"): FlightSettings {
  return FlightSettingsSchema.parse({
    seed: CHALLENGE_SEED,
    profile: SHIP_PROFILE_BY_ID[id],
    camera: { padding: 160, smoothing: 4, zoomSteps: 5 },
  });
}
export function gameSettings(id: ShipProfileId = "fighter"): FlightSettings {
  return FlightSettingsSchema.parse({
    ...stockSettings(id),
    loadout: starterLoadout(id),
  });
}
export function labSettings(id: ShipProfileId = "fighter"): FlightSettings {
  return FlightSettingsSchema.parse({
    ...stockSettings(id),
    loadout: defaultLoadout(id),
  });
}
export class Simulation {
  /** Optional cumulative acquisition/contact measurements for this simulation. */
  targetingMetrics?: TargetingMetrics;
  solarCollectionRate = 0;
  solarDamageRate = 0;
  readonly settings: FlightSettings;
  readonly arenaRadius: number;
  readonly ship: GameObject = {
    pos: new Vec2(460, 540),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: -Math.PI / 2,
    radius: CONFIG.SHIP_RADIUS,
  };
  readonly star: Star;
  readonly planets: Planet[];
  readonly state = createInitialGameState();
  readonly plume = new EnginePlume();
  readonly gravity: GravityTuning = GRAVITY_TUNING;
  readonly salvage?: SalvageSystem;
  readonly opponents: GauntletActor[];
  get opponent(): GauntletActor | null {
    return this.opponents[0] ?? null;
  }
  opponentPlan: PiratePilotPlan | null = null;
  opponentPlans: Array<PiratePilotPlan | null> = [];
  get playerWeapons(): readonly WeaponState[] {
    return this.salvage?.weapons ?? [];
  }
  get playerWeaponEvents(): readonly WeaponEvent[] {
    return this.salvage?.events ?? [];
  }
  gauntletResult: GauntletResult | null = null;
  private opponentCommands: PilotCommand[] = [];
  private gauntletArrivalsIssued = 0;
  private nextSurvivalPirateTick = Infinity;
  private survivalPiratesIssued = 0;
  private playerWeaponsChoice: "auto" | "off" = "auto";
  readonly droneFlight: DroneFlight;
  private readonly collisionWorld = new CollisionWorld();
  private readonly carrierIds = new WeakMap<GauntletActor, number>();
  private nextCarrierId = PLAYER_BODY_ID;
  private carrierId(actor: GauntletActor) {
    let id = this.carrierIds.get(actor);
    if (id === undefined) {
      id = ++this.nextCarrierId;
      this.carrierIds.set(actor, id);
    }
    const carrierId = id;
    if (
      actor.combat.weapons.some((w) => w.kind === "drone-launcher") &&
      !actor.combat.launchDrone
    )
      actor.combat.launchDrone = (ship, weapon, target) =>
        this.droneFlight.launch(carrierId, ship, weapon.mount, target);
    return id;
  }
  private readonly playerWeaponKinds: Pick<WeaponState, "kind">[];
  private readonly playerCapacity: number;
  get weaponsChoice(): "auto" | "off" {
    return this.playerWeaponsChoice;
  }
  get weaponsEnergyEmergency(): boolean {
    return (
      this.salvage?.weaponsEnergyEmergency(this.state.resources.power) ??
      weaponsEnergyEmergency(this.state.resources.power, this.playerWeaponKinds)
    );
  }
  /** Simulation availability; the caller also respects UI pause and visibility. */
  get canToggleWeapons(): boolean {
    return this.state.status === "PLAYING" && !this.weaponsEnergyEmergency;
  }
  toggleWeapons(): boolean {
    if (!this.canToggleWeapons) return false;
    this.playerWeaponsChoice =
      this.playerWeaponsChoice === "auto" ? "off" : "auto";
    return true;
  }
  private finalDerelictsResult: Readonly<DerelictsResult> | null = null;
  get derelictsResult(): Readonly<DerelictsResult> | null {
    return this.finalDerelictsResult;
  }
  /** Gameplay seconds survived, rounded to the millisecond. */
  get elapsedSeconds(): number {
    return Math.round(this.ticks * STEP * 1000) / 1000;
  }
  /** Whole gameplay seconds survived; a partial second does not count. */
  get wholeSeconds(): number {
    return Math.floor(this.ticks * STEP + 1e-9);
  }
  private playerPirateKills = 0;
  private scoutsDestroyed = 0;
  get survivalScore(): number {
    return (
      this.wholeSeconds +
      50 * this.playerPirateKills +
      10 * (this.salvage?.playerKills ?? 0) +
      2 * (this.salvage?.playerShardKills ?? 0) +
      CELL_SCORE * (this.salvage?.cellsCollected ?? 0)
    );
  }
  gravityCollectionRate = 0;
  /** The player's contact with the densest air it touches, for drawing only. */
  airSample: AirSample | null = null;
  gravityFoldOpacity = 0;
  gravityFoldDirection = 0;
  engineOutput = {
    left: 0,
    right: 0,
    side2: [0, 0],
    aft: [] as number[],
    stabilizers: [0, 0],
  };
  readonly angularMotion = { velocity: 0 };
  /**
   * The part definitions the engines run on: the game's own. A Lab instrument
   * may stage tuned copies here before a flight; play never does.
   */
  parts: FlightParts = PARTS;
  private readonly fissionReadyAt: Record<string, number> = {};
  private readonly tickIgnitions: FissionIgnitionEvent[] = [];
  private readonly propulsionIntervals: PropulsionInterval[] = [];
  /** Completed intervals from the latest step only; consume once per simulation tick. */
  get propulsion(): readonly PropulsionInterval[] {
    return this.propulsionIntervals;
  }
  private recordPropulsion(
    start: number,
    duration: number,
    loadout: FlightLoadout,
  ) {
    const output = this.engineOutput;
    const outlets = this.engineMounts(loadout).map((mount) => {
      const part = mount.part ? this.parts[mount.part] : undefined;
      const strength = part ? (partIon(part)?.strength ?? 0) : 0;
      const load =
        mount.group === "aft"
          ? output.aft[mount.index]
          : loadout.chassis === "corvette-mk1"
            ? mount.index === 1
              ? output.side2[mount.y < 0 ? 0 : 1]
              : mount.y < 0
                ? output.left
                : output.right
            : mount.index === 0
              ? output.left
              : output.right;
      return {
        id: `engine:${mount.key}`,
        family: strength > 0 ? ("ion" as const) : ("other" as const),
        strength,
        load: load ?? 0,
      };
    });
    const stabilizers = stabilizerGroup(loadout.chassis);
    if (stabilizers.installation === "built-in" || loadout.stabilizers)
      for (const [index, load] of output.stabilizers.entries())
        outlets.push({
          id: `stabilizer:${index}`,
          family: "ion",
          strength: STABILIZER_STRENGTH,
          load: load / STABILIZER_STRENGTH,
        });
    this.propulsionIntervals.push({ start, duration, outlets });
  }
  private readonly fissionFlight: FissionFlight;
  /** Resolved exhaust hits from the most recently simulated replay tick. */
  get fissionContacts(): readonly FissionContact[] {
    return this.fissionFlight.contacts;
  }
  /** All successful nozzles from the most recently simulated replay tick. */
  get fissionIgnitions(): readonly FissionIgnitionEvent[] {
    return this.tickIgnitions;
  }
  private readonly buildEmitters;
  private readonly engineMountCache = new WeakMap<
    FlightLoadout,
    ReturnType<typeof buildMounts>
  >();
  private engineMounts(loadout: FlightLoadout) {
    let mounts = this.engineMountCache.get(loadout);
    if (!mounts) {
      mounts = buildMounts(loadout).filter(
        (mount) => mount.part && PARTS[mount.part].category === "E",
      );
      this.engineMountCache.set(loadout, mounts);
    }
    return mounts;
  }
  private readonly engineTimers: Record<string, number> = {};
  ticks = 0;
  wraps = 0;
  private thrust = { left: false, right: false };
  private readonly hostileArrivals;
  private readonly currentWorld: boolean;
  constructor(
    settings: unknown = stockSettings(),
    hostileArrivals: unknown = RANKED_HOSTILE_ARRIVALS,
  ) {
    this.hostileArrivals = HostileArrivalConfigSchema.parse(hostileArrivals);
    this.settings = FlightSettingsSchema.parse(settings);
    const seasonal = isRankedRun(
      this.settings.mode,
      this.settings.loadout,
      this.settings.experimental,
    );
    this.currentWorld = !seasonal;
    this.arenaRadius = seasonal ? ARENA_RADIUS : CURRENT_ARENA_RADIUS;
    this.droneFlight = new DroneFlight(this.arenaRadius);
    this.fissionFlight = new FissionFlight(this.arenaRadius, !seasonal);
    if (this.settings.mode === "practice") {
      this.star = createStar("G", 960, 540);
      this.planets = initializePlanets(960, 540);
    } else {
      const system = generateSolarSystem(
        {
          seed: this.settings.seed,
          centerX: 960,
          centerY: 540,
          starSelection: seasonal
            ? "yellow"
            : this.settings.mode === "gauntlet"
              ? "sirius-b"
              : "seeded",
        },
        seasonal,
      );
      this.star = system.star;
      this.planets = system.planets;
    }
    this.buildEmitters = this.settings.loadout
      ? buildPlumeEmitters(this.settings.loadout)
      : [];
    if (this.settings.loadout)
      this.ship.radius = buildCollisionRadius(this.settings.loadout);
    if (!seasonal) {
      const loadout =
        this.settings.loadout ?? defaultLoadout(this.settings.profile.id);
      this.ship.collisionShape = CONTACT_HULLS[loadout.chassis];
      this.ship.radius = this.ship.collisionShape.radius;
    }
    // Venus replaces the middle gas world only in Practice, before mass lookup.
    if (this.settings.mode === "practice") {
      const mercury = this.planets.find((planet) => planet.id === "moon");
      if (mercury) mercury.radius = MERCURIAL_ROCK_RADIUS.practice;
      const venus = this.planets.find((planet) => planet.id === "gas");
      if (venus) {
        venus.id = "venus";
        venus.radius = PRACTICE_VENUS_RADIUS;
        venus.orbitRadius = PRACTICE_VENUS_ORBIT;
        venus.orbitSpeed = PRACTICE_VENUS_TRAVEL_SPEED / PRACTICE_VENUS_ORBIT;
        venus.mass = planetMass("venus", this.gravity);
        venus.color = PRACTICE_SYSTEM.venus.color;
        venus.type = "rock";
      }
      // The Cradle replaces the outer stock rock, also before mass lookup.
      const cradle = this.planets.find((planet) => planet.id === "rock");
      if (cradle) {
        cradle.id = "cradle";
        cradle.displayName = "The Cradle";
        cradle.radius = PRACTICE_CRADLE_RADIUS;
        cradle.orbitRadius = PRACTICE_CRADLE_ORBIT;
        cradle.orbitSpeed =
          PRACTICE_CRADLE_TRAVEL_SPEED / PRACTICE_CRADLE_ORBIT;
        cradle.color = PRACTICE_CRADLE_COLOR;
        cradle.atmosphere = ATMOSPHERE_TUNING.cradle;
      }
    }
    const massTuning =
      this.settings.mode === "practice"
        ? {
            ...this.gravity,
            planetMass: {
              ...this.gravity.planetMass,
              ...this.gravity.practicePlanetMass,
            },
          }
        : this.gravity;
    if (this.settings.mode === "practice")
      applyGravityTuning(this.star, this.planets, massTuning);
    if (this.settings.mode === "practice") {
      applyYellowFamilyProfile(
        this.star,
        PRACTICE_SYSTEM.star.radius,
        this.gravity,
      );
      Object.assign(
        this.star,
        StarWorldHudIdentitySchema.parse({ name: "Sun", denomination: "G7" }),
      );
      this.star.designation = "G7 Sun";
      // The innermost stock rock is Practice's Mercury application.
      const mercury = this.planets.find((planet) => planet.id === "moon");
      if (mercury) {
        mercury.displayName = "Mercury";
        mercury.orbitRadius = PRACTICE_MERCURY_ORBIT;
        mercury.orbitSpeed =
          PRACTICE_MERCURY_TRAVEL_SPEED / PRACTICE_MERCURY_ORBIT;
      }
      const venus = this.planets.find((planet) => planet.id === "venus");
      if (venus) venus.displayName = "Venus";
    }
    assignPlanetSystemPositions(this.planets);
    // Practice remains fixed; generated flight modes receive their seed phase
    // from generateSolarSystem above.
    if (this.settings.mode === "practice") {
      const phase = ((PRACTICE_SYSTEM.phaseSeed % 360) / 180) * Math.PI;
      for (const planet of this.planets) {
        planet.orbitAngle += phase;
        planet.pos.set(
          960 + Math.cos(planet.orbitAngle) * planet.orbitRadius,
          540 + Math.sin(planet.orbitAngle) * planet.orbitRadius,
        );
      }
    }
    const hasArrival =
      this.settings.arrival && this.settings.mode !== "practice";
    if (hasArrival) {
      const angle = arrivalBearing(this.settings.seed);
      this.ship.pos.set(
        960 + (this.arenaRadius - 20) * Math.cos(angle),
        540 + (this.arenaRadius - 20) * Math.sin(angle),
      );
      this.ship.rotation = angle + Math.PI + (37 * Math.PI) / 180;
      this.ship.vel.set(
        600 * Math.cos(this.ship.rotation),
        600 * Math.sin(this.ship.rotation),
      );
    }
    this.state.sunType = this.star.type;
    this.opponents = [];
    const rankedSurvival = this.settings.encounters && seasonal;
    const playgroundSurvival =
      this.settings.mode === "survival" &&
      this.settings.encounters &&
      this.settings.experimental === "On" &&
      !!this.settings.loadout;
    if (rankedSurvival || playgroundSurvival)
      this.nextSurvivalPirateTick = Math.round(
        this.hostileArrivals.firstArrivalSeconds / STEP,
      );
    if (this.settings.mode === "gauntlet") {
      const opener = GAUNTLET_ROSTER[0];
      this.spawnHostile(
        opener.type,
        0,
        (this.settings.seed ^ 0x51ed270b) >>> 0,
        opener.id,
      );
    }
    this.gauntletArrivalsIssued = this.opponents.length;
    this.opponentPlans = this.opponents.map(() => null);
    this.opponentCommands = this.opponents.map(() => NO_PILOT_COMMAND);
    this.playerWeaponKinds = this.settings.loadout
      ? fittedWeaponKinds(this.settings.loadout).map((kind) => ({ kind }))
      : [];
    this.playerCapacity = this.settings.loadout
      ? buildStats(this.settings.loadout).capacity
      : this.state.resources.power;
    this.state.resources.power = this.playerCapacity;
    // Survival and Derelicts mode each run the encounter with their own rules.
    if (
      this.settings.loadout &&
      (this.settings.encounters || this.settings.mode === "gauntlet") &&
      this.settings.mode !== "practice"
    )
      this.salvage = new SalvageSystem(
        this.settings.loadout,
        this.settings.seed,
        this.settings.ion,
        {
          ...(this.settings.mode === "derelicts" ||
          this.settings.mode === "gauntlet"
            ? ENCOUNTER
            : rankedSurvival
              ? RANKED_SURVIVAL_ENCOUNTER
              : SURVIVAL_ENCOUNTER),
          radius: this.arenaRadius,
        },
      );
    if (this.salvage?.weapons.some((w) => w.kind === "drone-launcher"))
      this.salvage.launchDrone = (ship, weapon, target) =>
        this.droneFlight.launch(PLAYER_BODY_ID, ship, weapon.mount, target);
  }
  /** The plume emitters in mount order, with this tick's output; read-only. */
  get emitters(): readonly Readonly<PlumeEmitter>[] {
    return this.buildEmitters;
  }
  /** Seconds each main engine has been held, by mount key; read-only. */
  get engineSeconds(): Readonly<Record<string, number>> {
    return this.engineTimers;
  }
  get engineFeedback() {
    const build = this.settings.loadout;
    if (!build) return "";
    return Object.entries(this.engineTimers)
      .filter(([, time]) => time > 0)
      .map(([key, time]) => {
        const id = key.startsWith("aft-")
          ? build.aft[Number(key.slice(4))]
          : build.chassis === "corvette-mk1" && key.startsWith("side-2-")
            ? build.side2
            : build.side;
        if (!id) return "";
        const part = this.parts[id];
        if (part.response === "delayed" && time < part.chargeSeconds)
          return `${key}: charging ${Math.floor((time / part.chargeSeconds) * 100)}%`;
        if (part.response === "pulse")
          return `${key}: ${time % part.pulsePeriod < part.pulseOn ? "pulse" : "recovering"}`;
        return `${key}: firing`;
      })
      .filter(Boolean)
      .join(" · ");
  }
  private spawnHostile(
    type: HostileType,
    index: number,
    seed: number,
    id: GauntletActor["id"] = "pirate-1",
  ) {
    const angle = this.clearSpawnBearing(index, type);
    const actor =
      type === "ahk-mk1"
        ? createAhk(angle, seed, this.settings.ion, this.arenaRadius)
        : createPirate(angle, seed, this.settings.ion, id, this.arenaRadius);
    if (
      !isRankedRun(
        this.settings.mode,
        this.settings.loadout,
        this.settings.experimental,
      )
    ) {
      actor.ship.collisionShape = CONTACT_HULLS[actor.loadout.chassis];
      actor.ship.radius = actor.ship.collisionShape.radius;
    }
    this.opponents.push(actor);
    this.carrierId(actor);
  }
  private clearSpawnBearing(index: number, type: HostileType): number {
    const seedAngle = arrivalBearing(
      (this.settings.seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0,
    );
    const radius = buildCollisionRadius(
      type === "ahk-mk1" ? AHK_LOADOUT : pirateLoadout(),
    );
    let bestAngle = seedAngle;
    let bestClearance = -Infinity;
    for (let candidate = 0; candidate < 32; candidate++) {
      const angle = seedAngle + candidate * ((Math.PI * 2) / 32);
      const x = 960 + (this.arenaRadius - 20) * Math.cos(angle);
      const y = 540 + (this.arenaRadius - 20) * Math.sin(angle);
      let clearance = Infinity;
      for (const actor of this.opponents) {
        if (!isLiveGauntletActor(actor)) continue;
        clearance = Math.min(
          clearance,
          Math.hypot(x - actor.ship.pos.x, y - actor.ship.pos.y) -
            actor.ship.radius -
            radius,
        );
      }
      for (const planet of this.planets)
        clearance = Math.min(
          clearance,
          Math.hypot(x - planet.pos.x, y - planet.pos.y) -
            planet.radius -
            radius,
        );
      clearance = Math.min(
        clearance,
        Math.hypot(x - this.ship.pos.x, y - this.ship.pos.y) -
          this.ship.radius -
          radius,
      );
      clearance = Math.min(
        clearance,
        Math.hypot(x - this.star.pos.x, y - this.star.pos.y) -
          this.star.radius -
          radius,
      );
      if (clearance > bestClearance) {
        bestClearance = clearance;
        bestAngle = angle;
      }
    }
    return bestAngle;
  }
  start() {
    this.state.status = "PLAYING";
    this.state.startTime = 0;
  }
  step(input: FlightTickInput, collectPropulsion = false) {
    if (this.propulsionIntervals.length) this.propulsionIntervals.length = 0;
    if (this.state.status !== "PLAYING") return;
    this.tickIgnitions.length = 0;
    this.fissionFlight.beginTick();
    this.droneFlight.pruneEvents(this.ticks * STEP);
    const beforeX = this.ship.pos.x;
    const beforeY = this.ship.pos.y;
    let delivered = 0;
    let collected = 0;
    let solarCollected = 0;
    let playerCombatDamage = 0;
    const pirateCombatDamage = this.opponents.map(() => 0);
    const playerDamagesPirate = (index: number, amount: number) => {
      const remaining =
        this.opponents[index].resources.hull - pirateCombatDamage[index];
      pirateCombatDamage[index] += amount;
      if (
        remaining > 0 &&
        amount >= remaining &&
        isLiveGauntletActor(this.opponents[index])
      ) {
        if (this.settings.mode === "survival") this.playerPirateKills++;
        if (
          this.settings.mode === "gauntlet" &&
          this.opponents[index].kind === "scout"
        )
          this.scoutsDestroyed++;
      }
    };
    let substeps = 0;
    const currentWorld = this.currentWorld;
    const playerPose = {
      x: this.ship.pos.x,
      y: this.ship.pos.y,
      rotation: this.ship.rotation,
    };
    const starPose = { x: this.star.pos.x, y: this.star.pos.y, rotation: 0 };
    let playerStarLanding =
      currentWorld &&
      this.settings.mode !== "practice" &&
      sweepContact(
        this.ship.collisionShape ?? { radius: this.ship.radius },
        playerPose,
        playerPose,
        { radius: this.star.radius },
        starPose,
        starPose,
      ) !== undefined;
    const starLandedOpponents = new Set<number>();
    // Four substeps resolve stronger close passes without changing the replay tick rate.
    for (let substep = 0; substep < SUBSTEP_COUNT; substep++) {
      const previousPlanets = this.planets.map((planet) => ({
        x: planet.pos.x,
        y: planet.pos.y,
        rotation: 0,
      }));
      if (this.settings.mode === "gauntlet")
        for (const planet of this.planets)
          updatePlanetOrbit(planet, SUBSTEP_DT);
      const visualEnd =
        this.ticks * STEP + ((substep + 1) * STEP) / SUBSTEP_COUNT;
      if (this.salvage)
        this.salvage.presentationTimeOffset =
          visualEnd - (this.salvage.time + SUBSTEP_DT);
      for (const actor of this.opponents)
        actor.combat.presentationTimeOffset =
          visualEnd - (actor.combat.time + SUBSTEP_DT);
      const previousX = this.ship.pos.x,
        previousY = this.ship.pos.y,
        previousRotation = this.ship.rotation;
      const opponentPrevious = this.opponents.map((pirate) => ({
        x: pirate.ship.pos.x,
        y: pirate.ship.pos.y,
        rotation: pirate.ship.rotation,
      }));
      if (this.settings.mode === "practice" && !this.settings.loadout)
        this.state.resources.power = 100;
      if (
        currentWorld &&
        this.settings.mode !== "practice" &&
        (this.state.resources.hull - playerCombatDamage <= 0 ||
          playerStarLanding)
      ) {
        // Keep the world moving after a terminal contact removes the ship.
        if (this.settings.mode !== "gauntlet")
          for (const planet of this.planets)
            updatePlanetOrbit(planet, SUBSTEP_DT);
      } else if (this.settings.loadout) {
        const actorState = {
          ship: this.ship,
          loadout: this.settings.loadout,
          resources: this.state.resources,
          engineTimers: this.engineTimers,
          angularMotion: this.angularMotion,
          engineOutput: this.engineOutput,
        };
        const result = stepMountedActor(
          actorState,
          input,
          SUBSTEP_DT,
          this.star,
          this.planets,
          this.settings.ion,
          { ...this.settings.profile, hullMultiplier: 1 },
          this.settings.mode === "practice",
          this.parts,
          this.settings.mode !== "gauntlet",
          undefined,
          substep === 0
            ? {
                carrierId: PLAYER_BODY_ID,
                tick: this.ticks,
                readyAt: this.fissionReadyAt,
                events: this.tickIgnitions,
                reserveSeconds: ((SUBSTEP_COUNT - 1) * STEP) / SUBSTEP_COUNT,
              }
            : undefined,
          undefined,
          undefined,
          this.settings.experimental === "On",
          this.arenaRadius,
          currentWorld,
        );
        this.engineOutput = actorState.engineOutput;
        if (collectPropulsion)
          this.recordPropulsion(
            this.ticks * STEP + substep * SUBSTEP_DT,
            SUBSTEP_DT,
            this.settings.loadout,
          );
        solarCollected += result.solarCollected;
        collected += result.collected;
        if (result.collected > 0 && result.gravityDirection !== undefined)
          this.gravityFoldDirection = result.gravityDirection;
      } else {
        delivered += updateShip(
          this.ship,
          input,
          SUBSTEP_DT,
          1920,
          1080,
          this.star,
          this.planets,
          this.state.resources,
          undefined,
          this.settings.profile,
          { drag: 0, speedLimit: null },
          "inverse-square",
          GRAVITY_FLIGHT.engineSpeedScale,
          ENGINE_CUTOFF,
          true,
          undefined,
          this.arenaRadius,
          currentWorld,
        );
      }
      substeps++;
      const playerHullAtSubstep =
        this.state.resources.hull - playerCombatDamage;
      if (
        !currentWorld &&
        this.settings.mode === "gauntlet" &&
        Math.hypot(this.ship.pos.x - 960, this.ship.pos.y - 540) <
          this.star.radius + this.ship.radius
      )
        playerStarLanding = true;
      let playerAliveAtSubstep =
        this.settings.mode === "practice" ||
        (playerHullAtSubstep > 0 && !playerStarLanding);
      const opponentsAliveAtSubstep = this.opponents.map(
        (actor, index) =>
          isLiveGauntletActor(actor) &&
          actor.resources.hull - pirateCombatDamage[index] > 0,
      );
      for (const pirate of this.opponents) {
        if (!isLiveGauntletActor(pirate)) continue;
        const airborne =
          pirate.kind === "ahk-mk1"
            ? this.droneFlight.drones.filter(
                (drone) =>
                  drone.hull > 0 && drone.carrierId === this.carrierId(pirate),
              ).length
            : 0;
        updateEnemyObjective(pirate, airborne, this.planets);
      }
      const canPirateFire = (pirate: GauntletActor, index: number) =>
        isLiveGauntletActor(pirate) &&
        (pirate.kind === "ahk-mk1" || pirate.objective !== "recover") &&
        pirate.resources.hull - pirateCombatDamage[index] > 0;
      const piratesCanFire = this.opponents.map(canPirateFire);
      let survivalTarget: ReturnType<typeof liveShipBody> | undefined;
      let physical: SalvageBody[] = [];
      let droneBodies: SalvageBody[] = [];
      let acquisition: WeaponAcquisition | undefined;
      let preparedBodies: Set<SalvageBody> | undefined;
      if (this.opponents.length || this.droneFlight.active || currentWorld) {
        for (let index = 0; index < this.opponents.length; index++) {
          const pirate = this.opponents[index];
          if (
            !isLiveGauntletActor(pirate) ||
            (currentWorld &&
              (pirate.resources.hull - pirateCombatDamage[index] <= 0 ||
                starLandedOpponents.has(this.carrierId(pirate))))
          )
            continue;
          const centreDistance = Math.hypot(
            pirate.ship.pos.x - 960,
            pirate.ship.pos.y - 540,
          );
          if (
            pirate.lifecycle === "arriving" &&
            centreDistance < this.arenaRadius - 50
          )
            pirate.lifecycle = "active";
          if (
            pirate.lifecycle === "active" &&
            substep === 1 &&
            (this.ticks + index) % 8 === 0
          ) {
            this.opponentPlans[index] =
              pirate.kind === "ahk-mk1"
                ? planAhk(
                    pirate,
                    this.ship,
                    this.star,
                    this.planets,
                    this.settings.ion,
                    this.arenaRadius,
                  )
                : planPirate(
                    pirate,
                    this.ship,
                    this.star,
                    this.planets,
                    this.settings.ion,
                    this.arenaRadius,
                  );
            if (index === 0) this.opponentPlan = this.opponentPlans[index];
            this.opponentCommands[index] =
              this.opponentPlans[index]?.command ?? NO_PILOT_COMMAND;
          }
          stepGauntletActor(
            pirate,
            this.opponentCommands[index],
            SUBSTEP_DT,
            this.star,
            this.planets,
            this.settings.ion,
            substep === 0
              ? {
                  carrierId: this.carrierId(pirate),
                  tick: this.ticks,
                  events: this.tickIgnitions,
                  reserveSeconds: ((SUBSTEP_COUNT - 1) * STEP) / SUBSTEP_COUNT,
                }
              : undefined,
            this.arenaRadius,
            currentWorld,
          );
          if (pirate.lifecycle === "departed")
            this.droneFlight.removeCarrierDrones(this.carrierId(pirate));
          piratesCanFire[index] = canPirateFire(pirate, index);
        }
        if (this.settings.loadout || currentWorld) {
          if (!currentWorld && this.settings.loadout)
            for (let index = 0; index < this.opponents.length; index++) {
              const pirate = this.opponents[index];
              if (
                !playerAliveAtSubstep ||
                !opponentsAliveAtSubstep[index] ||
                !isLiveGauntletActor(pirate)
              )
                continue;
              const prior = opponentPrevious[index];
              if (
                (this.settings.mode === "gauntlet" ||
                  (this.settings.mode === "survival" &&
                    this.settings.experimental === "On")) &&
                (Math.hypot(
                  this.ship.pos.x - previousX,
                  this.ship.pos.y - previousY,
                ) > this.arenaRadius ||
                  Math.hypot(
                    pirate.ship.pos.x - prior.x,
                    pirate.ship.pos.y - prior.y,
                  ) > this.arenaRadius)
              )
                continue;
              const relX = previousX - prior.x,
                relY = previousY - prior.y;
              const relMoveX =
                this.ship.pos.x - previousX - (pirate.ship.pos.x - prior.x);
              const relMoveY =
                this.ship.pos.y - previousY - (pirate.ship.pos.y - prior.y);
              const contact = contactTime(
                relX,
                relY,
                relMoveX,
                relMoveY,
                this.ship.radius + pirate.ship.radius,
                1,
              );
              if (!Number.isFinite(contact)) continue;
              const t = Math.max(0, Math.min(1, contact));
              const px = previousX + (this.ship.pos.x - previousX) * t;
              const py = previousY + (this.ship.pos.y - previousY) * t;
              const ox = prior.x + (pirate.ship.pos.x - prior.x) * t;
              const oy = prior.y + (pirate.ship.pos.y - prior.y) * t;
              const distance = Math.hypot(px - ox, py - oy) || 1;
              const nx = (px - ox) / distance,
                ny = (py - oy) / distance;
              const closing =
                (this.ship.vel.x - pirate.ship.vel.x) * nx +
                (this.ship.vel.y - pirate.ship.vel.y) * ny;
              if (closing < 0) {
                const pm = buildStats(this.settings.loadout).mass,
                  om = pirate.stats.mass;
                const impulse =
                  -((1 + GAUNTLET_SHIP_CONTACT.restitution) * closing) /
                  (1 / pm + 1 / om);
                this.ship.vel.x += (impulse * nx) / pm;
                this.ship.vel.y += (impulse * ny) / pm;
                pirate.ship.vel.x -= (impulse * nx) / om;
                pirate.ship.vel.y -= (impulse * ny) / om;
              }
              const half = (this.ship.radius + pirate.ship.radius) / 2;
              const mx = (px + ox) / 2,
                my = (py + oy) / 2,
                remaining = ((1 - t) * STEP) / SUBSTEP_COUNT;
              this.ship.pos.set(
                mx + nx * half + this.ship.vel.x * remaining,
                my + ny * half + this.ship.vel.y * remaining,
              );
              pirate.ship.pos.set(
                mx - nx * half + pirate.ship.vel.x * remaining,
                my - ny * half + pirate.ship.vel.y * remaining,
              );
              playerCombatDamage += GAUNTLET_SHIP_CONTACT.damage;
              playerDamagesPirate(index, GAUNTLET_SHIP_CONTACT.damage);
            }
          if (!currentWorld)
            for (let first = 0; first < this.opponents.length; first++) {
              const a = this.opponents[first];
              if (!isLiveGauntletActor(a) || !opponentsAliveAtSubstep[first])
                continue;
              for (
                let second = first + 1;
                second < this.opponents.length;
                second++
              ) {
                const b = this.opponents[second];
                if (!isLiveGauntletActor(b) || !opponentsAliveAtSubstep[second])
                  continue;
                const pa = opponentPrevious[first],
                  pb = opponentPrevious[second];
                if (
                  (this.settings.mode === "gauntlet" ||
                    (this.settings.mode === "survival" &&
                      this.settings.experimental === "On")) &&
                  (Math.hypot(a.ship.pos.x - pa.x, a.ship.pos.y - pa.y) >
                    this.arenaRadius ||
                    Math.hypot(b.ship.pos.x - pb.x, b.ship.pos.y - pb.y) >
                      this.arenaRadius)
                )
                  continue;
                const contact = contactTime(
                  pa.x - pb.x,
                  pa.y - pb.y,
                  a.ship.pos.x - pa.x - (b.ship.pos.x - pb.x),
                  a.ship.pos.y - pa.y - (b.ship.pos.y - pb.y),
                  a.ship.radius + b.ship.radius,
                  1,
                );
                if (!Number.isFinite(contact)) continue;
                const t = Math.max(0, Math.min(1, contact));
                const ax = pa.x + (a.ship.pos.x - pa.x) * t,
                  ay = pa.y + (a.ship.pos.y - pa.y) * t;
                const bx = pb.x + (b.ship.pos.x - pb.x) * t,
                  by = pb.y + (b.ship.pos.y - pb.y) * t;
                const length = Math.hypot(ax - bx, ay - by) || 1,
                  nx = (ax - bx) / length,
                  ny = (ay - by) / length;
                const closing =
                  (a.ship.vel.x - b.ship.vel.x) * nx +
                  (a.ship.vel.y - b.ship.vel.y) * ny;
                const am = a.stats.mass,
                  bm = b.stats.mass;
                if (closing < 0) {
                  const impulse =
                    -((1 + GAUNTLET_SHIP_CONTACT.restitution) * closing) /
                    (1 / am + 1 / bm);
                  a.ship.vel.x += (impulse * nx) / am;
                  a.ship.vel.y += (impulse * ny) / am;
                  b.ship.vel.x -= (impulse * nx) / bm;
                  b.ship.vel.y -= (impulse * ny) / bm;
                }
                const half = (a.ship.radius + b.ship.radius) / 2,
                  mx = (ax + bx) / 2,
                  my = (ay + by) / 2,
                  remaining = ((1 - t) * STEP) / SUBSTEP_COUNT;
                a.ship.pos.set(
                  mx + nx * half + a.ship.vel.x * remaining,
                  my + ny * half + a.ship.vel.y * remaining,
                );
                b.ship.pos.set(
                  mx - nx * half + b.ship.vel.x * remaining,
                  my - ny * half + b.ship.vel.y * remaining,
                );
                pirateCombatDamage[first] += GAUNTLET_SHIP_CONTACT.damage;
                pirateCombatDamage[second] += GAUNTLET_SHIP_CONTACT.damage;
              }
            }
          const fleetPlayer = this.settings.mode === "gauntlet";
          const needsRoster =
            this.droneFlight.active ||
            !!this.salvage?.hasActivePlasma ||
            this.opponents.some((actor) => actor.combat.hasActivePlasma) ||
            ((playerAliveAtSubstep || !fleetPlayer) &&
              !!this.salvage?.needsWeaponRoster(SUBSTEP_DT)) ||
            this.opponents.some(
              (actor, index) =>
                piratesCanFire[index] &&
                actor.combat.needsWeaponRoster(SUBSTEP_DT),
            );
          // One set of physical adapters is shared for this combat substep.
          if (this.droneFlight.drones.length)
            droneBodies = this.droneFlight.bodies();
          const roster = needsRoster
            ? [
                liveShipBody(
                  PLAYER_BODY_ID,
                  this.ship,
                  this.state.resources.hull - playerCombatDamage,
                  (amount) => {
                    playerCombatDamage += amount;
                  },
                  currentWorld
                    ? {
                        x: previousX,
                        y: previousY,
                        rotation: previousRotation,
                      }
                    : { x: previousX, y: previousY },
                ),
                ...this.opponents.flatMap((target, targetIndex) =>
                  !isLiveGauntletActor(target) ||
                  target.resources.hull - pirateCombatDamage[targetIndex] <= 0
                    ? []
                    : [
                        liveShipBody(
                          this.carrierId(target),
                          target.ship,
                          target.resources.hull -
                            pirateCombatDamage[targetIndex],
                          (amount) => {
                            pirateCombatDamage[targetIndex] += amount;
                          },
                          opponentPrevious[targetIndex],
                        ),
                      ],
                ),
                ...droneBodies,
              ]
            : [];
          physical = roster;
          if (!fleetPlayer && this.opponent)
            survivalTarget = roster.find(
              (body) => body.id === this.carrierId(this.opponents[0]),
            );
          if (currentWorld) {
            if (!fleetPlayer && this.salvage)
              preparedBodies = this.salvage.prepareEncounter(
                SUBSTEP_DT,
                this.star,
                this.planets,
                true,
              );
            if (droneBodies.length)
              this.droneFlight.move(
                SUBSTEP_DT,
                roster,
                this.star,
                this.planets,
              );
            const ships: ContactShip[] = [];
            const makeShip = (
              id: number,
              ship: GameObject,
              previous: { x: number; y: number; rotation: number },
              resources: typeof this.state.resources,
              capacity: number,
              mass: number,
              spin: { velocity: number },
              maxTurn: number,
              damage: (amount: number) => void,
            ) => {
              const warped =
                Math.hypot(ship.pos.x - previous.x, ship.pos.y - previous.y) >
                this.arenaRadius;
              const body = {
                id: `ship:${id}`,
                kind: "dynamic" as const,
                shape: ship.collisionShape ?? { radius: ship.radius },
                start: warped
                  ? { x: ship.pos.x, y: ship.pos.y, rotation: ship.rotation }
                  : previous,
                end: { x: ship.pos.x, y: ship.pos.y, rotation: ship.rotation },
                vx: ship.vel.x,
                vy: ship.vel.y,
                spin: spin.velocity,
                mass,
                inertia:
                  mass *
                  stabilizerGroup(
                    (id === PLAYER_BODY_ID
                      ? (this.settings.loadout ??
                        defaultLoadout(this.settings.profile.id))
                      : this.opponents.find((a) => this.carrierId(a) === id)
                          ?.loadout
                    )?.chassis ?? "fighter",
                  ).inertiaPerMass,
                maxSpin: (maxTurn * Math.PI) / 180,
              };
              const entry: ContactShip = {
                body,
                ship,
                id,
                resources: { ...resources },
                capacity,
                damage: (amount) => {
                  damage(amount);
                  entry.resources.hull -= amount;
                },
              };
              ships.push(entry);
            };
            const playerStats = buildStats(
              this.settings.loadout ?? defaultLoadout(this.settings.profile.id),
            );
            if (playerAliveAtSubstep)
              makeShip(
                PLAYER_BODY_ID,
                this.ship,
                { x: previousX, y: previousY, rotation: previousRotation },
                {
                  ...this.state.resources,
                  hull:
                    this.settings.mode === "practice"
                      ? 100
                      : this.state.resources.hull - playerCombatDamage,
                },
                this.playerCapacity,
                playerStats.mass,
                this.angularMotion,
                playerStats.maxTurn ?? this.settings.ion.maxTurn,
                (amount) => {
                  playerCombatDamage += amount;
                },
              );
            this.opponents.forEach((actor, index) => {
              if (
                isLiveGauntletActor(actor) &&
                !starLandedOpponents.has(this.carrierId(actor)) &&
                actor.resources.hull - pirateCombatDamage[index] > 0
              )
                makeShip(
                  this.carrierId(actor),
                  actor.ship,
                  opponentPrevious[index],
                  {
                    ...actor.resources,
                    hull: actor.resources.hull - pirateCombatDamage[index],
                  },
                  actor.stats.capacity,
                  actor.stats.mass,
                  actor.angularMotion,
                  actor.stats.maxTurn ?? this.settings.ion.maxTurn,
                  (amount) => {
                    pirateCombatDamage[index] += amount;
                  },
                );
            });
            const bodies = ships.map((s) => s.body);
            const stationary = (
              id: string,
              x: number,
              y: number,
              radius: number,
              start: { x: number; y: number; rotation: number },
            ) => ({
              id,
              kind: "kinematic" as const,
              shape: { radius },
              start,
              end: { x, y, rotation: 0 },
              vx: (x - start.x) / SUBSTEP_DT,
              vy: (y - start.y) / SUBSTEP_DT,
              spin: 0,
              mass: Infinity,
              inertia: Infinity,
            });
            bodies.push(
              stationary(
                "world:star",
                this.star.pos.x,
                this.star.pos.y,
                this.star.radius,
                { x: this.star.pos.x, y: this.star.pos.y, rotation: 0 },
              ),
            );
            this.planets.forEach((planet, index) => {
              bodies.push(
                stationary(
                  `world:planet:${planet.id ?? index}`,
                  planet.pos.x,
                  planet.pos.y,
                  planet.radius,
                  previousPlanets[index],
                ),
              );
            });
            const salvage =
              this.salvage && preparedBodies
                ? salvageContacts(
                    this.salvage,
                    preparedBodies,
                    SUBSTEP_DT,
                    this.star,
                    this.planets,
                    ships,
                    bodies,
                  )
                : undefined;
            const drones = droneContacts(
              this.droneFlight,
              SUBSTEP_DT,
              ships,
              bodies,
            );
            this.collisionWorld.resolve(
              bodies,
              SUBSTEP_DT,
              (a, b, time, point, damageAllowed) => {
                shipContactImpact(
                  ships,
                  a,
                  b,
                  this.settings.mode === "practice"
                    ? PLAYER_BODY_ID
                    : undefined,
                  (ship) => {
                    if (ship.id === PLAYER_BODY_ID) {
                      if (this.settings.mode !== "practice") {
                        playerStarLanding = true;
                        ship.body.removed = true;
                      }
                    } else {
                      starLandedOpponents.add(ship.id);
                      ship.body.removed = true;
                    }
                  },
                  (victim, other, amount) => {
                    const index = this.opponents.findIndex(
                      (actor) => this.carrierId(actor) === victim.id,
                    );
                    if (index >= 0 && other.id === PLAYER_BODY_ID) {
                      playerDamagesPirate(index, amount);
                      victim.resources.hull -= amount;
                    } else victim.damage(amount);
                  },
                  damageAllowed,
                );
                salvage?.impact(a, b, time, point, damageAllowed);
                drones.impact(a, b, time, point);
              },
            );
            for (const entry of ships) {
              entry.ship.pos.set(entry.body.end.x, entry.body.end.y);
              if (entry.id === PLAYER_BODY_ID)
                this.state.resources.power = entry.resources.power;
              else {
                const actor = this.opponents.find(
                  (a) => this.carrierId(a) === entry.id,
                );
                if (actor) actor.resources.power = entry.resources.power;
              }
              entry.ship.rotation = entry.body.end.rotation;
              entry.ship.vel.set(entry.body.vx, entry.body.vy);
              const motion =
                entry.id === PLAYER_BODY_ID
                  ? this.angularMotion
                  : this.opponents.find((a) => this.carrierId(a) === entry.id)
                      ?.angularMotion;
              if (motion) motion.velocity = entry.body.spin;
            }
            salvage?.finish();
            drones.finish();
            for (const entry of ships) {
              const adapter = roster.find((body) => body.id === entry.id);
              if (adapter) {
                adapter.x = entry.ship.pos.x;
                adapter.y = entry.ship.pos.y;
                adapter.sweepEndX = entry.ship.pos.x;
                adapter.sweepEndY = entry.ship.pos.y;
                adapter.rotation = entry.ship.rotation;
                adapter.vx = entry.ship.vel.x;
                adapter.vy = entry.ship.vel.y;
                adapter.hull = entry.resources.hull;
              }
            }
            playerAliveAtSubstep =
              this.settings.mode === "practice" ||
              (this.state.resources.hull - playerCombatDamage > 0 &&
                !playerStarLanding);
            for (let index = 0; index < this.opponents.length; index++)
              piratesCanFire[index] =
                canPirateFire(this.opponents[index], index) &&
                !starLandedOpponents.has(this.carrierId(this.opponents[index]));
            for (let index = roster.length - 1; index >= 0; index--) {
              const body = roster[index];
              if (
                (body.id === PLAYER_BODY_ID && !playerAliveAtSubstep) ||
                ships.some(
                  (entry) =>
                    entry.id === body.id &&
                    (entry.body.removed || entry.resources.hull <= 0),
                )
              )
                roster.splice(index, 1);
            }
            if (survivalTarget && !roster.includes(survivalTarget))
              survivalTarget = undefined;
          }
          const requests = [];
          if (
            this.salvage &&
            (playerAliveAtSubstep || (!currentWorld && !fleetPlayer))
          )
            requests.push({
              system: this.salvage,
              ship: this.ship,
              shooterId: PLAYER_BODY_ID,
            });
          for (let index = 0; index < this.opponents.length; index++) {
            const actor = this.opponents[index];
            if (
              piratesCanFire[index] &&
              isLiveGauntletActor(actor) &&
              actor.resources.hull - pirateCombatDamage[index] > 0
            )
              requests.push({
                system: actor.combat,
                ship: actor.ship,
                shooterId: this.carrierId(actor),
                ...(actor.kind === "scout"
                  ? { aimId: PLAYER_BODY_ID }
                  : {
                      launcherTargetId: PLAYER_BODY_ID,
                      pointDefenceEnemyHullsOnly: true,
                    }),
              });
          }
          if (this.salvage) {
            this.salvage.plasmaContactEvents.length = 0;
            this.salvage.plasmaBurstEvents.length = 0;
            this.salvage.targetingMetrics = this.targetingMetrics;
          }
          for (const actor of this.opponents) {
            actor.combat.plasmaContactEvents.length = 0;
            actor.combat.plasmaBurstEvents.length = 0;
            actor.combat.targetingMetrics = this.targetingMetrics;
          }
          if (!currentWorld && !fleetPlayer && this.salvage)
            preparedBodies = this.salvage.prepareEncounter(
              SUBSTEP_DT,
              this.star,
              this.planets,
            );
          const acquisitions = acquireFleetTargets(
            needsRoster && !fleetPlayer && this.salvage
              ? [...roster, ...this.salvage.bodies]
              : roster,
            requests,
            this.star,
            this.planets,
            SUBSTEP_DT,
            this.targetingMetrics,
            this.droneFlight.drones,
          );
          acquisition = this.salvage
            ? acquisitions.get(this.salvage)
            : undefined;
          if (!currentWorld && droneBodies.length)
            this.droneFlight.move(SUBSTEP_DT, roster, this.star, this.planets);
          if (fleetPlayer && this.salvage) {
            const playerTargets = this.opponents.flatMap((actor, index) => {
              const body = roster.find(
                (item) => item.id === this.carrierId(actor),
              );
              if (!body) return [];
              const onDamage = body.onDamage;
              body.onDamage = (amount) => playerDamagesPirate(index, amount);
              return [{ body, onDamage }];
            });
            if (playerAliveAtSubstep)
              this.salvage.stepWeapons(
                SUBSTEP_DT,
                this.ship,
                this.star,
                this.state.resources,
                this.playerCapacity,
                this.planets,
                roster,
                undefined,
                { shooterId: PLAYER_BODY_ID },
                acquisitions.get(this.salvage),
                { x: previousX, y: previousY, rotation: previousRotation },
                this.weaponsChoice === "auto",
              );
            else
              this.salvage.stepPlasmaStreams(
                SUBSTEP_DT,
                this.star,
                this.planets,
                roster,
                PLAYER_BODY_ID,
              );
            for (const { body, onDamage } of playerTargets)
              body.onDamage = onDamage;
          }
          const mk1Roster =
            !fleetPlayer &&
            this.salvage &&
            this.opponents.some((actor) => actor.kind === "ahk-mk1")
              ? [
                  ...roster,
                  ...this.salvage.bodies.map((body) => {
                    const adapter = { ...body };
                    adapter.onDamage = (amount) => {
                      this.salvage?.applyDamage(body, amount, false);
                      adapter.hull = body.hull;
                    };
                    return adapter;
                  }),
                ]
              : roster;
          for (let index = 0; index < this.opponents.length; index++) {
            const pirate = this.opponents[index];
            if (
              !piratesCanFire[index] ||
              !isLiveGauntletActor(pirate) ||
              !acquisitions.has(pirate.combat)
            ) {
              pirate.combat.stepPlasmaStreams(
                SUBSTEP_DT,
                this.star,
                this.planets,
                pirate.kind === "ahk-mk1" ? mk1Roster : roster,
                this.carrierId(pirate),
              );
              continue;
            }
            pirate.combat.stepWeapons(
              SUBSTEP_DT,
              pirate.ship,
              this.star,
              pirate.resources,
              pirate.stats.capacity,
              this.planets,
              pirate.kind === "ahk-mk1" ? mk1Roster : roster,
              undefined,
              pirate.kind === "scout"
                ? { shooterId: this.carrierId(pirate), aimId: PLAYER_BODY_ID }
                : {
                    shooterId: this.carrierId(pirate),
                    launcherTargetId: PLAYER_BODY_ID,
                    allowLaunch: () =>
                      ahkAllowsLaunch(
                        pirate.objective,
                        pirate.resources.power,
                        this.droneFlight.drones.filter(
                          (drone) =>
                            drone.carrierId === this.carrierId(pirate) &&
                            drone.hull > 0,
                        ).length,
                      ),
                  },
              acquisitions.get(pirate.combat),
              opponentPrevious[index],
            );
            pirate.weaponEvents = pirate.combat.events;
            pirate.weapons = pirate.combat.weapons;
          }
        }
      }
      if (
        this.salvage &&
        this.settings.loadout &&
        this.settings.mode !== "gauntlet"
      ) {
        this.salvage.targetingMetrics = this.targetingMetrics;
        if (survivalTarget)
          survivalTarget.onDamage = (amount) => playerDamagesPirate(0, amount);
        this.salvage.step(
          SUBSTEP_DT,
          this.ship,
          this.star,
          this.state.resources,
          this.playerCapacity,
          previousX,
          previousY,
          Math.hypot(this.ship.pos.x - previousX, this.ship.pos.y - previousY) >
            this.arenaRadius,
          this.planets,
          previousRotation,
          survivalTarget,
          this.weaponsChoice === "auto" &&
            (!currentWorld || playerAliveAtSubstep),
          {
            extraBodies: droneBodies,
            shooterId: PLAYER_BODY_ID,
            acquisition,
            preparedBodies,
            sharedContacts: currentWorld,
          },
        );
      }
      if (this.droneFlight.active) {
        const removeFatalMk1Drones = (index: number) => {
          const actor = this.opponents[index];
          if (
            actor.kind !== "ahk-mk1" ||
            actor.resources.hull - pirateCombatDamage[index] > 0
          )
            return;
          const id = this.carrierId(actor);
          this.droneFlight.removeCarrierDrones(id);
          for (const body of droneBodies)
            if (body.carrierId === id) body.hull = 0;
        };
        for (let index = 0; index < this.opponents.length; index++)
          removeFatalMk1Drones(index);
        const bodies =
          this.salvage && this.settings.mode !== "gauntlet"
            ? [...physical, ...this.salvage.bodies]
            : physical;
        this.droneFlight.resolve(
          SUBSTEP_DT,
          visualEnd - SUBSTEP_DT,
          bodies,
          this.star,
          this.planets,
          (body, amount, carrierId) => {
            if (body.kind === "ship") {
              const opponent = this.opponents.findIndex(
                (actor) => this.carrierId(actor) === body.id,
              );
              if (opponent < 0) body.onDamage?.(amount);
              else if (carrierId === PLAYER_BODY_ID)
                playerDamagesPirate(opponent, amount);
              else pirateCombatDamage[opponent] += amount;
              if (opponent >= 0) removeFatalMk1Drones(opponent);
              body.hull = Math.max(0, body.hull - amount);
            } else
              this.salvage?.applyDamage(
                body,
                amount,
                carrierId === PLAYER_BODY_ID,
              );
          },
          (id) => {
            if (id === PLAYER_BODY_ID)
              this.state.resources.power = Math.min(
                this.playerCapacity,
                this.state.resources.power + DRONE_LAUNCHER.energy,
              );
            else {
              const carrier = this.opponents.find(
                (actor) => this.carrierId(actor) === id,
              );
              if (carrier)
                carrier.resources.power = Math.min(
                  carrier.stats.capacity,
                  carrier.resources.power + DRONE_LAUNCHER.energy,
                );
            }
          },
        );
      }
      if (substep === 0)
        for (const ignition of this.tickIgnitions)
          this.fissionFlight.launch(ignition, STEP);
      if (this.fissionFlight.active) {
        // Use completed movement and current hull, independent of the weapons
        // roster (which need not exist at all while Weapons is Off).
        const targets = this.opponents.flatMap((actor, index) =>
          !isLiveGauntletActor(actor) ||
          actor.resources.hull - pirateCombatDamage[index] <= 0
            ? []
            : [
                liveShipBody(
                  this.carrierId(actor),
                  actor.ship,
                  actor.resources.hull - pirateCombatDamage[index],
                  (amount) => playerDamagesPirate(index, amount),
                  opponentPrevious[index],
                ),
              ],
        );
        if (this.opponents.length)
          targets.push(
            liveShipBody(
              PLAYER_BODY_ID,
              this.ship,
              this.state.resources.hull - playerCombatDamage,
              (amount) => {
                playerCombatDamage += amount;
              },
              { x: previousX, y: previousY },
            ),
          );
        if (this.salvage && this.settings.mode !== "gauntlet")
          targets.push(...this.salvage.bodies);
        this.fissionFlight.resolve(
          visualEnd - SUBSTEP_DT,
          visualEnd,
          targets,
          (body, { ignition, damage }) => {
            if (body.kind === "ship") {
              body.onDamage?.(damage);
              body.hull = Math.max(0, body.hull - damage);
            } else
              this.salvage?.applyDamage(
                body,
                damage,
                ignition.carrierId === PLAYER_BODY_ID,
              );
          },
        );
      }
      if (
        !currentWorld &&
        this.settings.mode !== "practice" &&
        this.settings.mode !== "gauntlet" &&
        Math.hypot(this.ship.pos.x - 960, this.ship.pos.y - 540) <
          this.star.radius + this.ship.radius
      )
        break;
    }
    // An exact-balance purchase can leave a rounding residue after the separate
    // substep debits. Preserve normal empty-battery handling for that tick.
    if (
      substeps === SUBSTEP_COUNT &&
      this.state.resources.power <= Number.EPSILON &&
      this.tickIgnitions.some((event) => event.carrierId === PLAYER_BODY_ID)
    )
      this.state.resources.power = 0;
    for (const pirate of this.opponents) {
      if (!isLiveGauntletActor(pirate)) {
        pirate.plume.clear();
        for (const emitter of pirate.emitters) emitter.output = 0;
        continue;
      }
      const outputs = [
        ...this.engineMounts(pirate.loadout).map((mount) =>
          mount.group === "aft"
            ? pirate.engineOutput.aft[mount.index]
            : mount.index === 0
              ? pirate.engineOutput.left
              : pirate.engineOutput.right,
        ),
        ...pirate.engineOutput.stabilizers,
      ];
      for (const [index, emitter] of pirate.emitters.entries())
        emitter.output = outputs[index] ?? 0;
      pirate.plume.stepMounted(STEP, pirate.ship, pirate.emitters);
    }
    if (!this.settings.loadout) {
      this.engineOutput.left = input.leftThruster ? delivered / substeps : 0;
      this.engineOutput.right = input.rightThruster ? delivered / substeps : 0;
    }
    if (
      Math.hypot(this.ship.pos.x - beforeX, this.ship.pos.y - beforeY) >
      this.arenaRadius
    ) {
      this.wraps++;
      this.plume.clear();
    }
    if (this.settings.loadout) {
      const engines = this.engineMounts(this.settings.loadout);
      const outputs = [
        ...engines.map((mount) =>
          mount.group === "aft"
            ? this.engineOutput.aft[mount.index]
            : this.settings.loadout?.chassis === "corvette-mk1"
              ? mount.index === 1
                ? this.engineOutput.side2[mount.y < 0 ? 0 : 1]
                : mount.y < 0
                  ? this.engineOutput.left
                  : this.engineOutput.right
              : mount.index === 0
                ? this.engineOutput.left
                : this.engineOutput.right,
        ),
        ...this.engineOutput.stabilizers,
      ];
      for (const [index, emitter] of this.buildEmitters.entries()) {
        emitter.output = outputs[index];
        const engine = engines[index];
        const part = engine?.part && this.parts[engine.part];
        const held = engine ? (this.engineTimers[engine.key] ?? 0) : 0;
        const delayed = part?.response === "delayed" && part.chargeSeconds > 0;
        emitter.charge =
          delayed &&
          held > 0 &&
          (emitter.output > 0 || held <= part.chargeSeconds + 1e-9)
            ? Math.min(1, held / part.chargeSeconds)
            : undefined;
        emitter.thrustSeconds =
          engine && held > 0
            ? delayed
              ? held <= part.chargeSeconds + 1e-9
                ? 0
                : held - part.chargeSeconds
              : held
            : 0;
      }
      this.plume.stepMounted(STEP, this.ship, this.buildEmitters);
    } else
      this.plume.step(
        STEP,
        this.ship,
        this.engineOutput.left,
        this.engineOutput.right,
      );
    const distance = Math.hypot(this.ship.pos.x - 960, this.ship.pos.y - 540);
    this.thrust.left = input.leftThruster;
    this.thrust.right = input.rightThruster;
    if (!this.settings.loadout)
      updatePower(
        this.state.resources,
        distance,
        this.star,
        STEP,
        this.thrust,
        this.settings.profile.powerDrainMultiplier,
      );
    this.state.resources.hull = Math.max(
      0,
      this.state.resources.hull - playerCombatDamage,
    );
    for (const [index, pirate] of this.opponents.entries())
      pirate.resources.hull = Math.max(
        0,
        pirate.resources.hull - pirateCombatDamage[index],
      );
    const hullBeforeSun = this.state.resources.hull;
    updateHull(this.state.resources, distance, this.star, STEP);
    if (this.opponents.length && this.settings.loadout) {
      const pirateDeaths = this.opponents.map((pirate) => {
        if (pirate.lifecycle === "destroyed")
          return { dead: true, environment: false };
        if (pirate.lifecycle === "departed")
          return { dead: false, environment: false };
        const pirateDistance = Math.hypot(
          pirate.ship.pos.x - this.star.pos.x,
          pirate.ship.pos.y - this.star.pos.y,
        );
        const hullBeforeWorld = pirate.resources.hull;
        updateHull(pirate.resources, pirateDistance, this.star, STEP);
        const environment =
          (currentWorld
            ? starLandedOpponents.has(this.carrierId(pirate))
            : pirateDistance < this.star.radius + pirate.ship.radius) ||
          (hullBeforeWorld > 0 && pirate.resources.hull <= 0) ||
          (pirate.kind === "scout" && pirate.resources.power <= 0);
        const dead = environment || pirate.resources.hull <= 0;
        if (dead) {
          pirate.lifecycle = "destroyed";
          if (pirate.kind === "ahk-mk1")
            this.droneFlight.removeCarrierDrones(this.carrierId(pirate));
          pirate.plume.clear();
        }
        return { dead, environment };
      });
      const playerEnvironmentDeath =
        playerStarLanding ||
        (!currentWorld && distance < this.star.radius + this.ship.radius) ||
        (hullBeforeSun > 0 && this.state.resources.hull <= 0) ||
        this.state.resources.power <= 0;
      const playerDead =
        playerEnvironmentDeath || this.state.resources.hull <= 0;
      const piratesDead =
        this.gauntletArrivalsIssued === GAUNTLET_ROSTER.length &&
        this.opponents.filter((actor) => actor.kind === "scout").length === 7 &&
        this.opponents.every(
          (actor, index) => actor.kind !== "scout" || pirateDeaths[index].dead,
        );
      const pirateEnvironmentDeath = pirateDeaths.some(
        (death, index) =>
          this.opponents[index].kind === "scout" && death.environment,
      );
      if (this.settings.mode === "gauntlet" && (playerDead || piratesDead)) {
        this.gauntletResult = GauntletResultSchema.parse({
          winner: playerDead ? (piratesDead ? "mutual" : "pirate") : "player",
          scoutsDestroyed: this.scoutsDestroyed,
          cause:
            (playerDead && playerEnvironmentDeath) ||
            (piratesDead && pirateEnvironmentDeath)
              ? "environment"
              : "combat",
        });
        this.state.status = "GAME_OVER";
        if (playerDead)
          this.state.deathCause = playerEnvironmentDeath
            ? playerStarLanding ||
              (!currentWorld && distance < this.star.radius + this.ship.radius)
              ? "STAR"
              : this.state.resources.power <= 0
                ? "POWER"
                : "HULL"
            : "HULL";
      }
    }
    this.airSample = playerAirSample(this.ship, this.planets);
    this.solarCollectionRate = this.settings.loadout
      ? solarCollected / STEP
      : solarCharge(distance, this.star, 1);
    this.solarDamageRate =
      this.settings.mode === "practice"
        ? 0
        : (hullBeforeSun - this.state.resources.hull) / STEP;
    if (this.settings.mode === "practice") {
      this.state.resources.power = this.settings.loadout
        ? buildStats(this.settings.loadout).capacity
        : 100;
      this.state.resources.hull = 100;
    }
    this.gravityCollectionRate = collected / STEP;
    const target = collected > 0 ? 1 : 0;
    const fade = STEP / GRAVITY_COLLECTION.fadeSeconds;
    this.gravityFoldOpacity += Math.max(
      -fade,
      Math.min(fade, target - this.gravityFoldOpacity),
    );
    this.ticks++;
    if (this.state.status === "PLAYING") {
      if (
        this.settings.mode === "gauntlet" &&
        this.gauntletArrivalsIssued < GAUNTLET_ROSTER.length &&
        this.ticks >=
          Math.round(
            GAUNTLET_ROSTER[this.gauntletArrivalsIssued].arrivalSeconds / STEP,
          )
      ) {
        const index = this.gauntletArrivalsIssued;
        const entry = GAUNTLET_ROSTER[index];
        this.spawnHostile(
          entry.type,
          index,
          (this.settings.seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0,
          entry.id,
        );
        this.opponentPlans.push(null);
        this.opponentCommands.push(NO_PILOT_COMMAND);
        this.gauntletArrivalsIssued++;
      }
    }
    this.state.elapsedTime = this.ticks * STEP;
    const cause = (
      currentWorld
        ? playerStarLanding
        : distance < this.star.radius + this.ship.radius
    )
      ? "STAR"
      : this.state.resources.hull <= 0
        ? "HULL"
        : this.state.resources.power <= 0
          ? "POWER"
          : null;
    if (
      cause &&
      this.settings.mode !== "practice" &&
      this.settings.mode !== "gauntlet"
    ) {
      this.state.status = "GAME_OVER";
      this.state.deathCause = cause;
      if (this.settings.mode === "derelicts") {
        const seconds = this.state.elapsedTime;
        const playerKills = this.salvage?.playerKills ?? 0;
        this.finalDerelictsResult = Object.freeze(
          DerelictsResultSchema.parse({
            seconds,
            playerKills,
            score: seconds + 10 * playerKills,
          }),
        );
      }
    }
    if (this.state.status === "PLAYING" && this.settings.mode === "survival") {
      if (this.opponent && !isLiveGauntletActor(this.opponent)) {
        this.opponents.length = 0;
        this.opponentPlans.length = 0;
        this.opponentCommands.length = 0;
        this.opponentPlan = null;
        const seed =
          this.settings.seed ^
          Math.imul(this.survivalPiratesIssued, 0x85ebca6b);
        const fraction = arrivalBearing(seed) / (2 * Math.PI);
        const config = this.hostileArrivals;
        this.nextSurvivalPirateTick =
          this.ticks +
          Math.round(
            (config.replacementMinSeconds +
              (config.replacementMaxSeconds - config.replacementMinSeconds) *
                fraction) /
              STEP,
          );
      } else if (this.ticks === this.nextSurvivalPirateTick) {
        const index = this.survivalPiratesIssued++;
        const type = selectHostileType(
          this.hostileArrivals,
          this.settings.seed,
          index,
        );
        this.spawnHostile(
          type,
          index,
          (this.settings.seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0,
        );
        this.opponentPlans.push(null);
        this.opponentCommands.push(NO_PILOT_COMMAND);
        this.nextSurvivalPirateTick = Infinity;
      }
    }
  }
  replay(data: unknown) {
    const inputs = ReplaySchema.parse(data);
    for (const input of inputs)
      for (let tick = 0; tick < input.ticks; tick++) this.step(input);
  }
}
