import {
  ASSEMBLED_ION_DEFAULTS,
  AssembledIonSettingsSchema,
  ionStrength,
  type Loadout,
  LoadoutSchema,
  PARTS,
} from "@void-drift/mode-a";
import { z } from "zod";
import { BURN_IDS } from "./burns";
import { EnergyAnalysis } from "./energy";

// The Motion instrument's configuration document: what an agent writes, the
// designer adjusts in the pane, and is copied back. Vehicles are game loadouts;
// properties are sparse overrides shared across the experiment.

import { gameSchema } from "./external-schema";

// Supported production values shared by every vehicle in an experiment.
const PartChange = z
  .object({
    thrust: z.number().finite().positive(),
    speedContribution: z.number().finite().min(0),
    chargeSeconds: z.number().finite().min(0).max(5),
  })
  .partial()
  .strict();
export const ExperimentProperties = z
  .object({
    ion: gameSchema(AssembledIonSettingsSchema.partial().strict()),
    fusion: z
      .object({
        impulse: z.number().finite().positive(),
        speedContribution: z.number().finite().nonnegative(),
        recoveryTicks: z.number().int().positive(),
        energyPerIgnition: z.number().finite().positive(),
      })
      .partial()
      .strict(),
    plasma: PartChange,
  })
  .partial()
  .strict();
export type ExperimentProperties = z.infer<typeof ExperimentProperties>;

export const InstrumentVehicle = z
  .object({
    label: z.string().min(1),
    loadout: gameSchema<Loadout>(LoadoutSchema),
  })
  .strict();
export type InstrumentVehicle = z.infer<typeof InstrumentVehicle>;

export const InstrumentConfig = z
  .object({
    version: z.literal(1),
    burn: z.enum(BURN_IDS).default("course"),
    properties: ExperimentProperties.default({}),
    vehicles: z.array(InstrumentVehicle).min(1).max(6),
    energy: EnergyAnalysis.optional(),
    paidIgnition: z.literal(true).optional(),
  })
  .strict()
  .superRefine((config, ctx) => {
    if (!config.paidIgnition) return;
    if (config.energy)
      ctx.addIssue({
        code: "custom",
        path: ["energy"],
        message: "Ordinary energy analysis is separate from paid ignition.",
      });
    if (Object.keys(config.properties.fusion ?? {}).length)
      ctx.addIssue({
        code: "custom",
        path: ["properties", "fusion"],
        message: "Paid ignition uses the current Fission catalogue values.",
      });
  });
export type InstrumentConfig = z.infer<typeof InstrumentConfig>;

export type Family = "ion" | "fusion" | "plasma";
export type Parameter = { key: string; label: string; unit: string };
export const PARAMETERS: Record<Family, Parameter[]> = {
  ion: [
    { key: "acceleration", label: "Acceleration", unit: "u/s²" },
    { key: "maxTurn", label: "Turn cap", unit: "°/s" },
  ],
  fusion: [
    { key: "impulse", label: "Impulse per ignition", unit: "impulse" },
    { key: "speedContribution", label: "Cruise contribution", unit: "u/s" },
    { key: "recoveryTicks", label: "Recovery", unit: "ticks" },
    { key: "energyPerIgnition", label: "Energy per ignition", unit: "E" },
  ],
  plasma: [
    { key: "thrust", label: "Thrust", unit: "force" },
    { key: "speedContribution", label: "Cruise contribution", unit: "u/s" },
    { key: "chargeSeconds", label: "Charge delay", unit: "s" },
  ],
};
export function stockValue(family: Family, key: string): number {
  const source: Record<string, unknown> =
    family === "ion"
      ? ASSEMBLED_ION_DEFAULTS
      : family === "fusion"
        ? PARTS.fusion
        : PARTS.plasma;
  const value = source[key];
  return typeof value === "number" ? value : Number.NaN;
}

/** Engine families a loadout uses; stabilisers count as ion. */
export function familiesOf(loadout: Loadout): Family[] {
  const ids = new Set<string>();
  if (loadout.side) ids.add(loadout.side);
  if (loadout.side2) ids.add(loadout.side2);
  for (const id of loadout.aft) if (id) ids.add(id);
  if (loadout.stabilizers) ids.add("ion");
  const out: Family[] = [];
  if ([...ids].some((id) => ionStrength(id) > 0)) out.push("ion");
  if (ids.has("fusion")) out.push("fusion");
  if (ids.has("plasma")) out.push("plasma");
  return out;
}

/** The document as text, leaving out empty shared-property groups. */
export function familiesIn(vehicles: InstrumentVehicle[]): Family[] {
  const used = new Set(vehicles.flatMap(({ loadout }) => familiesOf(loadout)));
  return (["ion", "fusion", "plasma"] as const).filter((family) =>
    used.has(family),
  );
}

export function serialize(config: InstrumentConfig): string {
  const { properties, ...rest } = config;
  const kept = Object.fromEntries(
    Object.entries(properties).filter(
      ([, values]) => values && Object.keys(values).length,
    ),
  );
  return JSON.stringify(
    Object.keys(kept).length ? { ...rest, properties: kept } : rest,
    null,
    2,
  );
}
