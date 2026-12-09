import { z } from "astro/zod";

export const designSystemEntrySchema = z
  .object({
    title: z.string().trim().min(1),
    purpose: z.string().trim().min(1),
    source: z.enum(["production", "record"]),
    order: z.number().int().nonnegative(),
    category: z.enum(["Components", "Game art", "Helpers"]).optional(),
    defines: z.array(z.string().trim().min(1)).optional(),
    spec: z
      .string()
      .regex(/^docs\/specs\/.+\.md#[a-z0-9-]+$/)
      .optional(),
  })
  .passthrough();

export const designSystemHref = (id) =>
  id === "index" ? "/lab/ds" : `/lab/ds/${id}`;
