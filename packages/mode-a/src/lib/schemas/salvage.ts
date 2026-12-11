import { z } from "zod";

export const HostileTypeSchema = z.enum(["scout", "ahk-mk1"]);
export type HostileType = z.infer<typeof HostileTypeSchema>;

export const HostileArrivalConfigSchema = z
  .object({
    firstArrivalSeconds: z.number().nonnegative().finite(),
    replacementMinSeconds: z.number().nonnegative().finite(),
    replacementMaxSeconds: z.number().nonnegative().finite(),
    roster: z
      .array(
        z.object({
          type: HostileTypeSchema,
          weight: z.number().positive().finite(),
        }),
      )
      .min(1)
      .refine(
        (roster) =>
          Number.isFinite(roster.reduce((sum, entry) => sum + entry.weight, 0)),
        { message: "Total weight must be finite" },
      ),
  })
  .refine(
    (config) => config.replacementMaxSeconds >= config.replacementMinSeconds,
    {
      path: ["replacementMaxSeconds"],
      message: "Maximum must be at least minimum",
    },
  );
export type HostileArrivalConfig = z.infer<typeof HostileArrivalConfigSchema>;

const EventFields = {
  id: z.number().int(),
  x: z.number(),
  y: z.number(),
  endX: z.number(),
  endY: z.number(),
  time: z.number(),
};
export const WeaponEventSchema = z.discriminatedUnion("kind", [
  z.object({
    ...EventFields,
    kind: z.literal("ion-cannon"),
    mountKey: z.string(),
    distance: z.number().min(0).max(300),
  }),
  z.object({
    ...EventFields,
    kind: z.literal("point-defence"),
    mountKey: z.string(),
    distance: z.number().min(0).max(200),
  }),
  z.object({ ...EventFields, kind: z.literal("rail") }),
  z.object({ ...EventFields, kind: z.literal("laser") }),
  z.object({ ...EventFields, kind: z.literal("collision") }),
  z.object({ ...EventFields, kind: z.literal("impact") }),
  z.object({ ...EventFields, kind: z.literal("break") }),
  z.object({ ...EventFields, kind: z.literal("collect") }),
  z.object({ ...EventFields, kind: z.literal("energy-release") }),
]);
export type WeaponEvent = z.infer<typeof WeaponEventSchema>;

export const SalvagePhysicalStateSchema = z.object({
  /** Carrier identity on an encounter drone contact. */
  carrierId: z.number().int().optional(),
  initialHull: z.number().positive().optional(),
  releasedMask: z.number().int().min(0).max(255).optional(),
  shardIndex: z.number().int().min(0).max(7).optional(),
  previousRotation: z.number().optional(),
  /** A wreck's signed spin in radians per second; absent means the shared default. */
  spin: z.number().optional(),
  suppressShipContact: z.boolean().optional(),
});
export type SalvagePhysicalState = z.infer<typeof SalvagePhysicalStateSchema>;
export const SalvageBodySchema = SalvagePhysicalStateSchema.extend({
  id: z.number().int(),
  group: z.number().int(),
  kind: z.enum(["wreck", "fragment", "cell", "ship"]),
  x: z.number(),
  y: z.number(),
  previousX: z.number(),
  previousY: z.number(),
  sweepEndX: z.number().optional(),
  sweepEndY: z.number().optional(),
  vx: z.number(),
  vy: z.number(),
  radius: z.number().positive(),
  hull: z.number(),
  /** Seconds left; required for a wreck and a cell, absent for a shard. */
  life: z.number().optional(),
  rotation: z.number(),
}).refine(
  (body) =>
    body.kind === "fragment" || body.kind === "ship" || body.life !== undefined,
  {
    message: "A wreck and a cell need a life",
    path: ["life"],
  },
);

export const DestructionCauseSchema = z.enum([
  "player-weapon",
  "player-ram",
  "environment",
  "expiry",
  "exit",
]);
export type DestructionCause = z.infer<typeof DestructionCauseSchema>;

export const DerelictsResultSchema = z
  .object({
    seconds: z.number().nonnegative(),
    playerKills: z.number().int().nonnegative(),
    score: z.number().nonnegative(),
  })
  .refine(
    (result) => result.score === result.seconds + 10 * result.playerKills,
    {
      message:
        "Derelicts score must equal gameplay seconds plus ten per player kill",
    },
  );
export type DerelictsResult = z.infer<typeof DerelictsResultSchema>;

const ShotSchema = z.object({
  damage: z.number().positive(),
  energy: z.number().positive(),
  cooldown: z.number().positive(),
  range: z.number().positive(),
});
export const IonCannonSchema = z.object({
  trigger: z.literal("ship-width-rectangle"),
  range: z.literal(300),
  cooldown: z.number().positive(),
  energy: z.literal(0.2),
  bands: z.tuple([z.literal(16), z.literal(12), z.literal(8), z.literal(4)]),
  flashSeconds: z.literal(0.08),
  dispersal: z.literal(0.65),
});
export const ION_CANNON = IonCannonSchema.parse({
  trigger: "ship-width-rectangle",
  range: 300,
  cooldown: 1 / 3,
  energy: 0.2,
  bands: [16, 12, 8, 4],
  flashSeconds: 0.08,
  dispersal: 0.65,
});
export function ionCannonDamage(distance: number) {
  if (!Number.isFinite(distance) || distance < 0 || distance > ION_CANNON.range)
    return 0;
  return ION_CANNON.bands[
    Math.min(3, Math.floor(distance / (ION_CANNON.range / 4)))
  ];
}
export const DroneLauncherSchema = z.object({
  range: z.literal(350),
  seekRadius: z.literal(700),
  energy: z.literal(2),
  cooldown: z.literal(3),
  airborneLimit: z.literal(3),
});
export const DRONE_LAUNCHER = DroneLauncherSchema.parse({
  range: 350,
  seekRadius: 700,
  energy: 2,
  cooldown: 3,
  airborneLimit: 3,
});

/** Plasma rifle acquisition envelope and charge-cycle timing. */
const PLASMA_STREAM_REACH = 130;
const PLASMA_STREAM_SPEED = 7800;
export const PlasmaRifleSchema = z.object({
  range: z.literal(130),
  halfAngle: z.literal(Math.PI / 12),
  observationSeconds: z.literal(0.7),
  chargeSeconds: z.literal(0.7),
  chargePowerPerSecond: z.literal(5),
  releasePower: z.literal(3.5),
  firingSeconds: z.literal(0.7),
  kickSeconds: z.literal(0.49),
  ventSeconds: z.literal(0.3),
  ventReferenceAcceleration: z.literal(125),
  ventExhaustSpeed: z.literal(300),
  ventDamageRadius: z.literal(6),
  ventDamage: z.literal(3),
  ventLifetime: z.literal(0.36),
  cooldownSeconds: z.literal(2.1),
  streamSpeed: z.literal(PLASMA_STREAM_SPEED),
  streamReach: z.literal(PLASMA_STREAM_REACH),
  streamLifetime: z.literal(PLASMA_STREAM_REACH / PLASMA_STREAM_SPEED),
  blastBands: z.tuple([
    z.object({ radius: z.literal(10), damage: z.literal(75) }),
    z.object({ radius: z.literal(26), damage: z.literal(50) }),
    z.object({ radius: z.literal(42), damage: z.literal(25) }),
  ]),
});
export const PLASMA_RIFLE = PlasmaRifleSchema.parse({
  range: 130,
  halfAngle: Math.PI / 12,
  observationSeconds: 0.7,
  chargeSeconds: 0.7,
  chargePowerPerSecond: 5,
  releasePower: 3.5,
  firingSeconds: 0.7,
  kickSeconds: 0.49,
  ventSeconds: 0.3,
  ventReferenceAcceleration: 125,
  ventExhaustSpeed: 300,
  ventDamageRadius: 6,
  ventDamage: 3,
  ventLifetime: 0.36,
  cooldownSeconds: 2.1,
  streamSpeed: PLASMA_STREAM_SPEED,
  streamReach: PLASMA_STREAM_REACH,
  streamLifetime: PLASMA_STREAM_REACH / PLASMA_STREAM_SPEED,
  blastBands: [
    { radius: 10, damage: 75 },
    { radius: 26, damage: 50 },
    { radius: 42, damage: 25 },
  ],
});
export const PlasmaRifleCycleSchema = z.object({
  phase: z.enum(["idle", "charging", "firing", "venting", "cooldown"]),
  charge: z.number().min(0).max(1),
  remaining: z.number().nonnegative(),
  targetId: z.number().int().nullable(),
});
export type PlasmaRifleCycle = z.infer<typeof PlasmaRifleCycleSchema>;
export const PlasmaVentOutletSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  vx: z.number().finite(),
  vy: z.number().finite(),
});
export const PlasmaVentEventSchema = z.object({
  id: z.number().int().positive(),
  mountKey: z.string(),
  time: z.number().finite(),
  duration: z.number().positive(),
  intensity: z.number().min(0).max(1),
  outlets: z.tuple([PlasmaVentOutletSchema, PlasmaVentOutletSchema]),
});
export type PlasmaVentEvent = z.infer<typeof PlasmaVentEventSchema>;
export const PlasmaStreamSchema = z.object({
  mountKey: z.string(),
  originX: z.number().finite(),
  originY: z.number().finite(),
  x: z.number().finite(),
  y: z.number().finite(),
  vx: z.number().finite(),
  vy: z.number().finite(),
  heading: z.number().finite(),
  age: z.number().nonnegative(),
  launchTime: z.number().finite(),
});
export type PlasmaStream = z.infer<typeof PlasmaStreamSchema>;
export const PlasmaContactSchema = z.object({
  mountKey: z.string(),
  bodyId: z.number().int(),
  x: z.number().finite(),
  y: z.number().finite(),
  time: z.number().finite(),
});
export type PlasmaContact = z.infer<typeof PlasmaContactSchema>;
export const PlasmaBurstSchema = z.object({
  mountKey: z.string(),
  outcome: z.enum(["material", "airburst"]),
  bodyId: z.number().int().nullable(),
  x: z.number().finite(),
  y: z.number().finite(),
  time: z.number().finite(),
});
export type PlasmaBurst = z.infer<typeof PlasmaBurstSchema>;
/** Bounded presentation journal; world geometry and time only, never gameplay. */
export const PlasmaVisualEventSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("segment"),
    originX: z.number().finite(),
    originY: z.number().finite(),
    id: z.number().int().positive(),
    time: z.number().finite(),
    x: z.number().finite(),
    y: z.number().finite(),
    endX: z.number().finite(),
    endY: z.number().finite(),
  }),
  z.object({
    kind: z.literal("impact"),
    outcome: z.enum(["material", "airburst"]),
    originX: z.number().finite(),
    originY: z.number().finite(),
    id: z.number().int().positive(),
    time: z.number().finite(),
    x: z.number().finite(),
    y: z.number().finite(),
  }),
  z.object({
    kind: z.literal("absorb"),
    id: z.number().int().positive(),
    time: z.number().finite(),
    originX: z.number().finite(),
    originY: z.number().finite(),
    x: z.number().finite(),
    y: z.number().finite(),
  }),
]);
export type PlasmaVisualEvent = z.infer<typeof PlasmaVisualEventSchema>;
/** Ion Point Defence: closest-target turret with the cannon's instant ray family. */
export const PointDefenceSchema = z.object({
  reach: z.literal(200),
  trackingRange: z.literal(300),
  /** Radians per second. */
  turnRate: z.literal(Math.PI),
  /** Radians either side of the aim point's bearing. */
  tolerance: z.literal((2 * Math.PI) / 180),
  cooldown: z.literal(1 / 3),
  energy: z.literal(0.1),
  bands: z.tuple([z.literal(8), z.literal(6), z.literal(4), z.literal(2)]),
  retention: z.literal(10),
  flashSeconds: z.literal(ION_CANNON.flashSeconds),
  dispersal: z.literal(ION_CANNON.dispersal),
});
export const POINT_DEFENCE = PointDefenceSchema.parse({
  reach: 200,
  trackingRange: 300,
  turnRate: Math.PI,
  tolerance: (2 * Math.PI) / 180,
  cooldown: 1 / 3,
  energy: 0.1,
  bands: [8, 6, 4, 2],
  retention: 10,
  flashSeconds: 0.08,
  dispersal: 0.65,
});
/** Muzzle-to-first-contact damage; internal boundaries take the lower band. */
export function pointDefenceDamage(distance: number) {
  if (
    !Number.isFinite(distance) ||
    distance < 0 ||
    distance > POINT_DEFENCE.reach
  )
    return 0;
  const band = POINT_DEFENCE.reach / POINT_DEFENCE.bands.length;
  return POINT_DEFENCE.bands[Math.min(3, Math.floor(distance / band))];
}
export const WeaponConfigSchema = z.object({
  /** Absolute energy retained after any weapon debit. */
  energyFloor: z.literal(10),
  rail: ShotSchema.extend({
    speed: z.number().positive(),
    recoilStrength: z.number().nonnegative(),
    recoilDuration: z.number().positive(),
    arc: z
      .number()
      .positive()
      .max(Math.PI / 2),
  }),
  laser: ShotSchema.extend({
    turnSpeed: z.number().positive(),
    tolerance: z.number().positive(),
    threatHorizon: z.number().positive(),
  }),
});
/** Trial tuning, separate from engine draw and saved fittings. Angles are radians. */
export const WEAPONS = WeaponConfigSchema.parse({
  energyFloor: 10,
  rail: {
    damage: 100,
    energy: 3,
    cooldown: 0.6,
    speed: 600,
    range: 600, // Acquisition only; rounds travel until collision or system exit.
    arc: (8 * Math.PI) / 180, // Half-angle around the fixed barrel.
    recoilStrength: 0.34, // Fraction of one Light ion engine's force.
    recoilDuration: 0.22,
  },
  laser: {
    damage: 5,
    energy: 0.5,
    cooldown: 0.25,
    range: 160,
    turnSpeed: Math.PI * 2,
    tolerance: Math.PI / 90,
    threatHorizon: 3,
  },
});
/** A wreck's spin: a rate in radians per second, one way or a side drawn per wreck. */
const WreckSpinSchema = z.object({
  rate: z.number().nonnegative(),
  direction: z.enum(["fixed", "random"]),
});
export const EncounterConfigSchema = z
  .object({
    /** The first arrival falls at a seeded time in this window. */
    firstPass: z
      .object({
        min: z.number().nonnegative(),
        max: z.number().nonnegative(),
      })
      .refine((window) => window.max >= window.min),
    intervalMin: z.number().positive(),
    intervalMax: z.number().positive(),
    groups: z.number().int().positive(),
    occupancy: z.enum(["salvage-groups", "intact-wrecks"]).optional(),
    centerX: z.number(),
    centerY: z.number(),
    radius: z.number().positive(),
    speedMin: z.number().positive(),
    speedMax: z.number().positive(),
    /** Entry heading within this many radians either side of the inward radial. */
    headingSpread: z
      .number()
      .positive()
      .lt(Math.PI / 2)
      .optional(),
    /** Entry heading between these radians off the inward radial, either side. */
    entryAngle: z
      .object({
        min: z.number().nonnegative(),
        max: z
          .number()
          .positive()
          .lt(Math.PI / 2),
      })
      .refine((band) => band.max >= band.min)
      .optional(),
    /** A wreck enters turned at random, or narrow tip first along its velocity. */
    orientation: z.enum(["random", "tip-first"]),
    wreckSpin: WreckSpinSchema,
  })
  .refine(
    (c) =>
      c.intervalMax >= c.intervalMin &&
      c.speedMax >= c.speedMin &&
      (c.headingSpread === undefined) !== (c.entryAngle === undefined),
  );
export type EncounterConfig = z.infer<typeof EncounterConfigSchema>;
/** Derelicts mode: more and faster derelicts, for development and fun. */
export const ENCOUNTER = EncounterConfigSchema.parse({
  firstPass: { min: 3, max: 3 },
  intervalMin: 2,
  intervalMax: 7,
  groups: 16,
  centerX: 960,
  centerY: 540,
  radius: 1200,
  speedMin: 50,
  speedMax: 400,
  headingSpread: Math.PI / 3,
  orientation: "random",
  wreckSpin: { rate: 0.3, direction: "fixed" },
});
/** Survival's own encounter: rare, slow derelicts, one at a time, entering tip first. */
export const SURVIVAL_ENCOUNTER = EncounterConfigSchema.parse({
  firstPass: { min: 3, max: 50 },
  intervalMin: 60,
  intervalMax: 120,
  groups: 1,
  centerX: 960,
  centerY: 540,
  radius: 1200,
  speedMin: 50,
  speedMax: 150,
  entryAngle: { min: (40 * Math.PI) / 180, max: (50 * Math.PI) / 180 },
  orientation: "tip-first",
  wreckSpin: { rate: (1 * Math.PI) / 180, direction: "random" },
});
export const RANKED_SURVIVAL_ENCOUNTER = EncounterConfigSchema.parse({
  ...SURVIVAL_ENCOUNTER,
  firstPass: { min: 5, max: 40 },
  intervalMin: 5,
  intervalMax: 40,
  occupancy: "intact-wrecks",
});
export const SalvageConfigSchema = z.object({
  wreck: z.object({
    hull: z.number().positive(),
    radius: z.number().positive(),
    life: z.number().positive(),
    contact: z.number().positive(),
  }),
  fragment: z.object({
    count: z.literal(8),
    hull: z.number().positive(),
    radius: z.number().positive(),
    contact: z.number().positive(),
    speed: z.number().positive(),
  }),
  cell: z.object({
    energy: z.number().positive(),
    radius: z.number().positive(),
    life: z.number().positive(),
  }),
});
export const SALVAGE = SalvageConfigSchema.parse({
  wreck: { hull: 85, radius: 18, life: 30, contact: 30 },
  fragment: { count: 8, hull: 12, radius: 5, contact: 5, speed: 60 },
  cell: { energy: 30, radius: 6, life: 20 },
});

/** Positive finite damage delivered through the shared combat operation. */
export const DamageAmountSchema = z.number().finite().positive();
