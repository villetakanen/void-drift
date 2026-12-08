# Put the Advance Fighter Mk.2 hull drawing in Core

This walks [the path](../../docs/epics/factory-repair-4/work-package.md#the-path) of Factory Repair 4. The [Advance Fighter Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) (sections 01 "The draft", 02.1, 02.3, 02.8 and part 04 "Code that would change") found it. The study is discovery and defines nothing: the specs decide, its figures and proposals are inputs to the spec discussion, and where it and a verified spec disagree the spec stands.

The study recorded:

- 02.3 selected the first ShipCAD draft, exported as [`01-shipcad-draft.svg`](../../apps/web/public/studies/advance-fighter-mk2-2026-12-07/01-shipcad-draft.svg).
- 02.1: the draft's rear flaps begin later than the Fighter's. It left open whether the fold should also meet the wing edge 2.6 units further forward.
- 01: one starboard stern face is exported near-black, `oklch(5% 0.015 304)`. Two tail spikes reach behind the trailing edge. The hull carries one raster stamp, an orange "2". The draft has about 40 triangles against the [ship-drawing guide's](../../docs/ship-drawing.md) 6 to 12 planes.
- 02.8: every hull face is a stop of the `adv-mk2` ramp and the centre body uses the `weapon` ramp.
- 02.1 says the corrections belong in ShipCAD.

Designer direction, 8 December 2026, supersedes the study on that point: ShipCAD's light direction and the face shades derived from it do not work reliably, so nothing is corrected in ShipCAD. A face that exports too dark is corrected by hand in the game drawing, by giving it another stop of the same facet ramp. The Hunter-Killer study did this for the A/H-K Mk.1: [02.1](../../apps/web/src/content/lab/studies/hunter-killer-2026-12-06.mdx) moved the hull two stops lighter and the dark meshes three darker, and 02.5 returned the dark meshes to the `weapon` ramp at the draft's stops. The A/H-K Mk.1 drawing is now [`ahk-mk1.ts`](../../packages/core/src/ships/ahk-mk1.ts) in Core; its faces name a ramp and a stop.

The study's Mk.2 art is study code: `MK2_ART` in [`mk2-experiment.ts`](../../apps/web/src/components/studies/advance-fighter-mk2-2026-12-07/mk2-experiment.ts) is metadata for an SVG image, not triangles. Study code is never promoted without planning, spec, architectural review and explicit instruction. The module is reference, not source to move. The [ships spec](../../docs/specs/core/ships/spec.md) says artwork does not define a playable build.

## Phase 1: Spec

Each is a decision a spec must state. This ticket decides none of them except the designer direction above.

- Which draft is the Mk.2: the first draft as selected in 02.3, and whether its rear flap line is corrected by hand to the Fighter's line (02.1 records the uncertainty).
- Which faces are re-stopped by hand and to which stop of their ramp, starting with the near-black stern face. The designer chooses by eye; the spec records the result, not ShipCAD's derived shade.
- Whether the tail spikes are part of the drawing.
- How many planes the drawing has at flight scale, against the ship-drawing guide.
- That the raster stamp is not drawn. Lettering and the chrome ramp are a later task.
- Whether the drawing follows the representation [ticket 0007](0007-ahk-drawing-in-core.md) settles for a ShipCAD-drafted hull, without a new decision.

Acceptance:

- Each decision above is written in a named spec under `docs/specs/`. Decisions that need no spec change are listed in the hand-off with the reason.
- Substantive spec changes went through the `spec-writer` agent.
- Each revised spec carries a human `verified` entry dated after its revision before Phase 2 starts.
- `pnpm check:specs` passes.

## Phase 2: Implement

- Core exposes a named Mk.2 hull drawing from `packages/core/src/ships/`, in the representation ticket 0007 established.
- Every face's colour is a named stop of a design-system ramp. No face holds a colour literal, and none uses a ShipCAD-exported shade that the spec re-stopped. A unit test beside the drawing fails if a stop's value and the drawn colour differ.
- Each hand correction in the drawing matches a line in the spec: face, ramp and stop.
- The drawing carries its own size. It imports nothing from the Fighter Mk.1 or from the study folder.
- A Lab or design-system page shows the drawing at flight scale beside the Mk.1 Fighter, for the designer to judge.
- No ship in the game uses the drawing. No game behaviour changes. No lettering is drawn.

## Coordination

- Runs after [0007](0007-ahk-drawing-in-core.md), which settles how a ShipCAD-drafted hull is represented and coloured in Core.
- Independent of [0011](0011-advance-visor-mk2-master.md); the two can run in parallel.
- [0010](0010-field-the-mk2-as-preview.md) fits this drawing to a ship.
