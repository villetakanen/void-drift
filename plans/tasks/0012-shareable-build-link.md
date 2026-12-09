# Open and share a build by Hangar link

The Hangar address carries the build, so copying the browser's URL shares it and opening it loads it. An example, not a fixed format:

```text
/hangar?ship=fighter-mk2&parts=plasma,plasma,battery,-,coil,ion,ion&playground=on
```

Today [`hangar.astro`](../../apps/web/src/pages/hangar.astro) mounts [`ShipBuilder.svelte`](../../apps/web/src/components/ShipBuilder.svelte) client-side and ignores the query. The [ship setup store](../../apps/web/src/lib/stores/ship-setup.ts) holds one fitting per chassis, the active chassis and the Playground setting. [`fittedParts`](../../packages/mode-a/src/lib/schemas/loadout.ts) already flattens a build to one part per mount, side then hull then aft. Three human-verified specs forbid what this task adds: [Hangar](../../docs/specs/game/hangar/spec.md) ("No link or query chooses a ship"), [Active ship](../../docs/specs/game/active-ship/spec.md) (links and queries rule, single writer, A3) and [Playground](../../docs/specs/game/experimental/spec.md) ("Nothing else changes the setting"). The work follows [the path](../../docs/epics/factory-repair-4/work-package.md#the-path) of Factory Repair 4.

## Phase 1: Spec

Direction from the designer, 2026-12-09. The specs state it; this list is the input.

- **The link is a ship and an ordered list of parts.** Entry *n* goes to mount *n* in the order `fittedParts` uses. The link names no slots. An empty mount has a marker.
- **If able.** A part its mount does not accept is dropped. A required engine mount keeps a valid engine. A side engine pair is one choice: the first entry wins.
- **Settings are not part of a build.** The link carries neither stabilizers nor linked engines. The recipient's own settings for that ship apply. A high score keeps recording both, as it does now.
- **Opening a link overrides local.** It replaces the recipient's fitting on that chassis and makes that ship active. Other ships' fittings are untouched.
- **Playground.** A link can turn Playground On. A link without it leaves the recipient's setting unchanged; no link turns it Off.
- **Sharing is the browser's.** The Hangar address follows the build and the Playground setting as the player edits. There is no Share control.
- **A link that does not parse** opens the Hangar on the recipient's own active ship. The spec states whether a notice appears.

Open for the spec to settle: the parameter names and the empty marker; whether a format version is carried; whether an unknown ship id ignores the whole link.

Acceptance:

- Hangar, Active ship and Playground state the behaviour above with no rule left that contradicts it, and the link format has one governing home that links to its Zod schema.
- The Hangar spec has scenarios for opening a link, an entry that does not fit, an unparseable link, a link with Playground On, and the address following an edit.
- Substantive spec changes went through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` reports no new finding.

## Phase 2: Implement

- `packages/mode-a` exports a Zod schema that parses the query into a ship, a positional part list and the Playground flag, a function that applies the list to that chassis and returns a fitting `LoadoutSchema` accepts, and a function that encodes a fitting and setting back to a query. No link parsing lives in `apps/web`.
- Unit tests beside the code cover: every catalog chassis round-trips its starter fitting; an empty mount keeps its position; an unaccepted part is dropped and the rest stay in place; a required engine is never empty; differing side engines resolve to the first; malformed input parses to nothing without throwing.
- Opening `/hangar` with a valid query shows that ship in that fitting, and after a reload of plain `/hangar` it is still the active ship in that fitting.
- Opening a link for one chassis leaves another chassis's stored fitting, and the stored stabilizer and linked-engine values for the linked chassis, unchanged.
- A link with Playground On opens with Playground On; the same link without it leaves a stored Off as Off.
- After a fitting, ship or Playground change in the Hangar, the address encodes the current build, and opening that address in a fresh browser context shows the same ship and parts. Editing adds no browser history entries.
- An unparseable query opens the Hangar on the stored active ship with storage unchanged.
- `/settings?from=hangar` and Return to Hangar behave as before.
- Each Phase 1 scenario has an end-to-end test in [`packages/mode-a/tests/e2e`](../../packages/mode-a/tests/e2e/hangar.spec.ts) named after it.
- No dependency is added. `pnpm lint` and `pnpm verify:changed` pass.

## Out of scope

- Moving `ShipBuilder` or the ship setup store into Mode A.
- Removing `stabilizers` and `linkedEngines` from `LoadoutSchema`.
- Link previews, short links, and opening a build from a leaderboard row.
- `CHALLENGE` and `firestore.rules`.
