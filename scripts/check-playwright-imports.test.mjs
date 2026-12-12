import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { forbiddenPlaywrightImports } from "./check-playwright-imports.mjs";

test("tracked raw Playwright imports are restricted to legacy tooling", () => {
  const files = {
    "packages/mode-a/src/example.ts":
      'import { test } from "@playwright/test";',
    "apps/web/src/example.ts": 'const pw = await import("@playwright/test");',
    "scripts/other.cjs": 'const pw = require("@playwright/test");',
    "tests/browser/example.ts": 'import "@playwright/test";',
    "scripts/release-smoke.mjs": 'import "@playwright/test";',
    "playwright.config.ts": 'import "@playwright/test";',
    "playwright.capture.config.ts": 'import "@playwright/test";',
    "playwright.firebase.config.ts": 'import "@playwright/test";',
    "playwright.other.config.ts": 'export { test } from "@playwright/test";',
    "apps/web/src/multiline.ts":
      'import /* comment */ {\n test\n} from /* comment */ "@playwright/test";',
    "scripts/side-effect.mjs": 'import /* comment */ "@playwright/test";',
    "scripts/dynamic.mjs":
      'import /* comment */ ( /* comment */ "@playwright/test")',
    "scripts/require.cjs": 'require( // comment\n "@playwright/test")',
    "apps/web/src/type.ts": 'import type { Test } from "@playwright/test";',
    "scripts/equals.ts": 'import pw = require("@playwright/test");',
    "scripts/import-type.ts": 'type Test = import("@playwright/test").Test;',
    "apps/web/src/page.astro": '---\nimport "@playwright/test";\n---\n<div />',
    "apps/web/src/component.svelte":
      '<script lang="ts">import "@playwright/test";</script>',
    "apps/web/src/client.astro": '<script>import("@playwright/test")</script>',
    "apps/web/src/safe.ts": 'import { test } from "vitest";',
    "scripts/text.mjs": `const example = 'import "@playwright/test";'; // require("@playwright/test")\n/* export * from "@playwright/test" */`,
    "apps/web/src/safe.astro": '<div>import "@playwright/test"</div>',
    "apps/web/src/safe.svelte": '<p>import "@playwright/test"</p>',
  };
  assert.deepEqual(
    forbiddenPlaywrightImports(Object.keys(files), (file) => files[file]),
    [
      "packages/mode-a/src/example.ts",
      "apps/web/src/example.ts",
      "scripts/other.cjs",
      "playwright.other.config.ts",
      "apps/web/src/multiline.ts",
      "scripts/side-effect.mjs",
      "scripts/dynamic.mjs",
      "scripts/require.cjs",
      "apps/web/src/type.ts",
      "scripts/equals.ts",
      "scripts/import-type.ts",
      "apps/web/src/page.astro",
      "apps/web/src/component.svelte",
      "apps/web/src/client.astro",
    ],
  );
});

test("Git-discovered bad imports make the check fail", () => {
  const root = mkdtempSync(join(tmpdir(), "playwright-imports-"));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
  );
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, env, encoding: "utf8" });
  git("init", "-q");
  const moduleUrl = new URL("./check-playwright-imports.mjs", import.meta.url)
    .href;
  const runCheck = () =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
      import assert from "node:assert/strict";
      import { trackedPlaywrightImports } from ${JSON.stringify(moduleUrl)};
      const bad = trackedPlaywrightImports();
      console.log(JSON.stringify(bad));
      assert.equal(bad.length, 0);
    `,
      ],
      {
        cwd: root,
        env,
        encoding: "utf8",
      },
    );

  try {
    mkdirSync(join(root, "scripts"));
    mkdirSync(join(root, "apps/web/src"), { recursive: true });
    for (const unit of [
      "design-system",
      "design-system-docs",
      "core",
      "mode-a",
    ]) {
      mkdirSync(join(root, `packages/${unit}`), { recursive: true });
      writeFileSync(
        join(root, `packages/${unit}/package.json`),
        JSON.stringify({ name: unit, exports: {} }),
      );
    }
    writeFileSync(
      join(root, "scripts/check-playwright-imports.test.mjs"),
      `const example = 'import "@playwright/test";';`,
    );
    writeFileSync(
      join(root, "apps/web/src/bad.ts"),
      'import "@playwright/test";',
    );
    git(
      "add",
      "scripts/check-playwright-imports.test.mjs",
      "apps/web/src/bad.ts",
    );
    writeFileSync(
      join(root, "scripts/untracked.mjs"),
      'import "@playwright/test";',
    );
    const bad = runCheck();
    assert.equal(bad.status, 1, bad.stderr);
    assert.deepEqual(JSON.parse(bad.stdout), ["apps/web/src/bad.ts"]);
    const contracts = spawnSync(
      process.execPath,
      [new URL("./check-contracts.mjs", import.meta.url).pathname],
      {
        cwd: root,
        env,
        encoding: "utf8",
      },
    );
    assert.notEqual(contracts.status, 0);
    assert.match(
      contracts.stderr,
      /FAIL: apps\/web\/src\/bad\.ts imports @playwright\/test/,
    );

    writeFileSync(join(root, "apps/web/src/bad.ts"), 'import "vitest";');
    const clean = runCheck();
    assert.equal(clean.status, 0, clean.stderr);
    assert.deepEqual(JSON.parse(clean.stdout), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
