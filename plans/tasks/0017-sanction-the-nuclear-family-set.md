# Sanction the Nuclear Family set

Deliver for 0.8.0 on `dev` under the [release branch flow](../2026-12-09-0-8-0-release.md#agreed).
The [sanctioned set](../2026-12-09-0-8-0-release.md#agreed) makes the Drone
Launcher, the Fission engine (`fusion`) and the Service ion sanctioned for
ranked Survival, beside the Fighter Mk.2. Today all three parts are `preview`
in the [loadout catalog](../../packages/mode-a/src/lib/schemas/loadout.ts), and
`PaidIgnitionPartSchema` accepts only `preview` for Fission.

Prepare the change behind the release roster, as [task 0013](0013-prepare-fighter-mk2-cutover.md)
did for the Fighter: `createPlayerRoster("mk2")` already sanctions `fighter-mk2`
without touching the default client. Activation happens in [task 0019](0019-open-the-nuclear-family-board.md).

## Work

1. Update the Zod schemas first so a release roster can class the three parts
   as `scored`.
2. Make the 0.8.0 roster sanction them wherever the Hangar, launch gate and
   ranked eligibility read a part's class. Change no part values.

## Acceptance

- [ ] With the 0.8.0 roster and Playground Off, a Fighter Mk.2 fitted with a
  Drone Launcher, Fission and a Service ion launches Survival as a ranked run.
- [ ] With the 0.8.0 roster, Rail, Laser and Coil parts and the Fiddler and
  Corvette stay unsanctioned and block a Playground Off launch.
- [ ] [`player-roster.test.ts`](../../packages/mode-a/src/lib/player-roster.test.ts)
  states both results; its Service ion case no longer expects a blocked launch.
- [ ] The default `dev` client classes every ship and part as it does today.
  `CHALLENGE` and `firestore.rules` are unchanged.
- [ ] `pnpm verify:quick` passes.

Contracts: [Playground](../../docs/specs/game/experimental/spec.md#constraints),
[Parts](../../docs/specs/game/parts/spec.md), [Drone Launcher](../../docs/specs/game/drone-launcher/spec.md),
[Fission Engine](../../docs/specs/game/fission-engine/spec.md). Flag any spec
that still calls one of the three parts Playground-only.
