import { z } from "astro/zod";

export const designSystemCategories = [
  "Foundations",
  "Game · Game interface",
  "Game · Flight interface",
  "Game · Game art",
  "Sites · Editorial",
  "Sites · Workbench",
  "Internals",
];

export const designSystemEntrySchema = z
  .object({
    title: z.string().trim().min(1),
    purpose: z.string().trim().min(1),
    source: z.enum(["production", "record"]),
    order: z.number().int().nonnegative(),
    category: z.enum(designSystemCategories).optional(),
    tasks: z.array(z.string().trim().min(1)).min(1).optional(),
    consumers: z
      .array(z.enum(["game", "sites", "docs"]))
      .min(1)
      .optional(),
    related: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          when: z.string().trim().min(1),
        }),
      )
      .optional(),
    defines: z.array(z.string().trim().min(1)).optional(),
    spec: z
      .string()
      .regex(/^docs\/specs\/.+\.md#[a-z0-9-]+$/)
      .optional(),
  })
  .passthrough();

export const designSystemHref = (id) =>
  id === "index" ? "/lab/ds" : `/lab/ds/${id}`;
