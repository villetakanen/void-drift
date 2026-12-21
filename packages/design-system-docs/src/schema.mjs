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

const specPath = z.string().regex(/^docs\/specs\/.+\.md#[a-z0-9-]+$/);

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
    lookup: z
      .array(
        z.object({
          name: z.string().trim().min(1),
          tasks: z.array(z.string().trim().min(1)).min(1),
          why: z.string().trim().min(1),
          defines: z.array(z.string().trim().min(1)).min(1),
          href: z.literal("/lab/controls").optional(),
          spec: specPath.optional(),
          alternative: z.string().trim().min(1),
        }),
      )
      .min(1)
      .optional(),
    spec: specPath.optional(),
  })
  .passthrough()
  .refine(
    (page) =>
      page.lookup?.every((entry) =>
        entry.href
          ? Boolean(entry.spec)
          : entry.defines.every((path) => page.defines?.includes(path)),
      ) ?? true,
    {
      path: ["lookup"],
      message: "External lookup paths require an example URL and spec.",
    },
  );

export const designSystemHref = (id) =>
  id === "index" ? "/lab/ds" : `/lab/ds/${id}`;
