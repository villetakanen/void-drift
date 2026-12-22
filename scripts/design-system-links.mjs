import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const headingSlug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/ +/g, "-");
export function registerGuideSpecs(pages) {
  const registered = new Map();
  for (const page of pages) {
    for (const entry of (page.lookup ?? []).filter(
      (item) => item.href && item.spec,
    )) {
      const spec = entry.spec.split("#")[0];
      const guides = registered.get(spec) ?? [];
      guides.push({ ...entry, id: entry.name, external: true });
      registered.set(spec, guides);
    }
    const overrides = (page.lookup ?? []).filter(
      (entry) => !entry.href && entry.spec,
    );
    const specs = new Set(
      [page.spec, ...overrides.map((entry) => entry.spec)]
        .filter(Boolean)
        .map((spec) => spec.split("#")[0]),
    );
    for (const spec of specs) {
      const defines = page.defines.filter((file) => {
        const owners = overrides.filter((entry) =>
          entry.defines.includes(file),
        );
        return owners.length
          ? owners.some((entry) => entry.spec.split("#")[0] === spec)
          : page.spec?.split("#")[0] === spec;
      });
      const guides = registered.get(spec) ?? [];
      guides.push({ ...page, defines });
      registered.set(spec, guides);
    }
  }
  return registered;
}
export function forwardLinkFailures(pages) {
  const failures = [];
  const definitions = new Map();
  for (const guide of pages) {
    for (const entry of guide.lookup ?? []) {
      if (entry.href && !existsSync(`apps/web/src/pages${entry.href}.astro`))
        failures.push(`${guide.id}.mdx: missing example ${entry.href}`);
    }
  }
  const targets = pages.flatMap((page) => [
    page,
    ...(page.lookup ?? [])
      .filter((entry) => entry.href || entry.spec)
      .map((entry) => ({
        ...entry,
        id: `${page.id}.mdx lookup ${entry.name}`,
        href: entry.href ?? page.href,
        local: !entry.href,
      })),
  ]);
  for (const page of targets) {
    if (!page.local) {
      for (const file of page.defines) {
        const owner = definitions.get(file);
        if (owner)
          failures.push(
            `${page.id}: defines ${file}, already defined by ${owner}`,
          );
        else definitions.set(file, page.id);
      }
    }
    if (page.id === "index" && !page.defines.length && !page.spec) continue;
    if (page.id !== "index" && page.defines.length === 0)
      failures.push(
        `${page.href}: name the shared files it demonstrates in "defines"`,
      );
    for (const file of page.defines)
      if (!existsSync(file))
        failures.push(`${page.href}: defines ${file}, which is missing`);
    if (page.id === "index" && !page.spec) continue;
    const [specFile, section] = (page.spec ?? "").split("#");
    if (!specFile || !existsSync(specFile)) {
      failures.push(`${page.href}: "spec" must name its spec`);
    } else if (
      !readFileSync(specFile, "utf8")
        .split("\n")
        .some(
          (line) =>
            /^#+ /.test(line) &&
            headingSlug(line.replace(/^#+ /, "")) === section,
        )
    ) {
      failures.push(`${page.href}: ${specFile} has no section "${section}"`);
    }
  }
  return failures;
}

export function reverseLinkFailures(spec, text, pages, exists = existsSync) {
  const failures = [];
  const target = (path) =>
    relative(process.cwd(), resolve(dirname(spec), path));
  // Several guides can cite different headings in the same spec. Only
  // explicit Contract and Usage declarations identify a guide here.
  const declarations = [
    ...text.matchAll(/^\*\*(Contract|Usage):\*\* *(.*)$/gm),
  ];
  while (declarations.length) {
    const contract =
      declarations[0][1] === "Contract" ? declarations.shift()[2] : "";
    if (declarations[0]?.[1] !== "Usage") {
      failures.push(`${spec}: missing Usage after Contract ${contract}`);
      continue;
    }
    const usage = declarations.shift()[2].trim();
    const link = usage.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    const paths = usage.match(/^`([^`]+)` · `([^`]+)`$/);
    const route = link?.[1] ?? paths?.[1];
    const entry = link ? target(link[2]) : paths?.[2];
    const files = [...contract.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    if (!pages.length && !files.some(exists) && !(entry && exists(entry)))
      continue;
    const page = pages.find((candidate) => candidate.href === route);
    if (
      !page ||
      entry !==
        (page.external
          ? `apps/web/src/pages${page.href}.astro`
          : `packages/design-system-docs/src/content/${page.id}.mdx`)
    ) {
      failures.push(
        `${spec}: stale Usage ${usage}, expected a guide citing this spec (${pages.map((p) => p.href).join(", ")})`,
      );
      continue;
    }
    for (const [, file, href] of contract.matchAll(/\[`([^`]+)`\]\(([^)]+)\)/g))
      if (target(href) !== file)
        failures.push(`${spec}: Contract link for ${file} points to ${href}`);
    if (
      !contract ||
      files.length !== page.defines.length ||
      page.defines.some((file) => !files.includes(file))
    )
      failures.push(
        `${spec}: Contract ${contract} must match ${page.id}.mdx defines (${page.defines.join(", ")})`,
      );
  }
  return failures;
}
