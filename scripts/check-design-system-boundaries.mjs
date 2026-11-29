import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

// Include untracked source, but never generated output or installed dependencies.
const files = execFileSync(
  "git",
  [
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
    "packages",
    "apps",
  ],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(
    (file) =>
      file &&
      existsSync(file) &&
      !/(?:^|\/)(?:node_modules|dist|build|\.astro|coverage)\//.test(file),
  );
const units = ["design-system", "design-system-docs", "core", "mode-a"];
const failures = [];
const owner = (file) =>
  units.find((unit) => file.startsWith(`packages/${unit}/`)) ??
  (file.startsWith("apps/web/") ? "shell" : null);
const ds = "@void-drift/design-system";
const docs = "@void-drift/design-system-docs";
const core = "@void-drift/core";
const mode = "@void-drift/mode-a";
const gameExports = new Map(
  ["core", "mode-a"].map((unit) => {
    const manifest = JSON.parse(
      readFileSync(`packages/${unit}/package.json`, "utf8"),
    );
    return [manifest.name, Object.keys(manifest.exports ?? {})];
  }),
);
const isPublicGameExport = (spec) =>
  [...gameExports].some(([name, exports]) => {
    if (spec !== name && !spec.startsWith(`${name}/`)) return false;
    const subpath = spec === name ? "." : `.${spec.slice(name.length)}`;
    return exports.some((entry) => {
      if (!entry.includes("*")) return entry === subpath;
      const [prefix, suffix] = entry.split("*");
      return (
        subpath.startsWith(prefix) &&
        subpath.endsWith(suffix) &&
        subpath.length >= prefix.length + suffix.length
      );
    });
  });

for (const unit of units) {
  const manifest = JSON.parse(
    readFileSync(`packages/${unit}/package.json`, "utf8"),
  );
  const deps = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  });
  for (const dep of deps) {
    if (
      (unit === "design-system" && [docs, core, mode].includes(dep)) ||
      (["core", "mode-a"].includes(unit) && dep === docs) ||
      (unit === "design-system-docs" && dep === "web")
    ) {
      failures.push(
        `packages/${unit}/package.json: forbidden dependency ${dep}`,
      );
    }
  }
}

for (const file of files.filter((name) =>
  /\.(?:[cm]?[jt]sx?|svelte|astro|mdx|css)$/.test(name),
)) {
  const unit = owner(file);
  const text = readFileSync(file, "utf8");
  if (
    file.startsWith("packages/design-system/src/canvas/") &&
    !file.endsWith("/load-fonts.ts")
  ) {
    for (const match of text.matchAll(
      /(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g,
    )) {
      if (!match[1].startsWith("."))
        failures.push(
          `${file}: ${match[1]}: pure Canvas cannot import external modules`,
        );
    }
  }
  // Inspect literal specifiers including dynamic imports, CSS URLs and Vite raw/globs.
  // Relative path literals are checked even when used outside import syntax.
  for (const match of text.matchAll(
    /["'`]((?:\.{1,2}\/|@void-drift\/|@ds-host\/|@ds-docs\/)[^"'`\s]*)["'`]/g,
  )) {
    const spec = match[1].split(/[?#]/)[0];
    const target = spec.startsWith(".")
      ? relative(process.cwd(), resolve(dirname(file), spec))
      : "";
    const targetOwner = owner(target);
    const isDocs =
      spec === docs ||
      spec.startsWith(`${docs}/`) ||
      spec.startsWith("@ds-docs/") ||
      targetOwner === "design-system-docs";
    const isRuntime =
      spec === ds ||
      spec.startsWith(`${ds}/`) ||
      targetOwner === "design-system";
    const isGame =
      [core, mode].some(
        (name) => spec === name || spec.startsWith(`${name}/`),
      ) || ["core", "mode-a"].includes(targetOwner);
    let reason = "";
    if (spec.startsWith("@ds-host/") && unit !== "design-system-docs")
      reason = "@ds-host is docs-only";
    if (
      unit === "design-system" &&
      (isDocs || isGame || targetOwner === "shell")
    )
      reason = "runtime cannot depend on game, docs or shell";
    if (unit === "design-system-docs" && targetOwner === "shell")
      reason = "docs cannot import shell";
    if (
      unit === "design-system-docs" &&
      isGame &&
      (spec.startsWith(".") || !isPublicGameExport(spec))
    )
      reason = "docs may consume game only through public package exports";
    if (["core", "mode-a"].includes(unit) && isDocs)
      reason = "game cannot depend on docs";
    if (unit === "core" && isRuntime && spec !== `${ds}/canvas`)
      reason = "core may import only the public pure Canvas entry";
    if (
      isDocs &&
      unit !== "design-system-docs" &&
      file !== "apps/web/src/content.config.ts" &&
      file !== "apps/web/src/pages/lab/index.astro" &&
      !(file === "apps/web/astro.config.mjs" && spec === `${docs}/astro`)
    )
      reason =
        "only collection registration, the Lab index and integration config may import docs";
    if (
      file.startsWith("packages/design-system/src/canvas/") &&
      !file.endsWith("/load-fonts.ts") &&
      (spec.startsWith("@") ||
        !target.startsWith("packages/design-system/src/canvas/") ||
        target.includes("load-fonts"))
    )
      reason = "pure Canvas must depend only on pure Canvas files";
    if (reason) failures.push(`${file}: ${spec}: ${reason}`);
  }
}
for (const failure of failures) console.error(`FAIL: ${failure}`);
assert.equal(
  failures.length,
  0,
  "Design-system dependency boundary violations",
);
console.log(
  `Design-system boundaries: checked ${files.length} source and manifest paths.`,
);
