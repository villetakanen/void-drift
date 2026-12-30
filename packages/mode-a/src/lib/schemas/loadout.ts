export const LIFE_SUPPORT_DRAIN = 0.8;
/** Light ion draw; Heavy ion draws 2× and full-duty stabilizers 0.25× this. */
export const LIGHT_ION_DRAW = 1.75;

import {
  AHK_MK1_STABILIZERS,
  BeamSchema,
  CORVETTE_MK1_CHASSIS,
  CORVETTE_STABILIZERS,
  FIDDLER_STABILIZERS,
  FIGHTER_MK2_CHASSIS,
  LHI_BUG_CHASSIS,
  PhysicalMountSchema,
  SCOUT_STABILIZERS,
  ShipCommandsSchema,
  StabilizerGroupSchema,
  WASP_CHASSIS,
} from "@void-drift/core";
import { z } from "zod";
import { CRUISER } from "../cruiser";
import { FIDDLER } from "../fiddler";
import { FIGHTER } from "../fighter";
import { SCOUT } from "../scout";
import {
  stabilizerEnergyMultiplier,
  stabilizerGroupLever,
} from "../stabilizer-helpers";
import {
  ION_DEFAULTS,
  ION_REFERENCE_MASS,
  STABILIZER_ENERGY,
  STABILIZER_STRENGTH,
} from "./ion";
import { ShipProfileIdSchema } from "./ship-profile";

export const EngineIdSchema = z.enum([
  "ion",
  "heavy-ion",
  "service-ion",
  "fusion",
  "plasma",
]);
export const ReleaseClassSchema = z.enum(["scored", "preview"]);
export const PartIdSchema = z.enum([
  "drone-launcher",
  "plasma-rifle",
  "light-ion-cannon",
  "ion-point-defence",
  "rail",
  "laser",
  "battery",
  "heavy-well",
  "coil",
  "gravity-coil",
  "ion",
  "heavy-ion",
  "service-ion",
  "fusion",
  "plasma",
]);
export type PartId = z.infer<typeof PartIdSchema>;
/** One and a half stabilizer outlets: a third of a light ion. */
const SERVICE_ION_STRENGTH = 1.5 * STABILIZER_STRENGTH;
const PartBaseSchema = z.object({
  id: PartIdSchema,
  releaseClass: ReleaseClassSchema,
  description: z.string().max(220).default(""),
  fluff: z.string().max(80).default(""),
  solarMultiplier: z.number().nonnegative().default(0),
  capacity: z.number().nonnegative().default(0),
  name: z.string(),
  category: z.enum(["G", "U", "E"]),
  mass: z.number().finite().positive(),
  speedContribution: z.number().finite().nonnegative().default(0),
  /** Part art position along the slot axis (+x forward), on every hull. */
  mount: z.number().finite().default(0),
  /** Made for testing: its art carries the testing-only marking. */
  testingOnly: z.boolean().default(false),
});
export const PartSchema = PartBaseSchema.extend({
  thrust: z.number().nonnegative(),
  limit: z.number().nonnegative(),
  draw: z.number().nonnegative(),
  response: z.enum(["steady", "pulse", "delayed"]).default("steady"),
  chargeSeconds: z.number().nonnegative().default(0),
  pulsePeriod: z.number().positive().default(0.45),
  pulseOn: z.number().positive().default(0.18),
  /**
   * Present on the ion engines, one family: strength is thrust as a multiple
   * of the light ion's; beam is the plume's proportions and ink.
   */
  ion: z
    .object({ strength: z.number().positive(), beam: BeamSchema })
    .optional(),
}).refine(
  (part) => !part.ion || (part.category === "E" && part.response === "steady"),
  {
    message: "Ion engines are steady engines",
  },
);
export const PaidIgnitionPartSchema = PartBaseSchema.extend({
  id: EngineIdSchema.extract(["fusion"]),
  releaseClass: ReleaseClassSchema,
  category: z.literal("E"),
  response: z.literal("paid-ignition"),
  /** Momentum delivered by one firing nozzle, before the ceiling limits it. */
  impulse: z.number().finite().positive(),
  /** Fixed simulation ticks from ignition until the next eligible ignition. */
  recoveryTicks: z.number().int().positive(),
  energyPerIgnition: z.number().finite().positive(),
}).strict();
export type PaidIgnitionPart = z.infer<typeof PaidIgnitionPartSchema>;

const FISSION_SPEED_CONTRIBUTION = 42;
export const FISSION_PAID_IGNITION = PaidIgnitionPartSchema.parse({
  id: "fusion",
  releaseClass: "preview",
  name: "Fission",
  description: `+${FISSION_SPEED_CONTRIBUTION} u/s to ship cruise ceiling.`,
  category: "E",
  mass: 17,
  speedContribution: FISSION_SPEED_CONTRIBUTION,
  response: "paid-ignition",
  impulse: 5928,
  recoveryTicks: 16,
  energyPerIgnition: 0.5,
});

export const SlotTypeSchema = z.enum([
  "engine",
  "weapon",
  "equipment",
  "support",
  "universal",
]);
export type SlotType = z.infer<typeof SlotTypeSchema>;
export const SLOT_TYPES = {
  engine: { symbol: "E", label: "Engines" },
  weapon: { symbol: "W", label: "Weapons" },
  support: { symbol: "S", label: "Support" },
  equipment: { symbol: "Q", label: "Equipment" },
  universal: { symbol: "+", label: "Universal" },
} as const;
export function slotAccepts(type: SlotType, category: "E" | "G" | "U") {
  return (
    type === "universal" ||
    (type === "equipment" && category !== "E") ||
    (type === "support" && category === "U") ||
    (type === "weapon" && category === "G") ||
    (type === "engine" && category === "E")
  );
}
export const ChassisSchema = z.object({
  stabilizers: StabilizerGroupSchema,
  mounts: z.array(PhysicalMountSchema).optional(),
  commands: ShipCommandsSchema.optional(),
  releaseClass: ReleaseClassSchema,
  mass: z.number().positive(),
  baseSpeed: z.number().finite().positive(),
  hull: z.number().int().nonnegative(),
  aft: z.number().int().nonnegative(),
  baseCapacity: z.number().positive().default(100),
  baseSolar: z.number().nonnegative().default(1),
  lifeSupportDrain: z.number().positive().default(LIFE_SUPPORT_DRAIN),
  gravityGeneration: z.number().nonnegative().default(0),
  maxTurn: z.number().positive().optional(),
  hullMultiplier: z.number().positive().default(1),
  angle: z.number().nonnegative(),
  arm: z.number().nonnegative(),
  sideX: z.number().default(0),
  turnResponse: z.number().positive().default(1),
  length: z.number().positive(),
  width: z.number().positive(),
  contactRadius: z.number().positive().optional(),
  hullMounts: z.array(z.tuple([z.number(), z.number()])).optional(),
  aftMounts: z.array(z.tuple([z.number(), z.number()])).optional(),
  /** Schematic crossbar ship-local x, keyed by the secondary mount's stable key. */
  slotLinkLines: z.record(z.string().min(1), z.number().finite()),
});
export const CHASSIS = {
  fiddler: ChassisSchema.parse({
    ...FIDDLER,
    stabilizers: FIDDLER_STABILIZERS,
    releaseClass: "preview",
    hull: 5,
    aft: 2,
    baseSpeed: 280,
    slotLinkLines: { right: -42.9, "aft-1": -35.1 },
  }),
  wasp: ChassisSchema.parse({
    releaseClass: "scored",
    ...WASP_CHASSIS,
    hull: WASP_CHASSIS.mounts.filter(
      (mount) => !mount.accepts.some((type: string) => type === "engine"),
    ).length,
    aft: 0,
  }),
  bug: ChassisSchema.parse({
    ...LHI_BUG_CHASSIS,
    releaseClass: "preview",
    hull: LHI_BUG_CHASSIS.mounts.filter(
      (mount) => !mount.accepts.some((type: string) => type === "engine"),
    ).length,
    aft: 0,
  }),
  scout: ChassisSchema.parse({
    releaseClass: "scored",
    stabilizers: SCOUT_STABILIZERS,
    mass: SCOUT.mass,
    baseSpeed: 370,
    hull: 1,
    aft: 1,
    angle: SCOUT.angle,
    arm: SCOUT.arm,
    sideX: SCOUT.sideX,
    turnResponse: SCOUT.turnResponse,
    length: SCOUT.length,
    width: SCOUT.width,
    slotLinkLines: { right: -26 },
  }),
  fighter: ChassisSchema.parse({
    releaseClass: "scored",
    stabilizers: FIGHTER.stabilizers,
    mass: FIGHTER.mass,
    baseSpeed: FIGHTER.baseSpeed,
    hull: FIGHTER.hullMounts.length,
    aft: FIGHTER.aftMounts.length,
    angle: (FIGHTER.angle * 180) / Math.PI,
    arm: FIGHTER.arm,
    sideX: FIGHTER.sideX,
    turnResponse: FIGHTER.turnResponse,
    length: FIGHTER.length,
    width: FIGHTER.width,
    slotLinkLines: FIGHTER.slotLinkLines,
  }),
  "fighter-mk2": ChassisSchema.parse({
    ...FIGHTER_MK2_CHASSIS,
    releaseClass: "preview",
    hull: FIGHTER_MK2_CHASSIS.hullMounts.length,
    aft: FIGHTER_MK2_CHASSIS.aftMounts.length,
    angle: (FIGHTER_MK2_CHASSIS.angle * 180) / Math.PI,
  }),
  "corvette-mk1": ChassisSchema.parse({
    ...CORVETTE_MK1_CHASSIS,
    releaseClass: "preview",
    hull: 4,
    aft: 2,
    angle: 42,
    arm: 11.7,
    sideX: -4.875,
  }),
  corvette: ChassisSchema.parse({
    releaseClass: "preview",
    stabilizers: CORVETTE_STABILIZERS,
    mass: 140,
    baseSpeed: 240,
    hull: 3,
    aft: 3,
    angle: CRUISER.angle,
    arm: CRUISER.arm,
    sideX: CRUISER.sideX,
    length: CRUISER.length,
    width: 16.25,
    slotLinkLines: { right: -36.4 },
  }),
};
/** Flight-only hostile chassis; it is deliberately absent from the player catalog. */
export const AHK_CHASSIS = Object.freeze(
  ChassisSchema.parse({
    releaseClass: "preview",
    stabilizers: AHK_MK1_STABILIZERS,
    mass: 70,
    baseSpeed: 359,
    hull: 0,
    aft: 2,
    angle: 35,
    arm: 7.15,
    sideX: -9.425,
    length: (62 * 26) / 56.5,
    width: 26,
    slotLinkLines: {},
    baseCapacity: 200,
    baseSolar: 0,
    lifeSupportDrain: 0.2,
    gravityGeneration: 1,
    maxTurn: 195,
    hullMultiplier: 0.8,
  }),
);
Object.freeze(AHK_CHASSIS.slotLinkLines);
export const PARTS = {
  "drone-launcher": PartSchema.parse({
    id: "drone-launcher",
    name: "Drone Launcher",
    releaseClass: "preview",
    description:
      "Launches a pursuit drone at enemies within 250 units. Each launch costs 2 energy and reloads in 3 seconds. Up to three drones can fly at once. Returning drones recover their build energy.",
    category: "G",
    mass: 17.5,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  "plasma-rifle": PartSchema.parse({
    id: "plasma-rifle",
    name: "Plasma rifle",
    fluff: "Floor is lava, jump!",
    description:
      "Charges on ships and wrecks ahead of its muzzle. Releases on a held target and vents if the target escapes.",
    releaseClass: "scored",
    category: "G",
    mass: 24.3,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  "light-ion-cannon": PartSchema.parse({
    id: "light-ion-cannon",
    fluff: "Shoots straight. Keep your expectations close.",
    releaseClass: "scored",
    name: "Light Ion Cannon",
    description:
      "12–48 damage/s · 3 shots/s · 300-unit reach · 0.2p/shot (0.6p/s sustained). Ship-width forward acquisition; offset cannons may miss. Each shot leaves at least 10 power.",
    category: "G",
    mass: 9,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  "ion-point-defence": PartSchema.parse({
    id: "ion-point-defence",
    fluff: "Quick on the draw. A little light on the punch.",
    releaseClass: "scored",
    name: "Ion Point Defence",
    description:
      "8–24 damage/s · 3 shots/s · 200-unit reach · 0.1p/shot (0.3p/s sustained). Turns at 180°/s towards the closest target within 300 units. Each shot leaves at least 10 power.",
    category: "G",
    mass: 10,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  rail: PartSchema.parse({
    id: "rail",
    releaseClass: "preview",
    name: "Rail gun",
    description:
      "Disabled. This saved fitting has no weapon effect and can be removed or replaced.",
    category: "G",
    mass: 15,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  laser: PartSchema.parse({
    id: "laser",
    releaseClass: "preview",
    name: "Laser",
    description:
      "Short-range rotating pulse laser. Prioritizes incoming debris, then derelicts. Active in Test flight; each shot leaves at least 10 power.",
    category: "G",
    mass: 9,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  battery: PartSchema.parse({
    id: "battery",
    fluff: "Enough to get you into trouble.",
    releaseClass: "scored",
    name: "Potential Well",
    description:
      "A bank of well containment units stores potential in subspace, ready to supply the ship with matter and energy as needed.",
    capacity: 85,
    category: "U",
    mass: 18,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  "heavy-well": PartSchema.parse({
    id: "heavy-well",
    fluff: "Enough to get you back out. Hopefully.",
    releaseClass: "scored",
    name: "Heavy Potential Well",
    description:
      "A bank of well containment units stores potential in subspace, ready to supply the ship with matter and energy as needed.",
    category: "U",
    capacity: 140,
    mass: 36,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  coil: PartSchema.parse({
    id: "coil",
    solarMultiplier: 1,
    releaseClass: "preview",
    name: "Loading coil",
    category: "U",
    mass: 10,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  "gravity-coil": PartSchema.parse({
    id: "gravity-coil",
    fluff: "Free energy. Just mind the planet.",
    releaseClass: "scored",
    name: "Gravity coil",
    description:
      "Generates 1 energy/s inside a planet’s gravity well, up to storage capacity.",
    category: "U",
    // Fitting mass matches Loading coil.
    mass: 10,
    thrust: 0,
    limit: 0,
    draw: 0,
  }),
  ion: PartSchema.parse({
    id: "ion",
    fluff: "Small, cheap, reliable. What’s not to like?",
    releaseClass: "scored",
    name: "Light ion",
    description: "+8 u/s to ship cruise ceiling.",
    category: "E",
    mass: 10,
    thrust: ION_DEFAULTS.acceleration * ION_REFERENCE_MASS,
    speedContribution: 8,
    limit: ION_DEFAULTS.maxSpeed,
    draw: LIGHT_ION_DRAW,
    ion: { strength: 1, beam: { length: 1, width: 1, ink: "112,255,226" } },
  }),

  "heavy-ion": PartSchema.parse({
    id: "heavy-ion",
    fluff: "Still reliable. Not that cheap, though.",
    releaseClass: "scored",
    name: "Heavy ion",
    description: "+11 u/s to ship cruise ceiling.",
    category: "E",
    mass: 20,
    thrust: ION_DEFAULTS.acceleration * ION_REFERENCE_MASS * 1.75,
    speedContribution: 11,
    limit:
      ION_DEFAULTS.maxSpeed *
      (1 + ION_DEFAULTS.bonus * (1 - Math.exp(-ION_DEFAULTS.falloff * 0.75))),
    draw: 2 * LIGHT_ION_DRAW,
    response: "steady",
    chargeSeconds: 0,
    ion: {
      strength: 1.75,
      beam: { length: 1.4, width: 1.45, ink: "112,226,255" },
    },
  }),
  "service-ion": PartSchema.parse({
    id: "service-ion",
    fluff: "Built for the yard. Flies, technically.",
    releaseClass: "preview",
    name: "Service ion",
    description:
      "+1 u/s to ship cruise ceiling. A third of a light ion’s thrust, for slow test flights.",
    category: "E",
    mass: 7,
    thrust:
      ION_DEFAULTS.acceleration * ION_REFERENCE_MASS * SERVICE_ION_STRENGTH,
    speedContribution: 1,
    limit: ION_DEFAULTS.maxSpeed * SERVICE_ION_STRENGTH,
    draw: LIGHT_ION_DRAW * SERVICE_ION_STRENGTH,
    response: "steady",
    mount: -0.65,
    testingOnly: true,
    ion: {
      strength: SERVICE_ION_STRENGTH,
      beam: { length: 0.7, width: 0.7, ink: "112,255,226" },
    },
  }),
  fusion: FISSION_PAID_IGNITION,
  plasma: PartSchema.parse({
    id: "plasma",
    releaseClass: "scored",
    name: "Plasma",
    description: "+9 u/s to ship cruise ceiling.",
    category: "E",
    mass: 24,
    thrust: 38000,
    speedContribution: 9,
    limit: 700,
    draw: 5,
    response: "delayed",
    chargeSeconds: 0.2,
  }),
};
/** Historical instruments can override Fission with their continuous pulse model. */
export type FlightParts = Omit<typeof PARTS, "fusion"> & {
  fusion: PaidIgnitionPart | z.infer<typeof PartSchema>;
};
export function continuousThrust(part: FlightParts[PartId]) {
  return part.response === "paid-ignition" ? 0 : part.thrust;
}
export function partIon(part: FlightParts[PartId]) {
  return part.response === "paid-ignition" ? undefined : part.ion;
}
/** A part's ion strength: its thrust as a multiple of the light ion's; 0 for parts outside the ion family. */
export function ionStrength(id: string) {
  const part = (PARTS as Partial<Record<string, FlightParts[PartId]>>)[id];
  return (part && partIon(part)?.strength) ?? 0;
}
function ionEngine(id: PartId) {
  const ion = partIon(PARTS[id]);
  if (!ion) throw new Error(`${id} is not an ion engine`);
  return ion;
}
/** The light ion's beam; stabilizer outlets draw it too. */
export const LIGHT_ION_BEAM = ionEngine("ion").beam;
export const LoadoutSchema = z
  .object({
    version: z.literal(2),
    chassis: ShipProfileIdSchema,
    side: EngineIdSchema.nullable(),
    side2: EngineIdSchema.nullable().optional(),
    stabilizers: z.boolean().default(true),
    linkedEngines: z.boolean().optional(),
    hull: z.array(PartIdSchema.nullable()).max(5),
    aft: z.array(PartIdSchema.nullable()).max(3),
  })
  .strict()
  .superRefine((build, ctx) => {
    const chassis = CHASSIS[build.chassis];
    if (
      build.chassis === "corvette-mk1"
        ? build.side2 === undefined || (!build.side && !build.side2)
        : !build.side || build.side2 !== undefined
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid side engine fitting",
      });
    if (
      build.chassis === "fiddler" &&
      (build.aft.some((id) => !id || !EngineIdSchema.safeParse(id).success) ||
        build.aft[0] !== build.aft[1] ||
        [2, 3].some((index) => {
          const id = build.hull[index];
          return id && PARTS[id].category !== "U";
        }))
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Fiddler requires matching rear engines and support-only aft pincer slots",
      });
    if (
      build.hull.length !== chassis.hull ||
      build.aft.length !== chassis.aft ||
      build.hull.some(
        (id) => id && !slotAccepts("equipment", PARTS[id].category),
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Parts must fit this chassis's fixed slots",
      });
    }
  })
  .transform((build): typeof build =>
    CHASSIS[build.chassis].stabilizers.installation === "built-in"
      ? { ...build, stabilizers: true }
      : build,
  );
export type Loadout = z.infer<typeof LoadoutSchema>;
/** The hostile fitting is fixed and is not accepted by player persistence schemas. */
export const AhkLoadoutSchema = z
  .object({
    version: z.literal(2),
    chassis: z.literal("ahk-mk1"),
    side: z.literal("heavy-ion"),
    stabilizers: z.literal(true),
    linkedEngines: z.literal(false),
    hull: z.tuple([]).readonly(),
    aft: z
      .tuple([z.literal("ion-point-defence"), z.literal("drone-launcher")])
      .readonly(),
  })
  .strict()
  .readonly();
export const FlightLoadoutSchema = z.union([LoadoutSchema, AhkLoadoutSchema]);
export type FlightLoadout = z.infer<typeof FlightLoadoutSchema>;
export const AHK_LOADOUT = AhkLoadoutSchema.parse({
  version: 2,
  chassis: "ahk-mk1",
  side: "heavy-ion",
  stabilizers: true,
  linkedEngines: false,
  hull: [],
  aft: ["ion-point-defence", "drone-launcher"],
});
export function flightChassis(build: FlightLoadout) {
  return build.chassis === "ahk-mk1" ? AHK_CHASSIS : CHASSIS[build.chassis];
}
export function effectiveChassis(build: FlightLoadout, playgroundOn = false) {
  const chassis = flightChassis(build);
  return playgroundOn && build.chassis === "fighter-mk2"
    ? { ...chassis, lifeSupportDrain: 0.72 }
    : chassis;
}
export function defaultLoadout(chassis: Loadout["chassis"]): Loadout {
  return LoadoutSchema.parse({
    version: 2,
    chassis,
    side: "ion",
    ...(chassis === "corvette-mk1" ? { side2: "ion" } : {}),
    stabilizers: true,
    linkedEngines: false,
    hull: Array(CHASSIS[chassis].hull).fill(null),
    aft: Array(CHASSIS[chassis].aft).fill(chassis === "fiddler" ? "ion" : null),
  });
}
/** Fixed main-game fleet; builder saves and isolated Lab fixtures stay independent. */
export function starterLoadout(chassis: Loadout["chassis"]): Loadout {
  const build = defaultLoadout(chassis);
  build.stabilizers = true;
  if (chassis !== "corvette-mk1") build.aft.fill("ion");
  if (chassis === "wasp")
    build.hull = ["ion-point-defence", "light-ion-cannon"];
  if (chassis === "fiddler")
    build.hull = [null, null, "battery", "battery", "gravity-coil"];
  const packs =
    chassis === "fighter" || chassis === "fighter-mk2"
      ? 1
      : chassis === "corvette"
        ? 2
        : 0;
  for (let i = 0; i < packs; i++) build.hull[i] = "battery";
  return LoadoutSchema.parse(build);
}
const BuildStoreBaseSchema = z
  .object({
    activeChassis: ShipProfileIdSchema.default("wasp"),
    fiddler: LoadoutSchema.default(() => starterLoadout("fiddler")),
    bug: LoadoutSchema.default(() => defaultLoadout("bug")),
    wasp: LoadoutSchema.default(() => starterLoadout("wasp")),
    scout: LoadoutSchema,
    fighter: LoadoutSchema,
    "fighter-mk2": LoadoutSchema.default(() => defaultLoadout("fighter-mk2")),
    corvette: LoadoutSchema,
    "corvette-mk1": LoadoutSchema.default(() => defaultLoadout("corvette-mk1")),
  })
  .strict();
const fittingsMatchKeys = ({
  activeChassis: _,
  ...fittings
}: { activeChassis: Loadout["chassis"] } & Partial<
  Record<Loadout["chassis"], Loadout>
>) =>
  Object.entries(fittings).every(([key, fitting]) => fitting.chassis === key);
export const BuildStoreSchema = BuildStoreBaseSchema.refine(fittingsMatchKeys);
export function defaultBuilds() {
  return {
    fiddler: starterLoadout("fiddler"),
    bug: defaultLoadout("bug"),
    wasp: starterLoadout("wasp"),
    scout: defaultLoadout("scout"),
    fighter: defaultLoadout("fighter"),
    "fighter-mk2": defaultLoadout("fighter-mk2"),
    corvette: defaultLoadout("corvette"),
    "corvette-mk1": defaultLoadout("corvette-mk1"),
  };
}
export function defaultBuildStore(): z.infer<typeof BuildStoreSchema> {
  return { ...defaultBuilds(), activeChassis: "wasp" as const };
}
/** Number of physical engines represented by the persisted side fitting. */
const engineCounts = new WeakMap<object, number>();
export function sideEngineCount(build: FlightLoadout): number {
  if (build.chassis === "corvette-mk1")
    return (build.side ? 2 : 0) + (build.side2 ? 2 : 0);
  const chassis = flightChassis(build);
  const cached = engineCounts.get(chassis);
  if (cached !== undefined) return cached;
  const count = chassis.mounts
    ? chassis.mounts.reduce(
        (sum, mount) => sum + Number(mount.accepts.includes("engine")),
        0,
      )
    : 2;
  engineCounts.set(chassis, count);
  return count;
}

/** Directional command capabilities declared by the chassis, when available. */
export function shipCommands(build: FlightLoadout) {
  return flightChassis(build).commands;
}

/** Every fitted part, one entry per physical mount. */
export function fittedParts(build: FlightLoadout): PartId[] {
  const ids = [
    ...(build.chassis === "corvette-mk1"
      ? [
          ...(build.side ? [build.side, build.side] : []),
          ...(build.side2 ? [build.side2, build.side2] : []),
        ]
      : build.side
        ? Array<PartId>(sideEngineCount(build)).fill(build.side)
        : []),
    ...build.hull,
    ...build.aft,
  ];
  return ids.filter((id): id is PartId => id !== null);
}
/** Construct the player boundary independently of the broad simulation catalog. */
export function createPlayerRoster<R extends "shipped" | "mk2">(release: R) {
  const ids = ShipProfileIdSchema.options.filter((id) =>
    release === "shipped"
      ? id !== "bug" && id !== "corvette-mk1"
      : id !== "fighter" && id !== "corvette",
  );
  const PlayerIdSchema = ShipProfileIdSchema.refine((id) => ids.includes(id));
  const PlayerLoadoutSchema = LoadoutSchema.refine((build) =>
    ids.includes(build.chassis),
  );
  const ShippedBuildStoreSchema = BuildStoreBaseSchema.omit({
    bug: true,
    "corvette-mk1": true,
  })
    .extend({ activeChassis: PlayerIdSchema.default("wasp") })
    .refine(fittingsMatchKeys);
  const CandidateBuildStoreSchema = BuildStoreBaseSchema.omit({
    fighter: true,
    corvette: true,
  })
    .extend({ activeChassis: PlayerIdSchema.default("wasp") })
    .refine(fittingsMatchKeys);
  const isMember = (id: Loadout["chassis"]) => ids.includes(id);
  const chassisClass = (id: Loadout["chassis"]) =>
    !isMember(id)
      ? undefined
      : release === "mk2" && id === "fighter-mk2"
        ? ("scored" as const)
        : CHASSIS[id].releaseClass;
  const partClass = (id: PartId) =>
    release === "mk2" &&
    (id === "drone-launcher" || id === "fusion" || id === "service-ion")
      ? ("scored" as const)
      : PARTS[id].releaseClass;
  return {
    release,
    ids,
    PlayerIdSchema,
    PlayerLoadoutSchema,
    BuildStoreSchema:
      release === "shipped"
        ? ShippedBuildStoreSchema
        : CandidateBuildStoreSchema,
    defaultBuildStore: () => {
      const builds = defaultBuildStore();
      if (release === "shipped") {
        const { bug: _, "corvette-mk1": _mk1, ...shipped } = builds;
        return shipped as R extends "shipped"
          ? Omit<typeof builds, "bug" | "corvette-mk1">
          : Omit<typeof builds, "fighter" | "corvette">;
      }
      const { fighter: _, corvette: _corvette, ...candidate } = builds;
      return candidate as R extends "shipped"
        ? Omit<typeof builds, "bug" | "corvette-mk1">
        : Omit<typeof builds, "fighter" | "corvette">;
    },
    isMember,
    chassisClass,
    partClass,
    canLaunch: (build: Loadout, playgroundOn: boolean) =>
      isMember(build.chassis) &&
      (playgroundOn ||
        (chassisClass(build.chassis) === "scored" &&
          fittedParts(build).every((id) => partClass(id) === "scored"))),
  };
}

export const PLAYER_ROSTER = createPlayerRoster("mk2");

/** Whether this complete fitting uses only catalog entries eligible for scored play. */
export function isScoredEligible(
  build: Loadout,
  roster: ReturnType<typeof createPlayerRoster> = PLAYER_ROSTER,
): boolean {
  return roster.canLaunch(build, false);
}
export function buildStats(
  build: FlightLoadout,
  parts: FlightParts = PARTS,
  playgroundOn = false,
) {
  const chassis = effectiveChassis(build, playgroundOn);
  const sideCount = sideEngineCount(build);
  const stabilizers = chassis.stabilizers;
  // LHI drive layout estimates turning from stabilizers rather than side engines.
  const lhiDrive =
    shipCommands(build)?.turn === "exclusive" || build.chassis === "fiddler";
  const ids = fittedParts(build);
  let mass = chassis.mass,
    capacity = chassis.baseCapacity,
    coils = chassis.baseSolar,
    engineDraw = 0;
  let installedEngineContribution = 0;
  const engineCounts = new Map<PartId, number>();
  for (const id of ids) {
    if (!id) continue;
    mass += parts[id].mass;
    capacity += parts[id].capacity;
    coils += parts[id].solarMultiplier;
    if (parts[id].response !== "paid-ignition") engineDraw += parts[id].draw;
    if (parts[id].category === "E") {
      installedEngineContribution += parts[id].speedContribution;
      engineCounts.set(id, (engineCounts.get(id) ?? 0) + 1);
    }
  }
  const engineBreakdown = [...engineCounts].map(([id, count]) => ({
    id,
    count,
    contribution: count * parts[id].speedContribution,
  }));
  if (stabilizers.installation === "built-in" || build.stabilizers)
    engineDraw +=
      PARTS.ion.draw *
      STABILIZER_ENERGY *
      stabilizerEnergyMultiplier(stabilizers);
  const sideThrust = build.side ? continuousThrust(parts[build.side]) : 0;
  const side2Thrust =
    build.chassis === "corvette-mk1" && build.side2
      ? continuousThrust(parts[build.side2])
      : 0;
  const angle = (chassis.angle * Math.PI) / 180;
  const aftThrust = build.aft.reduce(
    (sum, id) => sum + (id ? continuousThrust(parts[id]) : 0),
    0,
  );
  const acceleration =
    build.chassis === "corvette-mk1"
      ? (2 * sideThrust * Math.cos(angle) +
          2 * side2Thrust * Math.cos((26 * Math.PI) / 180) +
          aftThrust) /
        mass
      : (sideCount * sideThrust * Math.cos(angle) + aftThrust) / mass;
  const turnRate = lhiDrive
    ? (PARTS.ion.thrust *
        STABILIZER_STRENGTH *
        stabilizerGroupLever(stabilizers)) /
      (mass * stabilizers.inertiaPerMass)
    : (sideThrust *
        (Math.cos(angle) * chassis.arm + Math.sin(angle) * chassis.sideX) +
        side2Thrust *
          (Math.cos((26 * Math.PI) / 180) * 10.075 -
            Math.sin((26 * Math.PI) / 180) * 12.35)) /
      (mass * stabilizers.inertiaPerMass);
  return {
    poweredCruiseCeiling: chassis.baseSpeed + installedEngineContribution,
    hullBaseSpeed: chassis.baseSpeed,
    installedEngineContribution,
    engineBreakdown,
    mass,
    capacity,
    coils,
    engineDraw,
    lifeSupportDrain: chassis.lifeSupportDrain,
    gravityGeneration: chassis.gravityGeneration,
    maxTurn: chassis.maxTurn,
    hullMultiplier: chassis.hullMultiplier,
    drain: chassis.lifeSupportDrain + engineDraw,
    acceleration,
    turnRate,
    endurance: capacity / chassis.lifeSupportDrain,
    fullEndurance: capacity / (chassis.lifeSupportDrain + engineDraw),
  };
}
