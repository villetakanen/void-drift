import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { lookup, readGuides } from "./ds-lookup.mjs";

const guides = readGuides();

for (const [task, name, contract, alternative] of [
  [
    "Choose one zoom level",
    "SegmentedControl",
    "SegmentedControl.svelte",
    "Tabs",
  ],
  [
    "Select a zoom level",
    "SegmentedControl",
    "SegmentedControl.svelte",
    "Tabs",
  ],
  ["Toggle sound", "Switch", "Switch.svelte", "SegmentedControl"],
  ["Turn a setting on or off", "Switch", "Switch.svelte", "SegmentedControl"],
  [
    "Switch between workspaces or views",
    "Tabs",
    "Tabs.svelte",
    "SegmentedControl",
  ],
  [
    "Compare token values in a design system guide",
    "TokenTable",
    "TokenTable.astro",
    "ColorToken",
  ],
  ["Tabs", "Tabs", "Tabs.svelte", "SegmentedControl"],
  ["TokenTable", "TokenTable", "TokenTable.astro", "ColorToken"],
  ["Enable sound", "Switch", "Switch.svelte", "SegmentedControl"],
  ["Change ship workspace", "Tabs", "Tabs.svelte", "SegmentedControl"],
  ["Hold thrust", "ThrustPads", "ThrustPads.svelte", "DeckFlap"],
  ["Shade a hull", "Facet shade ramps", "facet-shade-ramps.css", "tokens"],
  ["Compare DS tokens", "TokenTable", "TokenTable.astro", "ColorToken"],
]) {
  test(task, () => {
    const result = lookup(guides, task);
    assert.equal(result.status, "match");
    const { match } = result;
    assert.equal(match.name, name);
    assert.ok(match.why);
    assert.ok(match.alternative.includes(alternative));
    assert.deepEqual(
      match.defines.map((path) => path.split("/").at(-1)),
      [contract],
    );
    assert.ok(
      match.consumers.includes(name === "TokenTable" ? "docs" : "game"),
    );
    assert.equal(
      match.mdx,
      `packages/design-system-docs/src/content/${match.guideHref.split("/").at(-1)}.mdx`,
    );
    assert.match(match.spec, /^docs\/specs\/.+\.md#.+/);
    if (name === "ThrustPads") {
      assert.equal(match.href, "/lab/controls");
      assert.equal(
        match.spec,
        "docs/specs/design-system/thrust-pads/spec.md#architecture",
      );
    } else assert.equal(match.href, match.guideHref);
  });
}

test("site authors never receive docs-only imports", () => {
  for (const consumer of [undefined, "sites"]) {
    const result = lookup(guides, "Publish a Field Guide table", consumer);
    assert.doesNotMatch(
      JSON.stringify(result),
      /TokenTable|design-system-docs\/src\/components/,
    );
  }
  assert.equal(lookup(guides, "Compare DS tokens", "sites").status, "gap");
});

test("CLI reports a gap and nearby guides without claiming a contract", () => {
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "scripts/ds-lookup.mjs",
        "animate a zoom histogram",
        "--consumer",
        "game",
      ],
      { encoding: "utf8" },
    ),
  );
  assert.equal(result.status, "gap");
  assert.ok(result.reason);
  assert.ok(
    result.related.some((option) => option.name === "SegmentedControl"),
  );
  assert.equal(result.match, undefined);
});

test("new MDX guides are discovered and validated", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ds-lookup-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = pathToFileURL(`${dir}/`);
  const content = join(dir, "packages/design-system-docs/src/content");
  mkdirSync(content, { recursive: true });
  const file = join(content, "fixture.mdx");
  writeFileSync(
    file,
    `---
title: Fixture
purpose: Display orbit history.
source: production
order: 100
consumers: [game]
tasks: [Trace an orbit]
defines: [fixture.css]
spec: "docs/specs/fixture/spec.md#architecture"
---
`,
  );
  assert.equal(
    lookup(readGuides(root), "trace an orbit").match.href,
    "/lab/ds/fixture",
  );
  writeFileSync(file, "---\norder: invalid\n---\n");
  assert.throws(() => readGuides(root), /order/);
});
