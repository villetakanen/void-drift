import { z } from "zod";

const Chapters = z.array(
  z
    .object({
      label: z.string().trim().min(1),
      articles: z.array(z.string().min(1)),
    })
    .strict(),
);

export function articleGroups(
  entries: readonly { data: { slug: string; title: string } }[],
  config: unknown,
) {
  const chapters = Chapters.parse(config);
  const remaining = new Map(entries.map(({ data }) => [data.slug, data.title]));
  const groups = chapters.map(({ label, articles }) => ({
    label,
    links: articles.map((slug) => {
      const title = remaining.get(slug);
      if (!title)
        throw new Error(
          `Unknown or repeated article "${slug}" in chapters.json`,
        );
      remaining.delete(slug);
      return { href: `/field-guide/${slug}`, label: title };
    }),
  }));
  if (remaining.size)
    throw new Error(
      `Missing from chapters.json: ${[...remaining.keys()].join(", ")}`,
    );
  return groups.filter(({ links }) => links.length > 0);
}
