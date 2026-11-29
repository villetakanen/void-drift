---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-11-29T10:30:24Z"
verified: []
---

# Complete the Design System content collection migration

**Epic blocker — open.** [Factory Repair, Part Two](work-package.md) must not advance until this collateral task is resolved. The designer did not accept the Design System package move as complete: the files moved, but the move to an Astro content collection was not delivered. The extraction in `a72439e2` and its closeout in `9bb7152a` do not satisfy the epic's package-move criterion.

## Evidence

- The epic's [mount architecture](work-package.md#how-a-package-is-mounted) calls for a content-owning package to export its Astro collection and schema for the shell to register.
- [`apps/web/src/content.config.ts`](../../../apps/web/src/content.config.ts) registers Field Guide and Studies, but no Design System collection.
- [`catalog.ts`](../../../packages/design-system-docs/src/catalog.ts) supplies the Design System overview and sidebar, while [`integration.mjs`](../../../packages/design-system-docs/src/integration.mjs) separately enumerates Astro and MDX routes. Working routes don't prove a collection-backed move; adding a page still requires maintaining both lists.
- The [Design System spec](../../specs/factory/design-system/spec.md#architecture) names a registry without requiring a collection behind it, and the [Tray spec](../../specs/factory/design-system/tray/spec.md#architecture) names the current static catalog. The specs need to state the intended architecture before implementation.

## Mitigation and exit gate

- Amend the Design System and Tray contracts to record collection ownership and discovery, and the route correction below, before implementation. `@void-drift/design-system-docs` owns one schema-backed Astro collection of MDX documentation entries with working live examples; the shell registers the package export. Standalone `.astro` Design System documentation pages are deprecated, not an ongoing publishing path. This does not deprecate the Astro shell, collection, or components. The runtime component library stays separate and does not depend on docs. Tray remains a renderer of host-supplied links.
- Complete the migration so published MDX collection entries drive the canonical routes, overview and sidebar, with no separately maintained inventory of the same pages for routing. Convert standalone documentation pages and their live examples to MDX entries. Retain the documentation for `/lab/tokens`, `/lab/typography`, `/lab/surfaces` and `/lab/logomark` under the canonical `/lab/ds` namespace; those historical URLs are current bugs, not compatibility promises. Do not retain the old routes or add redirects. Preserve other existing destinations and avoid broadening the migration's scope.
- Before resuming the epic, verify that a new MDX entry publishes at its canonical URL and appears in the overview and sidebar from the collection without a second list edit. Check converted live examples work and hydrate, canonical destinations are present, and all four legacy URLs are unsupported with no redirects. Check the package boundary in a build and confirm no scope broadening. Record the evidence on this task; a green route list alone is not closure.
