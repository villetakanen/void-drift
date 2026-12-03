import { getCollection } from "astro:content";
import { designSystemHref } from "./schema.mjs";

export function groupDesignSystemEntries<
  T extends { id: string; category?: string },
>(entries: T[]) {
  return ["Components", "Game art", "Helpers"]
    .map((label) => ({
      label,
      entries: entries.filter(
        (entry) =>
          entry.id !== "index" && (entry.category ?? "Components") === label,
      ),
    }))
    .filter((group) => group.entries.length > 0);
}

// Server-only projection shared by all discovery surfaces.
export async function readDesignSystemEntries() {
  const entries = await getCollection("designSystem");
  return entries
    .map(({ id, data }) => ({ ...data, id, href: designSystemHref(id) }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}
