import { defineCollection } from "astro:content";
import { fileURLToPath } from "node:url";
import { glob } from "astro/loaders";
import { designSystemEntrySchema, designSystemIdSchema } from "./schema.mjs";

export const designSystemCollection = defineCollection({
  loader: glob({
    base: fileURLToPath(new URL("./content/", import.meta.url)),
    pattern: "**/*.mdx",
    generateId: ({ entry }) => designSystemIdSchema.parse(entry.slice(0, -4)),
  }),
  schema: designSystemEntrySchema,
});
