# Open the Nuclear Family board

The production release change for 0.8.0. It is the only task that edits
`CHALLENGE` and `firestore.rules`, and it follows the [release runbook](../../docs/development.md#release).
The [new ruleset](../2026-12-09-0-8-0-release.md#agreed) opens the ranked board
`the-nuclear-family`; `fires-in-the-sky` stays with 0.7.7 clients.

Decided 2026-12-11: a score of 0 is accepted on every board. Today
[`firestore.rules`](../../firestore.rules) accepts 0 only on `fires-in-the-sky`,
and the [Scores](../../docs/specs/game/scores/spec.md#scenarios) scenario “A
first personal best can be zero” names that board.

## Phase 1: Spec

- Amend Scores through `spec-writer` so the zero-score rule names no board.
  Obtain human verification before Phase 2.

## Phase 2: Release change

One change activates the ruleset; no part of it lands alone.

1. Set the client's roster to the 0.8.0 roster in the [loadout catalog](../../packages/mode-a/src/lib/schemas/loadout.ts),
   which brings the one Fighter and sanctioned set from the [candidate](0022-deliver-roster-candidate.md),
   and ranked arrivals from [0018](0018-ranked-hostile-arrivals.md).
2. Set `CHALLENGE` in the [score schema](../../packages/mode-a/src/schemas/highscore.ts)
   to `the-nuclear-family`.
3. In `firestore.rules`, add the new name beside the existing ones and accept
   a score of 0 for every named ruleset.
4. Add `0.8.x` → `the-nuclear-family` to the runbook's release-line names, and
   set every package version to 0.8.0.

## Acceptance

- [ ] The [rules tests](../../packages/mode-a/tests/firestore.test.mjs) show a
  valid write, a zero score and a strictly higher update accepted on
  `the-nuclear-family`.
- [ ] The rules tests show a 0.7.7-shaped record still accepted on
  `fires-in-the-sky`, and a zero score accepted on `ion-storm`.
- [ ] A Vitest test flies a ranked Fighter Mk.2 run fitted with a Drone Launcher
  and Fission, and the submitted record names `the-nuclear-family` and passes
  the rules tests' record shape. No Playwright test is written or changed.
- [ ] A Playground On run with the same build offers no ranked save.
- [ ] The client reads and writes only `the-nuclear-family`; no source outside
  `firestore.rules`, its tests and documents names `fires-in-the-sky`.
- [ ] Full `pnpm verify` passes on the candidate, then `pnpm release:prepare`
  and `pnpm release:check`.
- [ ] The release note records the new board and why scores are not comparable.

## Coordination

- Needs [0022](0022-deliver-roster-candidate.md) and [0018](0018-ranked-hostile-arrivals.md) delivered and the [title hints](../../apps/web/src/data/landing-hints.ts)
  updated for 0.8.0; the player-facing pass is not part of this task.
- The Playground Fighter swap in the [ship setup store](../../apps/web/src/lib/stores/ship-setup.ts)
  and `DEFAULT_SHIP_PROFILE_ID` in [config](../../packages/mode-a/src/lib/config.ts)
  become unreachable. Remove them here or leave them for a later clean-up.
