# Give Mode A its end-to-end tests

[Factory Repair 4](../../docs/epics/factory-repair-4/work-package.md) puts a package’s tests in that package. Five Playwright files outside Mode A import Mode A source into the test runner: [`scout`](../../tests/browser/scout.spec.ts), [`active-ship`](../../tests/browser/active-ship.spec.ts), [`alpha`](../../tests/browser/alpha.spec.ts), [`builder`](../../tests/browser/builder.spec.ts) and the [competition flight helper](../../tests/helpers/competition-flight.ts). Playwright runs test files in plain Node. Packages are consumed through Vite, so the runner fails once Core imports an SVG master, as the [Advance visor Mk.1 task](0002-aegis-visor-master.md) does. One failing file stops the whole browser suite from collecting.

Replace those four journeys with Mode A end-to-end tests that verify scenarios in the [game specs](../../docs/specs/game/spec.md), for example [Fittings stay with their ship](../../docs/specs/game/active-ship/spec.md#scenarios). Leave every other file under `tests/` where it is.

## Acceptance

- Mode A’s end-to-end tests live under `packages/mode-a/tests/e2e/`. Each test title names the spec scenario it verifies, and that scenario exists.
- No file under `packages/mode-a/tests/e2e/` or `tests/helpers/competition-flight.ts` imports from `packages/*/src` or `apps/web/src` into the test runner. Production code a test needs runs in the page, through the dev server.
- `scout.spec.ts`, `active-ship.spec.ts`, `alpha.spec.ts` and `builder.spec.ts` no longer exist under `tests/browser/`.
- With the Core visor master imported as in task 0002, `pnpm exec playwright test --list` reports no collection error, and `pnpm test:browser` and `pnpm test:competition` pass.
- `pnpm test:browser` runs the new folder. A change to a file in it selects the browser suite in [the verification selector](../../scripts/verify-selection.mjs), with a case in its [tests](../../scripts/verification.test.mjs).
- Core and Mode A source are unchanged.

## Coordination

- Task 0002 cannot pass the browser gate until this lands.
- [Task 0003](0003-design-study-test-selection.md) edits the same selector. Run the two in sequence.
