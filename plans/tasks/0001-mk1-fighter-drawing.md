# Give the Mk.1 Fighter drawing a home in Core

Use the Mk.1 as the first component to follow the [Factory Repair 4 ownership path](../../docs/epics/factory-repair-4/work-package.md#the-path). Review and verify the revised specs before moving the drawing. The [Mk.2 study](../../apps/web/src/content/lab/studies/advance-fighter-mk2-2026-12-07.mdx) identifies four ships that borrow the Mk.1 facet colours.

## Acceptance

- The [Ships spec](../../docs/specs/core/ships/spec.md#architecture) states shared ship rules and records Core’s ownership of shared ship code and ship artwork masters, not a ship roster or tuning sheet. [Gauntlet](../../docs/specs/game/gauntlet/spec.md) and [Playground Survival](../../docs/specs/game/survival/spec.md) retain their A/H-K encounter rules. The [A/H-K pilot spec](../../docs/specs/game/enemy-ai/ahk-mk-1/spec.md) preserves its enemy-only role and links to the production build and artwork instead of repeating their configuration. The cleanup changes no game behaviour.
- Core exposes the named Mk.1 drawing from `packages/core/src/ships`. Mode A uses it to draw the playable Fighter.
- Restore the original Inkscape draft at `public/fighter.svg` without changing it. Create a separate standalone master at `packages/core/assets/ships/fighter.svg` from the Core Mk.1 TypeScript drawing; the master matches that drawing’s outline and colours and does not embed the draft.
- The cockpit catalogue sources each visor from its standalone design-system cockpit master. The `aegis-advance-mk2` entry in the [cockpit catalogue spec](../../docs/specs/design-system/cockpits/spec.md) identifies the [Advance Mk.2 cockpit master](../../packages/design-system/src/cockpits/aegis-advance-mk2.svg) as the source of its outline. The catalogue builds and displays the same visors without depending on either Fighter SVG.
- Fighter, Wasp, Scout, Cruiser and Fiddler obtain their existing facet colours from the same [design-system ramp](../../docs/specs/design-system/facet-shade-ramps/spec.md). None takes its colours from another ship's drawing.
- At the same scale and fitting, all five ships retain their outlines and colours. The Fighter retains its mount positions, flight tuning and collision radius.
