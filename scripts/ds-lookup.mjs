import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import {
  designSystemEntrySchema,
  designSystemHref,
} from "../packages/design-system-docs/src/schema.mjs";

const requireFromWeb = createRequire(
  new URL("../apps/web/package.json", import.meta.url),
);
const { parseFrontmatter } = await import(
  requireFromWeb.resolve("@astrojs/markdown-remark")
);
const content = "packages/design-system-docs/src/content";

export function readGuides(root = new URL("../", import.meta.url)) {
  return readdirSync(new URL(content, root))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => {
      const mdx = `${content}/${file}`;
      const { frontmatter } = parseFrontmatter(
        readFileSync(new URL(mdx, root), "utf8"),
      );
      const id = file.slice(0, -4);
      return {
        ...designSystemEntrySchema.parse(frontmatter),
        id,
        mdx,
        href: designSystemHref(id),
      };
    });
}

function words(text) {
  return new Set(
    text
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter(
        (word) =>
          ![
            "a",
            "an",
            "the",
            "i",
            "to",
            "want",
            "how",
            "do",
            "can",
            "please",
            "for",
            "my",
          ].includes(word),
      ),
  );
}

function score(query, phrase) {
  const tokens = words(phrase);
  const hits = query.intersection(tokens).size;
  return hits ? (2 * hits) / (query.size + tokens.size) : 0;
}

export function lookup(guides, task, consumer) {
  const query = words(task);
  const audience =
    consumer ?? (/\bfield guide\b/i.test(task) ? "sites" : undefined);
  const candidates = guides
    .flatMap((page) => {
      const { consumers, href, mdx, spec, source } = page;
      if (!consumers || (audience && !consumers.includes(audience))) return [];
      const definitions = [...(page.lookup ?? [])];
      const remaining = page.tasks?.filter(
        (task) => !definitions.some((item) => item.tasks.includes(task)),
      );
      if (remaining?.length || !definitions.length)
        definitions.push({
          name: page.title,
          tasks: remaining ?? [],
          why: page.purpose,
          defines: page.defines,
          alternative:
            page.related
              ?.map(({ id, when }) => `${when} ${designSystemHref(id)}`)
              .join(". ") || null,
        });
      return definitions.map(({ tasks, ...definition }) => ({
        match: {
          consumers,
          href,
          guideHref: href,
          mdx,
          spec,
          source,
          ...definition,
        },
        rank: Math.max(
          ...[definition.name, ...tasks].map((phrase) => score(query, phrase)),
        ),
      }));
    })
    .sort((a, b) => b.rank - a.rank);
  const [best, second] = candidates;
  if (best?.rank >= 0.7 && best.rank !== second?.rank)
    return { status: "match", match: best.match };
  return {
    status: "gap",
    reason:
      "No single documented definition fits this task and consumer. Review related guides before extending the design system.",
    related: candidates
      .filter((item) => item.rank > 0)
      .slice(0, 3)
      .map(({ match: { name, href, why } }) => ({ name, href, why })),
    catalogue: designSystemHref("index"),
  };
}

if (import.meta.main) {
  const {
    values: { consumer },
    positionals,
  } = parseArgs({
    options: { consumer: { type: "string" } },
    allowPositionals: true,
  });
  if (
    !positionals.join(" ").trim() ||
    (consumer !== undefined && !["game", "sites", "docs"].includes(consumer))
  ) {
    console.error(
      "Usage: node scripts/ds-lookup.mjs <task> [--consumer game|sites|docs]",
    );
    process.exitCode = 1;
  } else
    console.log(
      JSON.stringify(
        lookup(readGuides(), positionals.join(" "), consumer),
        null,
        2,
      ),
    );
}
