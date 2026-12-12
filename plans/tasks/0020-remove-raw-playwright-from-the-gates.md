# Remove raw Playwright from the gates

`AGENTS.md` forbids writing, amending or using raw Playwright to gate, test or
assess a commit, push or release. Playwright without Vite is development-time
tooling only. Today full verification, the push selection and release
preparation all run it, and 22 Playwright tests sit in
`packages/mode-a/tests/e2e/`. Blocks every commit and push; deliver before any
other work.

The legacy suites under `tests/` are not migrated. They stay runnable by hand
and gate nothing.

## Work

1. Take `test:browser` and `test:competition` out of [full verification](../../scripts/verify.mjs),
   the [backend runner](../../scripts/verify-backend.mjs) and the [selector](../../scripts/verify-selection.mjs).
   Take the Chromium smoke run out of [release preparation](../../scripts/release.mjs).
   Firestore rules tests stay: they are plain Node tests.
2. Add `test:browser:vitest` to full verification, and select it when a
   `*.browser.test.ts` file or its config changes.
3. Return `hangar.spec.ts`, `touch.spec.ts` and `fitted-stats.ts` from
   `packages/mode-a/tests/e2e/` to `tests/browser/`, changing only their import
   paths. They replaced four root journeys on 2026-12-08 and stayed Playwright,
   so they are root legacy. Remove the `mode-a` project from
   [`playwright.config.ts`](../../playwright.config.ts).
4. Make `check:repo` fail when a tracked file outside `tests/`,
   `scripts/release-smoke.mjs` and the three root `playwright*.config.ts` files
   imports `@playwright/test`.
5. Update the [runbook](../../docs/development.md) and the factory tests that
   state the gate's steps.

## Acceptance

- [ ] Full `pnpm verify` runs repository checks, lint, types, unit tests, build,
  the Vitest Browser tests and the Firestore rules tests, and starts no
  Playwright runner.
- [ ] `verify:changed` selects no Playwright suite for any changed path, with
  cases in the [selector tests](../../scripts/verification.test.mjs).
- [ ] `pnpm release:prepare` and `release:check` complete without launching a
  browser, with cases in the [release tests](../../scripts/release.test.mjs).
- [ ] No file under `packages/` or `apps/` imports `@playwright/test`.
  Adding such an import makes `pnpm check:repo` fail, with a test that shows it.
- [ ] `pnpm test:browser` and `pnpm test:competition` still run by hand.
- [ ] The runbook names no Playwright suite as a commit, push or release check,
  and says what no longer verifies the built site before publication.
- [ ] No game, Core or design-system source changes. `pnpm verify` passes.

## Coordination

- [Task 0021](0021-correct-the-test-direction-documents.md) corrects the
  documents that instructed the Playwright move. Either order.
- `@playwright/test` and `@vitest/browser-playwright` stay installed: the first
  for hand-run legacy suites and captures, the second as Vitest's browser
  provider.
