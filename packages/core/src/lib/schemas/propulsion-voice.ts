import { z } from "zod";

/** Physical device identity is stable within a ship fitting, not globally unique. */
export const PropulsionOutletSchema = z
  .object({
    id: z.string().min(1),
    family: z.enum(["ion", "other"]),
    /** Ion strength relative to a Light ion; zero for other families. */
    strength: z.number().finite().nonnegative(),
    /** Fraction of this device's nominal output delivered during this interval. */
    load: z.number().finite().nonnegative(),
  })
  .strict();
export type PropulsionOutlet = Readonly<z.infer<typeof PropulsionOutletSchema>>;

/** One completed, non-overlapping simulation interval, in seconds. */
export const PropulsionIntervalSchema = z
  .object({
    start: z.number().finite().nonnegative(),
    duration: z.number().finite().positive(),
    outlets: z.array(PropulsionOutletSchema),
  })
  .strict();
export type PropulsionInterval = Readonly<{
  start: number;
  duration: number;
  outlets: readonly PropulsionOutlet[];
}>;
