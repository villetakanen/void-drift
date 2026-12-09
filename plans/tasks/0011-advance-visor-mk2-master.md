# Give Core the Advance visor Mk.2 master and draw it in flight

This walks [the path](../../docs/epics/factory-repair-4/work-package.md#the-path) of Factory Repair 4 for the second visor, repeating [task 0002](0002-aegis-visor-master.md). The [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) (part 04: the cockpit catalogue and `cockpit-material.ts` rows, and "Cockpits are drawn twice") found it. The study is discovery and defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it and a verified spec disagree the spec stands.

Today the Mk.1 visor master is in Core at [`aegis.svg`](../../packages/core/assets/ships/aegis.svg), read by [`aegis-visor.ts`](../../packages/core/src/ships/aegis-visor.ts). It feeds ShipCAD's cockpit stamp and, through the Fighter drawing, the in-flight Canvas visor. The Mk.2 master is still in the design system at [`aegis-advance-mk2.svg`](../../packages/design-system/src/cockpits/aegis-advance-mk2.svg), read in [`cockpits/index.ts`](../../packages/design-system/src/cockpits/index.ts). The game has no Canvas drawing of it: [`cockpit-material.ts`](../../packages/mode-a/src/lib/cockpit-material.ts) draws the Fighter's glass from the Mk.1 outline only. The reader accepts only a closed polygon of absolute `M`/`L` commands and throws on other path syntax. The Mk.2 outline is not one: it is a relative `c`/`l`/`z` path with two cubic curves, repeated in its clip path and its stroke, and `cockpits/index.ts` samples it for the footprint with its own parser. The [cockpit catalogue spec](../../docs/specs/design-system/cockpits/spec.md) says catalogue availability does not assign the Mk.2 to a ship. The [ships spec](../../docs/specs/core/ships/spec.md) puts artwork masters in `packages/core/assets/ships/`. Importing a second SVG into Core with `?raw` meets the browser-suite collection failure until [task 0004](0004-mode-a-end-to-end-tests.md) lands ([epic](../../docs/epics/factory-repair-4/work-package.md#the-mode-a-journeys)).

## Phase 1: Spec

Each is a decision a spec must state. This ticket decides none of them.

- Whether the Mk.2 visor master moves to `packages/core/assets/ships/` as the Mk.1's did, and what the cockpit catalogue spec says about where each visor's master is.
- What form the master's outline takes so Canvas can draw it, given that its authored path is curved rather than the closed M/L polygon the Mk.1 reader accepts.
- How the in-flight glass treatment applies to a second outline: whether the Mk.2 uses the Mk.1's material treatment.
- The visor's displayed name. The catalogue calls the first one "Advance visor Mk.1" and the second "Aegis/Advance Mk.2". Ids keep `aegis`, because saved ShipCAD models store the cockpit id.

Acceptance:

- Each decision above is written in a named spec under `docs/specs/`. Decisions that need no spec change are listed in the hand-off with the reason.
- Substantive spec changes went through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.

## Phase 2: Implement

- The Mk.2 visor has one authored SVG under `packages/core/assets/ships/`, and the design system's copy no longer exists. The catalogue displays the same visor as before.
- A saved ShipCAD model using the id `aegis-advance-mk2` still resolves the visor at the same position, scale and orientation.
- Core exposes the Mk.2 outline from `packages/core/src/ships/`, and Mode A can draw the Mk.2 visor in Canvas from it. A unit test draws it. No game ship uses it yet.
- A temporary outline edit to the Core master appears in both the ShipCAD stamp and the Canvas visor through the normal build.
- The Mk.1 visor and every existing ship's cockpit are unchanged. No game behaviour changes.
- `pnpm exec playwright test --list` reports no collection error.

## Coordination

- [Task 0004](0004-mode-a-end-to-end-tests.md) must land first: a second `?raw` import in Core meets the same collection failure.
- [Task 0009](0009-mk2-hull-drawing-in-core.md) fits this visor to the playable preview. Spec decisions and chassis work can proceed independently; wiring the visor into the preview needs this task.
