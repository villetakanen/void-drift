import assert from "node:assert/strict";
import { test } from "node:test";
import {
  forwardLinkFailures,
  registerGuideSpecs,
  reverseLinkFailures,
} from "./design-system-links.mjs";

test("local spec overrides register only their files with the shared guide", () => {
  const page = {
    id: "choices",
    href: "/lab/ds/choices",
    defines: ["Segmented.svelte", "Switch.svelte"],
    spec: "docs/segmented.md#architecture",
    lookup: [
      { defines: ["Switch.svelte"], spec: "docs/switch.md#architecture" },
      {
        href: "/lab/controls",
        defines: ["External.svelte"],
        spec: "docs/external.md#architecture",
      },
    ],
  };
  const registered = registerGuideSpecs([page]);
  assert.deepEqual(
    [...registered.keys()],
    ["docs/external.md", "docs/segmented.md", "docs/switch.md"],
  );
  const external =
    "**Contract:** [`External.svelte`](../External.svelte)\n\n**Usage:** [/lab/controls](../apps/web/src/pages/lab/controls.astro)";
  assert.deepEqual(
    reverseLinkFailures(
      "docs/external.md",
      external,
      registered.get("docs/external.md"),
    ),
    [],
  );
  assert.match(
    reverseLinkFailures(
      "docs/external.md",
      external.replace("../External.svelte", "../Wrong.svelte"),
      registered.get("docs/external.md"),
    ).join("\n"),
    /Contract/,
  );
  assert.match(
    reverseLinkFailures(
      "docs/external.md",
      external.replace("controls.astro", "other.astro"),
      registered.get("docs/external.md"),
    ).join("\n"),
    /Usage/,
  );
  for (const [spec, file, wrong] of [
    ["docs/segmented.md", "Segmented.svelte", "Switch.svelte"],
    ["docs/switch.md", "Switch.svelte", "Segmented.svelte"],
  ]) {
    const declaration = `**Contract:** \`${file}\`\n\n**Usage:** \`/lab/ds/choices\` · \`packages/design-system-docs/src/content/choices.mdx\``;
    assert.deepEqual(
      reverseLinkFailures(spec, declaration, registered.get(spec)),
      [],
    );
    assert.match(
      reverseLinkFailures(
        spec,
        declaration.replace(file, wrong),
        registered.get(spec),
      ).join("\n"),
      /Contract/,
    );
  }
});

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
    spec: "docs/specs/design-system/deck-flaps/spec.md#architecture",
  };
  const pads = {
    name: "ThrustPads",
    href: "/lab/controls",
    defines: ["apps/web/src/components/controls/ThrustPads.svelte"],
    spec: "docs/specs/design-system/thrust-pads/spec.md#architecture",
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
    [{ spec: guide.spec.replace("architecture", "missing") }, /no section/],
  ]) {
    assert.match(validate({ ...pads, ...override }).join("\n"), message);
  }
});
