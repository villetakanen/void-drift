# Epic: Factory Repair, Part Three — Make ownership easy to follow

**Closed — planning failure.** No work was taken forward. This draft stays in
`docs/epics/` as a record, not a backlog.

**Lesson:** Start by looking for friction in how work happens today. The draft
looked for unfinished work in Part Two instead of finding a fresh problem.
Part Two was complete; its old work package was not a mandate for Part Three.

## Retained proposal

Proposed theme: **make it obvious where a change belongs and what it can
safely depend on.** Part Two established that separate workspace packages can
share one Astro build and deployment. Part Three looks at the places where
ownership is still hard to read, even with that model available. A package move
is one option, not the goal.

## Why this theme

Related work can still require tracing through several owners. The shared
[flight viewport](../../../apps/web/src/components/GameField.svelte) lives in
the shell alongside game screens, even though the
[game spec](../../specs/game/spec.md) gives the shared viewport to the game
boundary. The [rock-planet loader](../../../apps/web/src/lib/assets/rock-planets/authored-materials.ts)
serves both game and Lab consumers but reaches into study media. A
[Lab regression](../../../apps/web/src/lib/flight-scene/flight.test.ts) reaches
into a study for its fixture. None of those issues requires reorganizing the
whole workspace to make progress.

## Directions worth exploring

| Area | Question |
| --- | --- |
| **Reusable game surfaces** | Can the game, Lab, and live documentation find the rendering pieces they share through the owner's public API, without depending on a screen or on the shell's internal layout? |
| **Studies as a historical record** | Can we keep study evidence and its URLs stable without making it the source of production assets or Lab fixtures? Would moving Studies out of the shell help enough to justify the work? |
| **Boundary checks** | Which wrong-way dependencies cost enough to make them repository errors? Which are better addressed by a clearer entry point or context map? |

A small starting point is the Mercury texture and atmosphere fixture coupling.
The viewport, a Studies package, or a more useful boundary check could each get
its own plan if the problem warrants it. These are candidates, not a backlog or
conditions for closing the epic. The epic can close without doing all or any of
them.
