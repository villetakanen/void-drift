import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const exceptions = new Set([
  "scripts/release-smoke.mjs",
  "playwright.config.ts",
  "playwright.capture.config.ts",
  "playwright.firebase.config.ts",
]);

function scriptSources(file, source) {
  if (!/\.(?:astro|svelte)$/.test(file)) return [source];
  const scripts = [];
  if (file.endsWith(".astro")) {
    const frontmatter = source.match(/^\uFEFF?---\s*\r?\n([\s\S]*?)^---\s*$/m);
    if (frontmatter) scripts.push(frontmatter[1]);
  }
  for (const match of source.matchAll(
    /<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    scripts.push(match[1]);
  }
  return scripts;
}

function hasImport(file, source) {
  if (!source.includes("@playwright/test")) return false;
  return scriptSources(file, source).some((script) => {
    const kind = /\.[jt]sx$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const tree = ts.createSourceFile(
      file,
      script,
      ts.ScriptTarget.Latest,
      true,
      kind,
    );
    const isTarget = (node) =>
      node &&
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      node.text === "@playwright/test";
    function visit(node) {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        isTarget(node.moduleSpecifier)
      )
        return true;
      if (
        ts.isImportEqualsDeclaration(node) &&
        ts.isExternalModuleReference(node.moduleReference) &&
        isTarget(node.moduleReference.expression)
      )
        return true;
      if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        isTarget(node.argument.literal)
      )
        return true;
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) &&
            node.expression.text === "require")) &&
        isTarget(node.arguments[0])
      )
        return true;
      return ts.forEachChild(node, visit) || false;
    }
    return visit(tree);
  });
}

export function forbiddenPlaywrightImports(
  files,
  read = (file) => readFileSync(file, "utf8"),
) {
  return files.filter(
    (file) =>
      !file.startsWith("tests/") &&
      !exceptions.has(file) &&
      /\.(?:[cm]?[jt]sx?|svelte|astro)$/.test(file) &&
      hasImport(file, read(file)),
  );
}

export function trackedPlaywrightImports() {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => file && existsSync(file));
  return forbiddenPlaywrightImports(files);
}
