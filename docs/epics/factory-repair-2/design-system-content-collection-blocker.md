---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T10:30:24Z"
verified: []
---

# Complete the Design System content collection migration

**Collateral blocker resolved (2026-11-29).** The Design System content collection cutover met the exit gate below. This record covers the cutover only; the later release gate is recorded in [0.7.6](../../releases/0.7.6.md).

Previously, the designer did not accept the Design System package move as complete: the files moved, but the move to an Astro content collection was not delivered. The extraction in `a72439e2` and its closeout in `9bb7152a` did not satisfy the epic's package-move criterion.

## Evidence — pre-cutover

The following observations record the state before the content collection cutover; they are not a current-state assessment.

- Factory Repair, Part Two called for a content-owning package to export its Astro collection and schema for the shell to register. The cutover now supplies that export to the [shell collection config](../../../apps/web/src/content.config.ts).
- [`apps/web/src/content.config.ts`](../../../apps/web/src/content.config.ts) registers Field Guide and Studies, but no Design System collection.
- The former `packages/design-system-docs/src/catalog.ts` supplied the Design System overview and sidebar, while [`integration.mjs`](../../../packages/design-system-docs/src/integration.mjs) separately enumerated Astro and MDX routes. Working routes did not prove a collection-backed move; adding a page required maintaining both lists.
- The [Design System spec](../../specs/design-system/spec.md#architecture) then named a registry without requiring a collection behind it, and the [Tray spec](../../specs/design-system/tray/spec.md#architecture) named the static catalog. The specs needed to state the intended architecture before implementation.

## Mitigation and exit gate

- Amend the Design System and Tray contracts to record collection ownership and discovery, and the route correction below, before implementation. `@void-drift/design-system-docs` owns one schema-backed Astro collection of MDX documentation entries with working live examples; the shell registers the package export. Standalone `.astro` Design System documentation pages are deprecated, not an ongoing publishing path. This does not deprecate the Astro shell, collection, or components. The runtime component library stays separate and does not depend on docs. Tray remains a renderer of host-supplied links.
- Complete the migration so published MDX collection entries drive the canonical routes, overview and sidebar, with no separately maintained inventory of the same pages for routing. Convert standalone documentation pages and their live examples to MDX entries. Retain the documentation for `/lab/tokens`, `/lab/typography`, `/lab/surfaces` and `/lab/logomark` under the canonical `/lab/ds` namespace; those historical URLs are current bugs, not compatibility promises. Do not retain the old routes or add redirects. Preserve other existing destinations and avoid broadening the migration's scope.
- Before resuming the epic, verify that a new MDX entry publishes at its canonical URL and appears in the overview and sidebar from the collection without a second list edit. Check converted live examples work and hydrate, canonical destinations are present, and all four legacy URLs are unsupported with no redirects. Check the package boundary in a build and confirm no scope broadening. Record the evidence on this task; a green route list alone is not closure.

## Cutover and exit evidence

Evidence supplied for the uncommitted cutover on base HEAD `bd1f136f`; browser checks used Chromium at 1440×900, not a recorded human browser check.

- Before and after: 21 canonical Design System pages and 132 production site build pages. All canonical destinations returned 200 with a single document and rail. The four historical paths returned 404 without redirects.
- One disposable MDX entry was temporarily added and then removed. It independently appeared and disappeared at its route, in the overview, Design System tray and Lab index, without extra list edits; surviving entries retained their relative order. Isolated builds counted 132/133/132 pages.
- Checked Choices selection and Slider keyboard operation; Typography's `client:only` Canvas and B612 Mono/Noto Sans; host engines, weapons, backdrop and instrument parts; and the existing Page header native MDX. Lab retains its own rail; Studies and ShipCAD peer navigation was checked.
- The instrumented built player graph contained 2 script roots, 24 chunks and 300 module IDs, with no Design System docs or Lab demo IDs. Nine docs chunks served as a positive control. Worker code was checked separately, without captured module IDs. The dependency check passed.
- Production build, `pnpm check:repo`, `pnpm lint` after temporary configuration cleanup, `pnpm check:types`, 518 unit tests and a separate 34-test Chromium offline suite passed. The offline suite included the release journey; a temporary same configuration plus `--ignore-lock` avoided the Astro shared dev lock. No permanent tests were added.

### Verification limitations

Full `pnpm verify` was not green. Its initial lint failure involved a concurrent temporary configuration and lint passed separately after cleanup; the browser dev lock was worked around only for the separate offline browser suite. Firebase rules failed with a `doc()` invalid-argument on unchanged inputs, and backend competition was not completed. Broad spec-directory lint reported two Artwork/Choices findings; they are not claimed as proven baseline failures. The ignored local report at `artifacts/verification/2026-11-29T13-24-30.496Z-tRccA8/report.json` records the full run; temporary logs are not durable evidence.
