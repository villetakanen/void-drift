import assert from "node:assert/strict";
import { test } from "node:test";
import {
  forwardLinkFailures,
  reverseLinkFailures,
} from "./design-system-links.mjs";

const pages = [
  {
    id: "actions",
    href: "/lab/ds/actions",
    defines: ["buttons.css", "Group.svelte"],
  },
  { id: "choices", href: "/lab/ds/choices", defines: ["Switch.svelte"] },
];
const actions = [
  "**Contract:** `Group.svelte`, [`buttons.css`](../buttons.css)",
  "**Usage:** [/lab/ds/actions](../packages/design-system-docs/src/content/actions.mdx)",
].join("\n\n");
const check = (text) => reverseLinkFailures("docs/spec.md", text, pages);

test("explicit declarations select their own guide within a shared spec", () => {
  assert.deepEqual(check("## Contract\nSee /lab/ds/choices."), []);
  assert.deepEqual(
    check(
      [
        "## Actions",
        actions,
        "## Choices",
        "**Contract:** `Switch.svelte`",
        "**Usage:** `/lab/ds/choices` · `packages/design-system-docs/src/content/choices.mdx`",
      ].join("\n"),
    ),
    [],
  );
});

test("rejects stale routes, entries, source paths and linked targets", () => {
  for (const [from, to, field] of [
    ["/ds/actions", "/ds/choices", "Usage"],
    ["actions.mdx", "choices.mdx", "Usage"],
    ["Group.svelte", "Switch.svelte", "Contract"],
    ["../buttons.css", "../other.css", "Contract"],
    ["`Group.svelte`, ", "", "Contract"],
  ]) {
    assert.match(
      check(actions.replace(from, to)).join("\n"),
      new RegExp(field),
    );
  }
  for (const line of actions.split("\n\n")) assert.equal(check(line).length, 1);
});

test("unregistered specs still own implemented Contract or Usage targets", () => {
  const orphan = (path) =>
    reverseLinkFailures("docs/spec.md", actions, [], (file) => file === path);
  assert.deepEqual(orphan(undefined), []);
  assert.match(orphan("buttons.css").join("\n"), /stale Usage/);
  assert.match(
    orphan("packages/design-system-docs/src/content/actions.mdx").join("\n"),
    /stale Usage/,
  );
});

test("lookup overrides resolve examples, sections and unique source owners", () => {
  const guide = {
    id: "flight-controls",
    href: "/lab/ds/flight-controls",
    defines: ["packages/design-system/src/DeckFlap.svelte"],
    spec: "docs/specs/design-system/inputs/spec.md#deck-flaps",
  };
  const pads = {
    name: "ThrustPads",
    href: "/lab/controls",
    defines: ["apps/web/src/components/controls/ThrustPads.svelte"],
    spec: "docs/specs/design-system/inputs/spec.md#thrust-pads",
  };
  const validate = (...lookup) => forwardLinkFailures([{ ...guide, lookup }]);
  assert.deepEqual(
    validate(pads, { defines: guide.defines, spec: guide.spec }),
    [],
  );
  assert.match(validate(pads, pads).join("\n"), /already defined/);
  for (const [override, message] of [
    [{ defines: guide.defines }, /already defined/],
    [{ defines: ["missing.svelte"] }, /missing.svelte/],
    [{ href: "/lab/missing" }, /missing example/],
    [{ spec: "docs/specs/missing/spec.md#pads" }, /must name its spec/],
    [{ spec: guide.spec.replace("deck-flaps", "missing") }, /no section/],
  ]) {
    assert.match(validate({ ...pads, ...override }).join("\n"), message);
  }
});
