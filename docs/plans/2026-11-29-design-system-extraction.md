# Design system extraction

Open planning document, started 29 November 2026. It maps the Design system
move in [Factory Repair, Part Two](../epics/factory-repair-2/work-package.md)
and settles nothing unless a point is marked agreed with a date. The intent is
one reusable visual language and one canonical set of live examples, with
wrong-way imports made visible as errors. This is a source move within one
Astro build, not a redesign, a route rename or a separate deployment.

## Where this started: observed in source

No existing plan covers this extraction. The [tabs brief](2026-11-11-tabs-design-system-brief.md)
is about a shared control; the [ship parts map](2026-11-24-ship-parts-territory.md)
is about artwork and placement. At `5dcd0904`, `packages/` contained only `core`
and `mode-a`. At the inspected `4c483230`, there is already a partial move:

- The [Design system manifest](../../packages/design-system/package.json)
  exports `Logo`, `PageHeader`, `RingSlider` and developer-site links. Other
  inputs and Tray still live in `apps/web/src/components/`. Ship CAD already
  uses the new primitives, but its [route](../../packages/ship-cad/src/route/ship-cad.astro)
  still imports core CSS. Its [integration](../../packages/ship-cad/src/route/integration.mjs)
  calls `injectRoute` for a package-local `.astro` page and is listed in
  [the shell config](../../apps/web/astro.config.mjs). That is source precedent,
  not evidence here of a successful build or of MDX support.
- Core styles (`packages/core/src/lib/styles/`) still hold the canonical
  tokens, shared CSS, self-hosted fonts and their OFL notices. The
  Canvas mirrors (`packages/core/src/lib/ui/`) are exported from core and
  used by [core's World HUD](../../packages/core/src/lib/assets/world-hud.ts)
  and [mode-a's build renderer](../../packages/mode-a/src/lib/build-renderer.ts).
  The Canvas font helper also has a browser font-loading hook. The
  [contract check](../../scripts/check-contracts.mjs) checks type and colour
  parity and the shell's theme colour against those tokens.
- The docs routes (`apps/web/src/pages/lab/ds/`) number 16 including
  `/lab/ds` itself, plus four historical addresses outside that directory:
  `/lab/tokens`, `/lab/typography`, `/lab/surfaces` and `/lab/logomark`.
  `apps/web/src/layouts/DesignSystemLayout.astro`
  composes PageHeader, Tray, shared styles and shell CSS. The
  catalog (`apps/web/src/components/lab/DesignSystemCatalog.astro`) and
  tray draw from the shared [page registry](../../apps/web/src/data/lab-pages.ts).
  The [root spec](../specs/factory/design-system/spec.md) makes these canonical
  documents with real source references and contract anchors, not merely Lab pages.

## Package split: agreed for implementation, 2026-11-29

The designer authorized the two-workspace split for implementation: the runtime
`@void-drift/design-system` and private `@void-drift/design-system-docs`, with
the shell mounting docs and composing its registry outward. Core may use only
the framework-free Canvas API; mode-a may use it directly or through core.
Owner-supplied examples or owner public exports are both permitted, without docs
imports back into `apps/web`. The [Design system](../specs/factory/design-system/spec.md)
and [workspace boundary](../specs/factory/monorepo/spec.md#current-design-system-dependency-boundary)
record the rules. This record of the decision is not a human verification.

### Rationale from the earlier proposal

Keep `@void-drift/design-system` as the reusable library for Svelte primitives,
shared CSS, tokens and fonts with licenses. Give renderers an explicit, plain
TypeScript Canvas entry that has no Svelte, Astro, CSS or demo imports, with
browser font loading kept distinct from the pure role values and font strings.
Mount the executable documentation from a separate workspace unit. That leaves
one direction for the dependencies: the shell mounts docs; docs consume the
library and approved game/Lab exports; core consumes only the Canvas entry;
mode-a continues to use core. Neither the game nor the library depends on docs.

The agreed split supersedes the epic's one-package proposal for this slice. If `core` imports
Canvas from Design system and that same package declares a dependency on
`mode-a` for docs, the manifests form `core → design-system → mode-a → core`
(or `core → design-system → core` for direct core use). A future Lab package
using the primitives could likewise form `lab → design-system → lab`. Separate
entry points can keep the player import graph clean, but cannot remove a
manifest cycle. The current edges are visible in the [core](../../packages/core/package.json),
[mode-a](../../packages/mode-a/package.json) and Design system manifests; the
cycles are risks of the proposed move, not current findings.

Entry-point rules alone would not remove a manifest cycle with direct docs
dependencies. The agreed boundary permits core to use the framework-free Canvas
entry, so a neutral foundations unit or core-side mirror exception is not needed
for this implementation.

## First deliverable: a diagnostic mount and boundary proof

A small built slice would let the designer inspect the package mount and decide
whether it generalises. An existing `.astro` route such as `/lab/ds/slider` and
an interactive MDX page such as `/lab/ds/page-header` exercise distinct paths:
route registration, package-local MDX compilation (or an `.astro` wrapper),
Svelte hydration, and real shared primitives. Linking the slice into the
existing catalog and navigation, with packaged CSS/font loading observable in
the browser, would reveal where the host contract is still implicit. This is
not the epic's complete first move: the rest of the canonical docs, old
sources, style exports and demo dependencies would still need an agreed home.

Useful evidence from a future implementation would be a before/after built
route inventory (including historical URLs and no duplicate route owners),
observed hydration and actual font loads at supported developer widths
(1280 CSS px and up), and the built `/` entry's reachable chunks or module
report showing no docs/demo code. A manifest graph and a known forbidden import
rejected by the package boundary and `pnpm check:repo` would show different
things: public-export resolution versus escapes through relative paths, aliases,
raw imports/globs or cross-owner media URLs. The registry source paths and spec
anchors, Canvas colours/type and theme parity belong in the same evidence.
[Factory verification](../specs/factory/spec.md#verification-matched-to-the-change)
and the [selector](../../scripts/verify-selection.mjs) explain why a green
`pnpm verify:changed` alone isn't build proof. A completed move has distinct
integration evidence from explicit full `pnpm verify`, with the build/browser
results and revision recorded.

## Later: demo ownership and coordinated contracts

| Surface | Observed dependency | Open boundary |
| --- | --- | --- |
| Engines and Weapons | [Engines](../../packages/design-system-docs/src/pages/ds/engines.astro) uses a deep raw SVG glob into `mode-a`; [Weapons](../../packages/design-system-docs/src/pages/ds/weapons.astro) uses deep `?raw` imports. Both demos render the real Hangar [PartDrawing](../../apps/web/src/components/hangar/PartDrawing.svelte). [Parts](../../packages/design-system-docs/src/pages/ds/parts.astro) is prose linking to the family pages. | Public game-owner entry for masters/drawings or a host-supplied demo? [Artwork](../specs/factory/design-system/artwork/spec.md) and [Parts](../specs/game/parts/spec.md) govern the real comparisons; game artwork stays game-owned. |
| Instrument parts | [InstrumentPartsExample](../../apps/web/src/components/lab/InstrumentPartsExample.svelte) composes actual Lab instrument parts and starter data; the [MDX](../../packages/design-system-docs/src/pages/ds/instrument-parts.mdx) hydrates them. | A public Lab example or host supply? Coordinate with the [Lab spec](../specs/lab/spec.md) and [side sheet](../specs/factory/design-system/side-sheet/spec.md) rather than teaching a duplicate fixture. |
| Game field backdrop | The [canonical route](../../packages/design-system-docs/src/pages/ds/game-field-backdrop.astro) mounts the player-facing [backdrop](../../apps/web/src/components/GameFieldBackdrop.svelte), which uses shell-local GameField and game rendering; its [materials loader](../../apps/web/src/lib/assets/rock-planets/authored-materials.ts) references historical study media. | Where can the game expose that same composition, or can the host supply it while its home is open? Coordinate with the epic's game-rendering and study-media decisions and the [backdrop](../specs/factory/design-system/game-field-backdrop/spec.md) and [Game field](../specs/game/render/game-field/spec.md) specs. |

Prefer owner exports or host-supplied live demos, not backwards imports into
`apps/web`, duplicated fixtures in place of contracted examples, or moving game
assets into the UI library. The canonical executable docs would move together
with their layout, styles, catalog and demos where owned; the tray and peer
navigation should still reflect one catalog. The docs-owned registry flows outward through shell composition.
The Design system, [Tray](../specs/factory/design-system/tray/spec.md),
[Page header](../specs/factory/design-system/page-header/spec.md), Lab and
[Studies](../specs/studies/spec.md) contracts intersect there.

The [epics' working arrangement](../epics/README.md) places workspace wiring,
public exports, navigation and boundary checks in shared coordination. Ship CAD
already consumes the package API: CSS and export changes would be synchronised
with that consumer and observed on its mounted route, without changing editor
behaviour. The narrow current boundary now lives alongside the
[historical monorepo spec](../specs/factory/monorepo/spec.md); a complete workspace
spec remains future work. Further touchpoints include feature contracts where ownership or source paths change, and
[ShipCAD](../specs/shipCAD/spec.md) where its shared imports are governed. Keep
`docs/specs/factory/design-system/` canonical for now. The epic's proposed
reparenting to `docs/specs/design-system/` is a separate decision about spec
ownership and inbound links, not a reason to copy the spec tree into the docs
workspace or to move it with the executable pages.
