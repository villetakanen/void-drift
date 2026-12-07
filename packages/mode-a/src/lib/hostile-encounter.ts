import { z } from "zod";
import { GauntletActorIdSchema } from "./schemas/gauntlet";

export const HostileTypeSchema = z.enum(["scout", "ahk-mk1"]);
export type HostileType = z.infer<typeof HostileTypeSchema>;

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

export const HostileArrivalConfigSchema = z
  .object({
    firstArrivalSeconds: z.number().nonnegative().finite(),
    replacementMinSeconds: z.number().nonnegative().finite(),
    replacementMaxSeconds: z.number().nonnegative().finite(),
  })
  .refine(
    (config) => config.replacementMaxSeconds >= config.replacementMinSeconds,
    {
      path: ["replacementMaxSeconds"],
      message: "Maximum must be at least minimum",
    },
  );

// Separate objects let Playground tuning change without affecting ranked rules.
export const RANKED_HOSTILE_ARRIVALS = HostileArrivalConfigSchema.parse({
  firstArrivalSeconds: 45,
  replacementMinSeconds: 45,
  replacementMaxSeconds: 60,
});
export const PLAYGROUND_HOSTILE_ARRIVALS = HostileArrivalConfigSchema.parse({
  firstArrivalSeconds: 45,
  replacementMinSeconds: 45,
  replacementMaxSeconds: 60,
});

/** A separate, indexed random stream: never consumes ranked timing randomness. */
export function playgroundHostileType(
  seed: number,
  arrivalIndex: number,
): HostileType {
  let value =
    (seed ^ Math.imul(arrivalIndex + 1, 0x9e3779b9) ^ 0x68bc21eb) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  value = (value ^ (value >>> 16)) >>> 0;
  return value < 0x80000000 ? "scout" : "ahk-mk1";
}
