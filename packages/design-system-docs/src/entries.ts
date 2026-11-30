import { getCollection } from "astro:content";
import { designSystemHref } from "./schema.mjs";

// Server-only projection shared by all discovery surfaces.
export async function readDesignSystemEntries() {
  const entries = await getCollection("designSystem");
  return entries
    .map(({ id, data }) => ({ ...data, id, href: designSystemHref(id) }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}
