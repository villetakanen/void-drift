import { defineCollection } from "astro:content";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "astro/loaders";
import { designSystemEntrySchema } from "./schema.mjs";

export const designSystemCollection = defineCollection({
  loader: glob({
    base: fileURLToPath(new URL("./content/", import.meta.url)),
    pattern: "*.mdx",
    generateId: ({ entry }) => basename(entry, ".mdx"),
  }),
  schema: designSystemEntrySchema,
});
