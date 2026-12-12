# Deliver the 0.8.0 roster candidate

Deliver one committable increment on `dev`, visible in the [managed localhost:4321 preview](../../docs/development.md#shared-preview). It replaces [0013](0013-prepare-fighter-mk2-cutover.md) and [0017](0017-sanction-the-nuclear-family-set.md): reuse the committed roster groundwork and assess the existing uncommitted patch rather than assuming either is complete.

The preview's roster differs from the current board's ruleset. Under the [exact ruleset contract](../../docs/specs/game/spec.md#constraints), it must not offer ranked submission to that board. This is not board activation. Builds outside the candidate preview retain the existing roster and behavior.

## Acceptance

- [ ] The managed preview offers only Fighter Mk.2 as the Fighter with Playground On or Off. Toggling preserves the active ship, fitting and system options. The same eligible fitted Mk.2 launches unchanged from PRESS START and Hangar Survival in both settings.
- [ ] Drone Launcher, Fission (`fusion`) and Service ion are sanctioned; Fiddler, Corvette, Rail, Laser and Coil remain unsanctioned and block Playground Off launch. Part values stay unchanged.
- [ ] With no saved setup, PRESS START flies the Wasp with Light Ion Cannon, Ion Point Defence and Light ion engine. A saved active Mk.1 (`fighter`) recovers to Wasp in either Playground setting, preserving valid current-roster fittings and options without migrating the Mk.1 fitting to Mk.2.
- [ ] Mk.1 is not selectable or launchable as a player ship in the candidate; its history, art, Lab use and hostile chassis aliases remain intact.
- [ ] Candidate runs cannot offer ranked submission to the current board, including otherwise sanctioned Playground Off runs. Builds outside this preview retain their existing roster, behavior and ranked submission; `CHALLENGE` and `firestore.rules` are unchanged.
- [ ] Automated tests cover the roster, recovery, both launch paths and submission boundary; `pnpm verify:quick` passes. Verify the managed preview reflects the candidate using the shared preview runbook.

Update Zod schemas first for any data shape or validation changes. Check the [release decisions](../2026-12-09-0-8-0-release.md#agreed) and governing [Game](../../docs/specs/game/spec.md), [Active Ship](../../docs/specs/game/active-ship/spec.md), [Playground](../../docs/specs/game/experimental/spec.md), [Hangar](../../docs/specs/game/hangar/spec.md), [Parts](../../docs/specs/game/parts/spec.md), [Drone Launcher](../../docs/specs/game/drone-launcher/spec.md) and [Fission Engine](../../docs/specs/game/fission-engine/spec.md) specs before implementation; ask if a governing spec is missing, unverified or stale unless a human waives the gate.

Out of scope: hostile arrival odds ([0018](0018-ranked-hostile-arrivals.md)), board activation ([0019](0019-open-the-nuclear-family-board.md)), challenge or rules changes, new backend tooling, and launch FAQ or extra copy.
