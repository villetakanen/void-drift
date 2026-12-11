import { z } from "zod";
import { GauntletActorIdSchema } from "./schemas/gauntlet";

import {
  type HostileArrivalConfig,
  HostileArrivalConfigSchema,
  type HostileType,
  HostileTypeSchema,
} from "./schemas/salvage";

export type { HostileArrivalConfig, HostileType } from "./schemas/salvage";
export {
  HostileArrivalConfigSchema,
  HostileTypeSchema,
} from "./schemas/salvage";

export const GauntletRosterEntrySchema = z
  .object({
    id: GauntletActorIdSchema,
    type: HostileTypeSchema,
    arrivalSeconds: z.number().nonnegative().finite(),
  })
  .refine((entry) => (entry.id === "ahk-mk1") === (entry.type === "ahk-mk1"), {
    path: ["id"],
    message: "Actor ID must match hostile type",
  });
export const GauntletRosterSchema = z
  .array(GauntletRosterEntrySchema)
  .min(1)
  .superRefine((roster, ctx) => {
    const ids = new Set<string>();
    roster.forEach((entry, index) => {
      if (ids.has(entry.id))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "id"],
          message: "Duplicate actor ID",
        });
      if (index > 0 && entry.arrivalSeconds < roster[index - 1].arrivalSeconds)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "arrivalSeconds"],
          message: "Arrivals must be ordered",
        });
      ids.add(entry.id);
    });
  });

export const GAUNTLET_ROSTER = GauntletRosterSchema.parse([
  { id: "ahk-mk1", type: "ahk-mk1", arrivalSeconds: 0 },
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `pirate-${index + 1}`,
    type: "scout",
    arrivalSeconds: (index + 1) * 10,
  })),
]);

// Separate objects let Playground tuning change without affecting ranked rules.
export const RANKED_HOSTILE_ARRIVALS = HostileArrivalConfigSchema.parse({
  firstArrivalSeconds: 45,
  replacementMinSeconds: 45,
  replacementMaxSeconds: 60,
  roster: [{ type: "scout", weight: 1 }],
});
export const PLAYGROUND_HOSTILE_ARRIVALS = HostileArrivalConfigSchema.parse({
  firstArrivalSeconds: 45,
  replacementMinSeconds: 45,
  replacementMaxSeconds: 60,
  roster: [
    { type: "scout", weight: 1 },
    { type: "ahk-mk1", weight: 1 },
  ],
});
export const RANKED_08_HOSTILE_ARRIVALS = HostileArrivalConfigSchema.parse({
  firstArrivalSeconds: 45,
  replacementMinSeconds: 45,
  replacementMaxSeconds: 60,
  roster: [
    { type: "scout", weight: 1 },
    { type: "ahk-mk1", weight: 1 },
  ],
});

/** A separate, indexed random stream: never consumes ranked timing randomness. */
function hostileDraw(seed: number, arrivalIndex: number): number {
  let value =
    (seed ^ Math.imul(arrivalIndex + 1, 0x9e3779b9) ^ 0x68bc21eb) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  value = (value ^ (value >>> 16)) >>> 0;
  return value / 0x100000000;
}

export function playgroundHostileType(
  seed: number,
  arrivalIndex: number,
): HostileType {
  return hostileDraw(seed, arrivalIndex) < 0.5 ? "scout" : "ahk-mk1";
}

export function selectHostileType(
  config: HostileArrivalConfig,
  seed: number,
  arrivalIndex: number,
): HostileType {
  const total = config.roster.reduce((sum, entry) => sum + entry.weight, 0);
  let choice = hostileDraw(seed, arrivalIndex) * total;
  for (const entry of config.roster) {
    if (choice < entry.weight) return entry.type;
    choice -= entry.weight;
  }
  return config.roster[config.roster.length - 1].type;
}
