# 0.7.5 weapon reserve hotfix

Open planning document, started 2026-11-30. It settles nothing except points marked agreed with a date. It is not a release-readiness claim.

## Release direction

**Agreed 2026-11-30:** Make an urgent production 0.7.5 hotfix from `origin/main` via `patch/0-7-5`, not a wholesale dev release. Keep `fires-in-the-sky`, existing scores and Firestore rules throughout 0.7.x. The hotfix is an intentional same-board bug correction, not unchanged gameplay; its effect on score comparability needs an honest release note.

At this review, published tag `v0.7.4` resolves to `c9f45a32`; `origin/main` is `c581c184` and differs from the tag only in [the 0.7.4 publication record](../releases/0.7.4.md). The development line, `origin/feat/0-7-0` at `2be3ceae`, is 28 commits ahead of `origin/main`. These are observed refs, not promises about their later state.

[Release policy](../development.md#release) says a ruleset is never changed under a name with a board and calls for a new challenge if ranked rules make scores unfair to compare. The agreed same-board correction conflicts with that policy; it needs explicit resolution, not a claim that the old and corrected runs have identical rules. The [scores spec](../specs/game/scores/spec.md) and release policy are relevant governing homes. This plan changes neither.

## Energy and firing

**Agreed 2026-11-30:** The HUD percentage reports absolute energy: 300 energy displays 300%, not 100% of a 300-energy capacity. No weapon debit may leave less than 10 energy, regardless of capacity; exactly 10 after a debit is allowed. This reserve does not restrict other loads.

| Surface | Observed territory | Questions and verification boundaries |
| --- | --- | --- |
| Published firing | At `v0.7.4`, [`salvage.ts`](../../packages/mode-a/src/lib/salvage.ts) checks power above 10 and at least capacity times the weapon floor, with separate affordability; plasma has its own reserve and charging/release path. Inspect the tagged file, not the development link, for the published implementation. | At several capacities, compare energy just below, exactly at and just above 10 plus each debit. An allowed exact debit leaves 10; a rejected debit spends nothing. Check ordinary shots and plasma charge increments and release separately. |
| Development firing and emergency | Development [`salvage.ts`](../../packages/mode-a/src/lib/salvage.ts) requires `power > reserve + cost`, while its emergency uses `<` for every functional mount. Equality therefore clears the alert but cannot fund a shot. [Parts](../specs/game/parts/spec.md#weapon-operation) currently describes that mismatch. | Reconcile the firing and emergency boundary to the agreed rule. Consider the cheapest next debit, charged release, no functional mounts, Auto/Off, readiness and entry lock; avoid changing their unrelated meanings. [Plasma rifle](../specs/game/plasma-rifle/spec.md), [controls](../specs/game/controls/spec.md) and [game screen](../specs/game/game-screen/spec.md) are affected spec territory. |
| Funding order and actors | [Parts](../specs/game/parts/spec.md#weapon-operation) puts defence before guns and then uses slot order; [simulation](../../packages/mode-a/src/lib/simulation.ts) schedules ship loads. | Exercise scarce energy after earlier mounts and life support and engines, including ignition. Check both player and opponents, and preserve non-weapon drains, recovery and death behaviour. Relevant coverage includes [weapon energy](../../packages/mode-a/src/lib/weapon-energy-floor.test.ts), [plasma cycle](../../packages/mode-a/src/lib/plasma-cycle.test.ts), [ion cannon](../../packages/mode-a/src/lib/ion-cannon.test.ts) and [fission flight](../../packages/mode-a/src/lib/fission-flight.test.ts). |
| Display | [`FlightDeck.svelte`](../../apps/web/src/components/FlightDeck.svelte) renders `power.toFixed(0)` with a percent sign. [Ships](../specs/game/ships/spec.md) and [game screen](../specs/game/game-screen/spec.md) frame energy and its display. | Confirm the absolute readout at different capacities in flight, including 300 energy; distinguish the numeric label from any capacity-relative meter. |

The governing specs need the agreed boundary before implementation, under the project's spec-writer routing. Floating-point handling and the precise emergency behaviour around incremental plasma charging need examination against the agreed invariant rather than an invented tolerance that permits a debit below 10.

## Integration and release evidence

Pause new dev feature work as the recommended direction. After the hotfix merges, fold it into dev immediately, reconcile the weapon rule once rather than retaining two interpretations, and reuse the boundary checks on both lines. Time-box release-readiness assessment for consolidation before further migration. A 0.7.6 is conditional on that assessment; record actual remaining blockers and deferrals instead of stacking more work into it. The time-box length and the disposition of unfinished dev changes remain open.

[Development and verification](../development.md#release) governs production gates: full `pnpm verify` on a stable candidate, then preparation and `release:check` of the exact artifact, followed only with explicit authorization by publication and separate live verification. Full verification includes browser, rules and competition emulator gates; prepared-artifact smoke blocks external requests and does not verify the live backend. The documented Sentry source-map blocker is relevant if reporting is configured. The same-board exception, candidate identity, verification results, production configuration and any unresolved blockers must be visible in the release record; none has been established by this plan.
