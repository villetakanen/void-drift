import "./check-design-system-boundaries.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, relative, resolve } from "node:path";
import {
  designSystemEntrySchema,
  designSystemHref,
} from "../packages/design-system-docs/src/schema.mjs";
import { trackedPlaywrightImports } from "./check-playwright-imports.mjs";

const playwrightImports = trackedPlaywrightImports();
for (const file of playwrightImports)
  console.error(
    `FAIL: ${file} imports @playwright/test outside the legacy exceptions`,
  );
assert.equal(
  playwrightImports.length,
  0,
  "Raw Playwright imports are restricted to legacy tooling",
);
console.log("Tracked Playwright imports are confined to legacy tooling.");

// Scope and size limits on context documents warn; they never fail the gate.
const warnings = [];
const warn = (message) => {
  warnings.push(message);
  console.warn(`WARNING: ${message}`);
};

const instructions = readFileSync("AGENTS.md", "utf8");
const lineCount = instructions.trimEnd().split("\n").length;
if (lineCount >= 80) {
  warn(`AGENTS.md has ${lineCount} lines; keep it below 80.`);
}
for (const match of instructions.matchAll(/`((?:docs|\.agents)\/[^`]+)`/g)) {
  assert(existsSync(match[1]), `Missing agent context: ${match[1]}`);
}
console.log(
  `Agent entry point: ${lineCount} lines; all context links resolve.`,
);

// Check links in tracked Markdown, except draft planning files. Plans can
// refer to work that has not landed; links from other docs still have to resolve.
// Links into ignored local evidence (artifacts/) may also be absent elsewhere.
const markdownFiles = execFileSync(
  "git",
  ["ls-files", "-z", "--", "*.md", ":!plans/**", ":!**/node_modules/**"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((file) => file && existsSync(file));
const brokenLinks = [];
for (const file of markdownFiles) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    const target = match[1];
    if (/^(?:[a-z]+:|\/)/i.test(target)) continue;
    const path = relative(process.cwd(), resolve(dirname(file), target));
    if (path.startsWith("artifacts/") || existsSync(path)) continue;
    brokenLinks.push(`${file}: link target missing: ${target}`);
  }
}
console.log(
  `Markdown links: ${markdownFiles.length} files; ${brokenLinks.length} missing target(s).`,
);
for (const miss of brokenLinks) console.error(`FAIL: ${miss}`);
assert.equal(
  brokenLinks.length,
  0,
  `${brokenLinks.length} Markdown link target(s) missing`,
);

// docs/DESIGN.md holds experience principles, art direction and brand only.
const design = readFileSync("docs/DESIGN.md", "utf8");
const designLines = design.trimEnd().split("\n");
if (designLines.length > 200) {
  warn(
    `docs/DESIGN.md has ${designLines.length} lines; above 200, consider splitting brand out.`,
  );
}
const designChecks = [
  [
    /^#{1,6} .*(\b\d+\.\d+(\.\d+)?\b|\b\d{4}-\d{2}-\d{2}\b)/,
    "version or date in a heading (records belong in feature specs)",
  ],
  [/\/lab\/studies\//, "link to a study (studies are history)"],
  [
    /\b(?:packages|apps|scripts|tests)\/|\.(?:ts|js|mjs|svelte|astro|css)\b/,
    "source path (values and rules belong in specs or code)",
  ],
];
designLines.forEach((line, index) => {
  for (const [pattern, reason] of designChecks) {
    if (pattern.test(line)) {
      warn(`docs/DESIGN.md:${index + 1}: ${reason}.`);
    }
  }
});
console.log(
  `docs/DESIGN.md: ${designLines.length} lines; ${warnings.length} context warning(s).`,
);

// Canvas cannot read CSS custom properties; its type families mirror the tokens.
const tokens = readFileSync(
  "packages/design-system/src/styles/tokens.css",
  "utf8",
);
const canvasTypes = readFileSync(
  "packages/design-system/src/canvas/typography.ts",
  "utf8",
);
for (const [role, constant] of [
  ["ui", "FONT_FAMILY_UI"],
  ["prose", "FONT_FAMILY_PROSE"],
]) {
  const css = tokens
    .match(new RegExp(`--font-family-${role}:([^;]+);`))?.[1]
    ?.replace(/\s+/g, " ")
    .trim();
  const ts = canvasTypes.match(
    new RegExp(`${constant}\\s*=\\s*'([^']+)'`),
  )?.[1];
  assert(css, `Missing CSS token --font-family-${role}`);
  assert.equal(ts, css, `${constant} must equal --font-family-${role}`);
}
console.log("Canvas type families match the CSS role tokens.");

// Canvas colours mirror the CSS colour roles; aliases resolve through var().
const canvasColors = readFileSync(
  "packages/design-system/src/canvas/colors.ts",
  "utf8",
);
const resolveToken = (name, seen = []) => {
  assert(!seen.includes(name), `Circular colour token ${name}`);
  const value = tokens
    .match(new RegExp(`${name}:([^;]+);`))?.[1]
    ?.replace(/\s+/g, " ")
    .trim();
  assert(value, `Missing CSS token ${name}`);
  const alias = value.match(/^var\((--[a-z0-9-]+)\)$/)?.[1];
  return alias ? resolveToken(alias, [...seen, name]) : value;
};
const pairs = [
  ...canvasColors.matchAll(/^[ \t]+(\w+): "(--color-[a-z0-9-]+)",$/gm),
];
assert(pairs.length > 0, "colors.ts must name the token behind each colour");
for (const [, key, token] of pairs) {
  const ts = canvasColors.match(
    new RegExp(`^[ \\t]+${key}: "([^"]+)",$`, "m"),
  )?.[1];
  assert.equal(ts, resolveToken(token), `COLOR.${key} must equal ${token}`);
}
console.log(`Canvas colours match ${pairs.length} CSS colour roles.`);

// The browser chrome colour is a literal; it must stay the void page colour.
const layout = readFileSync("apps/web/src/layouts/Layout.astro", "utf8");
assert.equal(
  layout.match(/name="theme-color" content="([^"]+)"/)?.[1],
  "#050510",
  "theme-color must be #050510, the sRGB form of --color-void",
);
assert.equal(
  resolveToken("--color-void"),
  "lch(1.57% 4.76 285.25)",
  "--color-void changed: update theme-color in Layout.astro to match",
);
console.log("theme-color matches --color-void.");

// The Lab has no game modes: nothing in it imports the flight shell, the
// Hangar, the title screen or score submission.
const labFiles = [
  ...execFileSync(
    "git",
    [
      "ls-files",
      "-z",
      "--others",
      "--cached",
      "--exclude-standard",
      "--",
      "apps/web/src/pages/lab",
      "apps/web/src/components/lab",
      "apps/web/src/components/studies",
    ],
    { encoding: "utf8" },
  ).split("\0"),
  ...execFileSync(
    "git",
    [
      "ls-files",
      "-z",
      "--others",
      "--cached",
      "--exclude-standard",
      "--",
      "apps/web/src/content/lab/studies",
    ],
    { encoding: "utf8" },
  ).split("\0"),
].filter((file) => file && existsSync(file));
const gameModeImport =
  /^import\b[^;]*\b(?:FlightDeck|ShipBuilder|TitleScreen|GameWrapper|submitHighScore)\b[^;]*;/m;
const labGameModes = labFiles.filter((file) =>
  gameModeImport.test(readFileSync(file, "utf8")),
);
for (const file of labGameModes)
  console.error(`FAIL: ${file} imports a game mode`);
assert.equal(labGameModes.length, 0, "Lab files must not import a game mode");
console.log(`Lab: ${labFiles.length} files; none imports a game mode.`);

// Inspect the same frontmatter and schema as the collection, not a second catalog.
const contentDir = "packages/design-system-docs/src/content";
const requireFromWeb = createRequire(
  new URL("../apps/web/package.json", import.meta.url),
);
const { parseFrontmatter } = await import(
  requireFromWeb.resolve("@astrojs/markdown-remark")
);
const designSystemFailures = [];
const designSystemPages = [];
for (const entry of readdirSync(contentDir, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".mdx")) {
    designSystemFailures.push(
      `${contentDir}/${entry.name}: expected a flat MDX entry`,
    );
    continue;
  }
  const id = entry.name.slice(0, -4);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    designSystemFailures.push(`${entry.name}: invalid routable id`);
    continue;
  }
  try {
    const { frontmatter } = parseFrontmatter(
      readFileSync(`${contentDir}/${entry.name}`, "utf8"),
    );
    const data = designSystemEntrySchema.parse(frontmatter);
    designSystemPages.push({
      ...data,
      id,
      href: designSystemHref(id),
      defines: data.defines ?? [],
    });
  } catch (error) {
    designSystemFailures.push(
      `${entry.name}: invalid frontmatter: ${error.message}`,
    );
  }
}
for (const id of ["index", "tokens", "typography", "surfaces", "logomark"]) {
  if (!designSystemPages.some((page) => page.id === id))
    designSystemFailures.push(
      `Missing canonical design-system entry ${id}.mdx`,
    );
}
const ids = new Set();
const hrefs = new Set();
const orders = new Set();
const definitions = new Map();
for (const page of designSystemPages) {
  if (ids.has(page.id) || hrefs.has(page.href))
    designSystemFailures.push(
      `${page.id}: duplicate id or destination ${page.href}`,
    );
  if (orders.has(page.order))
    designSystemFailures.push(`${page.id}: duplicate order ${page.order}`);
  ids.add(page.id);
  hrefs.add(page.href);
  orders.add(page.order);
  const expected = page.id === "index" ? "/lab/ds" : `/lab/ds/${page.id}`;
  if (page.href !== expected)
    designSystemFailures.push(`${page.id}: expected destination ${expected}`);
  if (page.id !== "index") {
    for (const field of ["category", "tasks", "consumers"])
      if (!page[field])
        designSystemFailures.push(
          `${page.id}.mdx: missing "${field}" metadata`,
        );
  }
  for (const file of page.defines) {
    const owner = definitions.get(file);
    if (owner)
      designSystemFailures.push(
        `${page.id}.mdx: defines ${file}, already defined by ${owner}.mdx`,
      );
    else definitions.set(file, page.id);
  }
}
for (const page of designSystemPages)
  for (const { id } of page.related ?? [])
    if (!ids.has(id))
      designSystemFailures.push(
        `${page.id}.mdx: related entry "${id}" does not exist`,
      );

const headingSlug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/ +/g, "-");
for (const page of designSystemPages) {
  if (page.id === "index" && !page.defines.length && !page.spec) continue;
  if (page.id !== "index" && page.defines.length === 0)
    designSystemFailures.push(
      `${page.href}: name the shared files it demonstrates in "defines"`,
    );
  for (const file of page.defines)
    if (!existsSync(file))
      designSystemFailures.push(
        `${page.href}: defines ${file}, which is missing`,
      );
  if (page.id === "index" && !page.spec) continue;
  const [specFile, section] = (page.spec ?? "").split("#");
  if (!specFile || !existsSync(specFile)) {
    designSystemFailures.push(`${page.href}: "spec" must name its spec`);
  } else if (
    !readFileSync(specFile, "utf8")
      .split("\n")
      .some(
        (line) =>
          /^#+ /.test(line) &&
          headingSlug(line.replace(/^#+ /, "")) === section,
      )
  ) {
    designSystemFailures.push(
      `${page.href}: ${specFile} has no section "${section}"`,
    );
  }
}
const demonstrated = new Set(designSystemPages.flatMap((page) => page.defines));
const sharedParts = execFileSync(
  "git",
  [
    "ls-files",
    "-z",
    "--others",
    "--cached",
    "--exclude-standard",
    "--",
    "packages/design-system/src/*.svelte",
    "packages/design-system/src/styles/*.css",
  ],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((file) => file && existsSync(file));
for (const file of sharedParts)
  if (!demonstrated.has(file))
    designSystemFailures.push(
      `${file} is a shared part with no design-system page: add one at /lab/ds/<name> or name the file in an existing page's "defines"`,
    );
for (const failure of designSystemFailures) console.error(`FAIL: ${failure}`);
assert.equal(
  designSystemFailures.length,
  0,
  "The design system's Lab pages do not match its shared parts",
);
console.log(
  `Design system: ${designSystemPages.length} collection entries cover ${sharedParts.length} shared parts.`,
);
