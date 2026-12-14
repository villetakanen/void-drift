import { z } from "zod";

/** Positions are ship-local (+x forward); angles are radians. */
export const PhysicalMountSchema = z.object({
  id: z.string().min(1),
  position: z.tuple([z.number().finite(), z.number().finite()]).readonly(),
  angle: z.number().finite(),
  accepts: z
    .array(z.enum(["engine", "weapon", "support"]))
    .nonempty()
    .readonly(),
  required: z.boolean(),
  layer: z.enum(["above", "beneath"]),
});
export const ShipCommandsSchema = z.object({
  engine: z.literal("both"),
  turn: z.literal("exclusive"),
});
export type PhysicalMount = z.infer<typeof PhysicalMountSchema>;
export type ShipCommands = z.infer<typeof ShipCommandsSchema>;
