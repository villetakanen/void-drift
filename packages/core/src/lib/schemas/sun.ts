import { z } from "zod";

export const SunTypeSchema = z.enum(["O", "B", "A", "F", "G", "K", "M", "D"]);
export type SunType = z.infer<typeof SunTypeSchema>;

export const SunConfigSchema = z.object({
  type: SunTypeSchema,
  size: z.number().int().min(1).max(100),
  radius: z.number().positive(),
  color: z.string(),
  glowColor: z.string(),
  mass: z.number().positive(),
  powerMultiplier: z.number().positive(),
  burnMultiplier: z.number().positive(),
  pulseSpeed: z.number().positive(),
});
export type SunConfig = z.infer<typeof SunConfigSchema>;

/** A centre-distance field: plateau through shoulder, then linear to its edge. */
export const EnergyFieldShape = z
  .object({
    reach: z.number().finite().positive(),
    shoulder: z.number().finite().nonnegative(),
    peak: z.number().finite().nonnegative(),
    outerFraction: z.number().finite().min(0).max(1),
    /** Optional intermediate knot between shoulder and reach, as a fraction of peak. */
    midpoint: z
      .object({
        distance: z.number().finite().nonnegative(),
        fraction: z.number().finite().min(0).max(1),
      })
      .strict()
      .optional(),
  })
  .strict();
export const validFieldReach = (field: {
  shoulder: number;
  reach: number;
  outerFraction?: number;
  midpoint?: { distance: number; fraction: number };
}) =>
  field.shoulder < field.reach &&
  (!field.midpoint ||
    (field.midpoint.distance > field.shoulder &&
      field.midpoint.distance < field.reach &&
      field.midpoint.fraction >= (field.outerFraction ?? 0)));
export const EnergyFieldSchema = EnergyFieldShape.refine(validFieldReach, {
  message: "Field knots must be ordered within reach",
  path: ["shoulder"],
});
export type EnergyField = z.infer<typeof EnergyFieldSchema>;

export const PositionedEnergyFieldSchema = EnergyFieldShape.extend({
  x: z.number().finite(),
  y: z.number().finite(),
})
  .strict()
  .refine(validFieldReach, {
    path: ["shoulder"],
    message: "Field knots must be ordered within reach",
  });
