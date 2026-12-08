# Move the A/H-K Mk.1 drawing to Core and colour it from the ramps

This walks [the path](../../docs/epics/factory-repair-4/work-package.md#the-path) of Factory Repair 4. The [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) (part 04: "Specs that would change", "Code that would change", "Collateral: where ship drawings live") found it. The study is discovery and defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it and a verified spec disagree the spec stands. It expects a ShipCAD-drafted hull to be drawn in Canvas from its triangles, as the A/H-K Mk.1 is, and found no spec for how a ShipCAD model becomes a game hull.

Today [`ahk-art.ts`](../../packages/mode-a/src/lib/ahk-art.ts) in Mode A is the only game hull made from a ShipCAD export. It scales itself from `FIGHTER.width` and holds a snapshot of ramp values under a comment that says Mode A cannot import the design system. [Core depends on the design system](../../packages/core/package.json), so the comment is out of date. Meshes on the `weapon` colormap use the `weapon` ramp at their stop; meshes on the `ship` colormap use the `adv-mk2` ramp at the stop plus two, capped at 10. The design system's Canvas mirror ([`facet-shades.ts`](../../packages/design-system/src/canvas/facet-shades.ts)) holds only the legacy ramp; the authored ramps are in [`facet-shade-ramps.css`](../../packages/design-system/src/styles/facet-shade-ramps.css). The [ships spec](../../docs/specs/core/ships/spec.md) puts ship definitions in `packages/core/src/ships/` and artwork masters in `packages/core/assets/ships/`, and leaves the internal representation to Core. The [integration guide](../../docs/ShipCAD-model-integration-guide.md) is a checklist; its step 3 names no ShipCAD-drafted hull as an example. Importing an SVG master into Core with `?raw` stops the browser suite from collecting until [task 0004](0004-mode-a-end-to-end-tests.md) lands ([epic](../../docs/epics/factory-repair-4/work-package.md#the-mode-a-journeys)).

## Phase 1: Spec

Each is a decision a spec must state. This ticket decides none of them.

- How a ShipCAD export becomes a game hull, and which spec says so: the ships spec or a child of it.
- The drawing's representation in Core: triangles in TypeScript, as today, or an SVG master in `packages/core/assets/ships/` that the code reads.
- How a hull takes its colours from the design system's ramps in Canvas, including whether the design system provides a Canvas mirror beyond the legacy ramp ([ramps spec](../../docs/specs/design-system/facet-shade-ramps/spec.md)).
- Whether the A/H-K Mk.1 carries its own drawn size instead of deriving it from the Fighter's width. The value does not change.
- What the [A/H-K pilot spec](../../docs/specs/game/enemy-ai/ahk-mk-1/spec.md) links to once the drawing moves.

Acceptance:

- Each decision above is written in a named spec under `docs/specs/`. Decisions that need no spec change are listed in the hand-off with the reason.
- Substantive spec changes went through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.

## Phase 2: Implement

- The A/H-K Mk.1 drawing is exposed from `packages/core/src/ships/`, `packages/mode-a/src/lib/ahk-art.ts` no longer exists, and Mode A draws the A/H-K Mk.1 from the Core drawing.
- The drawing imports nothing from the Fighter. Its size is its own figure.
- The drawing holds no copied ramp values. Each face's colour is a named stop of a design-system ramp, and a unit test beside the drawing fails if a stop's value and the drawn colour differ.
- At the same scale, the A/H-K Mk.1's outline, face colours, drawn size and contact radius are unchanged.
- Step 3 of the [integration guide](../../docs/ShipCAD-model-integration-guide.md) names the A/H-K Mk.1 in Core as the existing example of a ShipCAD-drafted hull. The guide carries a human verification; flag the edit for re-verification.
- If the chosen representation adds a `?raw` import to Core, `pnpm exec playwright test --list` reports no collection error.
- No game behaviour changes. No Mk.2 hull is added.

## Coordination

- [Task 0005](0005-fighter-chassis-definition.md) moves the Fighter's geometry; this task removes the drawing's read of the Fighter's width. Either order works. Do not run both at the same time on `build-renderer.ts`.
- [Task 0004](0004-mode-a-end-to-end-tests.md) must land first if the representation adds a `?raw` import to Core.
