# Send the carrier into ranked Survival

Deliver for 0.8.0 on `dev` under the [release branch flow](../2026-12-09-0-8-0-release.md#agreed).
[Ranked encounters](../2026-12-09-0-8-0-release.md#agreed) are agreed: each
ranked Survival arrival is a pirate Scout or an A/H-K Mk.1 with equal odds.
[Survival](../../docs/specs/game/survival/spec.md#blueprint) makes the hostile
roster and odds part of the board's ruleset. Today
[`Simulation`](../../packages/mode-a/src/lib/simulation.ts) picks the hostile
from the Playground setting: `playgroundHostileType` when On, always a Scout
when Off.

## Work

1. Make the hostile roster and its odds part of the arrival configuration the
   run is given, not a reading of the Playground setting. Update the
   [encounter schema](../../packages/mode-a/src/lib/schemas/salvage.ts) first.
2. Give the 0.8.0 ruleset the equal-odds configuration for ranked runs. The
   default `dev` client keeps Scouts only for ranked runs until
   [task 0019](0019-open-the-nuclear-family-board.md) activates the ruleset.
3. Add Vitest Browser tests in `packages/mode-a`, named after the Survival
   scenarios they verify, per [Factory Repair 4](../../docs/epics/factory-repair-4/work-package.md#the-structure-to-converge-on).
   [`camera.browser.test.ts`](../../apps/web/src/components/camera.browser.test.ts)
   and its [config](../../apps/web/vitest.browser.config.ts) are the precedent;
   production code runs in the page.

## Acceptance

- [ ] Under the 0.8.0 ruleset, a ranked run's arrivals follow the equal-odds
  selection for its seed, and the same seed and inputs replay the same
  hostiles and score.
- [ ] Under the current ruleset, every ranked arrival is a Scout, as today.
- [ ] Playground runs meet the same hostiles they meet today and stay unranked.
- [ ] Browser tests titled “Replay recurring hostile arrivals” and “Change
  ranked hostile arrival odds” pass from `packages/mode-a`, and both
  [scenarios](../../docs/specs/game/survival/spec.md#scenarios) exist under
  those names.
- [ ] A change to those tests selects them in the [verification selector](../../scripts/verify-selection.mjs),
  with a case in its [tests](../../scripts/verification.test.mjs).
- [ ] `CHALLENGE` and `firestore.rules` are unchanged. `pnpm verify:quick` passes.

Contracts: [Survival](../../docs/specs/game/survival/spec.md), [A/H-K Mk.1 pilot](../../docs/specs/game/enemy-ai/ahk-mk-1/spec.md),
[Game ruleset](../../docs/specs/game/spec.md#constraints).
