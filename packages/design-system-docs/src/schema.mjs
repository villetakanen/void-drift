import { z } from "astro/zod";

export const designSystemEntrySchema = z
  .object({
    title: z.string().trim().min(1),
    purpose: z.string().trim().min(1),
    source: z.enum(["production", "record"]),
    order: z.number().int().nonnegative(),
    category: z.never().optional(),
    defines: z.array(z.string().trim().min(1)).optional(),
    spec: z.never().optional(),
    specs: z
      .array(z.string().regex(/^docs\/specs\/.+\.md#[a-z0-9-]+$/))
      .min(1)
      .optional(),
  })
  .passthrough();

export const designSystemSubjects = {
  foundations: "Foundations",
  "game-interface": "Game interface",
  "game-art": "Game art",
  "tools-and-publications": "Tools and publications",
  documentation: "Documentation",
};

export const designSystemIdSchema = z.union([
  z.literal("index"),
  z.string().refine((id) => {
    const [subject, guide, ...rest] = id.split("/");
    return (
      Object.hasOwn(designSystemSubjects, subject) &&
      rest.length === 0 &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(guide ?? "")
    );
  }, "Expected a subject/guide ID"),
]);

export const designSystemHref = (id) =>
  id === "index" ? "/lab/ds" : `/lab/ds/${id}`;
