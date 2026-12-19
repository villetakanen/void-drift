import { z } from "zod";

/** Validated input for deterministic default gameplay-system generation. */
export const SolarSystemGenerationSchema = z
  .object({
    seed: z.number().int().min(1).max(2147483647),
    centerX: z.number().finite().default(960),
    centerY: z.number().finite().default(540),
    starSelection: z.enum(["seeded", "sirius-b", "yellow"]).default("seeded"),
  })
  .strict();
export type SolarSystemGeneration = z.infer<typeof SolarSystemGenerationSchema>;

/** Validate placement before stock bodies can be replaced or pruned. */
export const StockPlanetPlacementSchema = z.object({
  radius: z.number().finite().positive(),
  orbitRadius: z.number().finite().positive(),
  atmosphere: z.object({ depth: z.number().finite().nonnegative() }).optional(),
});
