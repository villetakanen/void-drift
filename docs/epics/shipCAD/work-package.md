---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-11-29T03:17:51Z"
verified: []
---

# Epic: Ship CAD

Active work package. A slower-running feature epic that continues past the week
of 2026-11-30 to 2026-12-04. Runs beside
Factory Repair, Part Two for the initial package mount, which shipped in
[0.7.6](../../releases/0.7.6.md).

## Verification state

Nothing in this document has been verified by a human. Its sources stand as
follows:

| Source | State |
| --- | --- |
| [ShipCAD root spec](../../specs/shipCAD/spec.md) | The authority for this epic. Checked by `human:ville-takanen` on 2026-11-27, then amended on 2026-11-29 to move the route into the package. The amended text has no human check yet. |
| [Design draft](README.md) with its [lighting](02-lighting-and-colormaps.md) and [workspace and SVG](03-svg-and-agent-brief.md) parts | Unverified drafts of 2026-11-27, written before the root spec. Design input only. |
| [UI direction](04-ui-direction.md) with its [mockups](04-ui-direction-mockups.html) | Unverified proposal of 2026-11-29 for a CAD-style interface. Design input only; the direction is not chosen. |
| Implementation | None. Read at `91e532e4` on 2026-11-29: there is no `packages/ship-cad`, no `/lab/ship-cad` route and no ShipCAD test. |
| The week's scope below | Proposal by the generating agent. |

## Goal

Build Ship CAD as a distinct application for authoring, inspecting and handing
off low-poly ship hull artwork, with its implementation in its own package,
`packages/ship-cad`, as far as practical.

This epic does not need to finish Ship CAD next week. The designer set the
week's criterion on 2026-11-29: a Ship CAD proof of concept has shipped, built
on the package-and-mount model that Factory Repair establishes.

## Where the draft and the spec differ

The spec holds wherever they differ. The draft needs these corrections before it
guides code:

| Draft | Spec |
| --- | --- |
| "A Lab sub-app" | A sibling app of the Lab. It shares the `/lab/` prefix and uses neither the Lab layout nor the game shell. |
| `packages/ship-cad` depends on `@void-drift/core` | The package reads production references from `@void-drift/mode-a` and composes the Design system through a shared UI boundary. Adding Design system code to `core` is ruled out. |
| One `src/lib/` tree | `src/editor/` for the Svelte editor and `src/lib/` for plain TypeScript CAD logic that imports neither Svelte nor Astro. |
| "Uncommitted epic draft" | The draft is committed. |

### Route ownership amendment

The designer directed on 2026-11-29 that all four developer applications are
mounted from their own packages, with no application source in `apps/web`, and
agreed to amend the spec accordingly. The spec previously placed the route at
`apps/web/src/pages/lab/ship-cad.astro`. It now says that the package exports an
Astro integration that injects `/lab/ship-cad` from `packages/ship-cad/src/route/`
and that `apps/web` holds no ShipCAD source, following the
[package mount](../../../packages/ship-cad/src/route/integration.mjs).
The amended text awaits a human check.

The draft also settles things the spec leaves open: eleven shade steps, the
light vector and height bias, three LCH colormap tables, the object stack, the
SVG metadata shape, and the contents of the integration brief. The spec says
only that ShipCAD shades faces automatically and exchanges a self-contained SVG
master and a Markdown brief. These are proposals until child specs carry them.

## Scope

### In scope for the epic

Everything the root spec's seven scenarios describe: authoring a layered,
mirrored hull over a sketch; placing production cockpits; inspecting at native
and flight scale beside the fleet; resuming from browser-local storage;
exporting and reimporting an SVG master; rejecting a bad import; and exporting
the integration brief.

### Out of scope for the epic

- Standalone parts and weapons, loadout fitting and flight tuning.
- Any runtime import of ShipCAD code or colormaps by the game.
- Registering a playable ship. Integration stays a reviewed source change.
- A separate deployment.
- Viewports narrower than 1280 CSS px.

### Proposed scope for the week

In order. Each increment is complete and integrable on its own.

1. **Child specs.** Split the root spec's detailed behaviour into child specs
   for hull geometry and mirroring, shading and colormaps, and file exchange,
   using the write-spec skill. Decide each draft proposal as the spec is
   written. No code precedes the spec that governs it.
2. **Package and route.** `packages/ship-cad` exists as `@void-drift/ship-cad`
   with a public editor entry point; `/lab/ship-cad` mounts it and shows an
   empty workspace. The workspace wiring lands through the integration checkout
   on [day one](../README.md#day-one). As the smallest developer application,
   ShipCAD is the first to prove the mount mechanism for the other three.
3. **CAD logic.** In `src/lib/`, in plain TypeScript with Zod schemas first: the
   hull document, vertex and triangle operations, mirroring across the
   centreline, bounds, and shading into discrete colormap steps. Covered by unit
   tests. This needs neither the Design system nor the editor.
4. **File exchange (stretch).** SVG master export and import with Zod-validated
   metadata, redrawn from state, with the rejection case.
5. **First editor slice (stretch).** Draw a hull document in the viewport,
   select and move vertices, change height. Starts only after the Design system
   boundary has landed.

The proof of concept is increment 2 with enough of increment 3 behind it to
show a hull on screen: one path from a hull document, through the CAD logic, to
something drawn at `/lab/ship-cad`. Which hull behaviour it shows is this
epic's choice. Everything else here, and cockpits, fleet comparison, the sketch
underlay, autosave and the integration brief, follows in later weeks.

## Acceptance criteria

### For the week

One criterion: **a Ship CAD proof of concept has shipped using the model.**
That is met when all of these hold on the integration branch:

- `/lab/ship-cad` loads in the built site without page errors and shows a hull
  drawn from a hull document.
- The route is injected by the package's own integration. Every ShipCAD source
  file is in `packages/ship-cad`; `apps/web` holds only the dependency and the
  integration entry.
- The package imports nothing from `apps/web`, and no game route or package
  imports `@void-drift/ship-cad`.
- The behaviour shown has a spec, written before the code.
- The checks pass, and existing routes and the `fires-in-the-sky` ruleset are
  unchanged.

"Shipped" means present in the built site on the integration branch, not
released to production (designer, 2026-11-29).

Carried by the epic rather than the week: `src/lib` free of Svelte and Astro
imports, an automated isolation check in `pnpm check:repo`, Zod schemas before
their consumers, and tests for each behaviour.

### For the epic

The seven scenarios of the root spec hold in the built site, and its four
constraints (SVG import, portability, runtime isolation and UI dependencies)
are met. Human judgement of the editor's feel and of the artwork it produces is
separate from these checks and is not recorded as a gate.

## Dependencies

- **Design system package** from Factory Repair: needed by increment 5 and by
  every later editor increment. Increments 1 to 4 do not need it.
- **Production references in `@void-drift/mode-a`:** `BUILD_FLIGHT_SCALE`, the
  fleet hull modules and `cockpit-material.ts`. They are exported today. If
  Factory Repair moves or renames them, it tells this epic at a
  synchronisation point.
- **The package slot** landed on day one.

## Unresolved decisions

1. **Child spec layout.** Which child specs, and which root scenarios move into
   them. The designer provisionally kept those scenarios in the root on
   2026-11-27 until child specs exist.
2. **Shading model.** Eleven steps, the light vector and the height bias are
   draft proposals.
3. **Colormap tables.** The three LCH ramps are draft values awaiting
   calibration on screen.
4. **SVG metadata schema** and its version rule.
5. **How `ship-cad` reads `mode-a`.** The spec allows it to read production
   references. Whether it uses the package's public index or a narrower entry is
   open, and interacts with Factory Repair's boundary checks.
6. **Master SVG storage.** The draft suggests
   `packages/mode-a/src/lib/art/ships/`; the spec does not say.
7. **Fate of the design draft** once child specs carry its decisions: archive it
   or keep it as history.

## Coordination

This epic owns `packages/ship-cad/`, the `/lab/ship-cad` route,
`docs/specs/shipCAD/` and `docs/epics/shipCAD/`. It works in its own worktree
and changes no shared boundary there. The rules and synchronisation points are
in the [original working arrangement](../README.md#historical-working-arrangement-for-part-two).
