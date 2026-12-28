import { getCollection } from "astro:content";
import { designSystemHref, designSystemSubjects } from "./schema.mjs";

export function groupDesignSystemEntries<T extends { id: string }>(
  entries: T[],
) {
  return Object.entries(designSystemSubjects)
    .map(([subject, label]) => ({
      label,
      entries: entries.filter((entry) => entry.id.startsWith(`${subject}/`)),
    }))
    .filter((group) => group.entries.length > 0);
}

// Server-only projection shared by all discovery surfaces.
export async function readDesignSystemEntries() {
  const entries = await getCollection("designSystem");
  const sorted = entries
    .map(({ id, data }) => ({ ...data, id, href: designSystemHref(id) }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return [
    ...sorted.filter((entry) => entry.id === "index"),
    ...groupDesignSystemEntries(sorted).flatMap((group) => group.entries),
  ];
}
