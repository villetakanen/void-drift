# Correct the documents that direct tests to Playwright

`AGENTS.md` forbids raw Playwright for gating, testing or assessing a commit,
push or release. Several documents still direct agents to it. The
[Factory Repair 4 epic](../../docs/epics/factory-repair-4/work-package.md) said
a test may drive the application from outside as long as it imports no package
source; the designer never gave that direction. The former task 0004
made it concrete as Playwright tests in Mode A.

Documents only. [Task 0020](0020-remove-raw-playwright-from-the-gates.md)
changes the gates and files.

## Work

1. In the epic, remove the sentence that allows outside-driving tests in a
   package, and every statement that Playwright tests in `packages/mode-a` are
   a target or a success. The epic states success, not work: where “the
   end-to-end result is trusted” depends on the tool, state it against the
   `AGENTS.md` rule. Add no work items. Leave `verified` empty.
2. Delete task 0004, and remove links to it from tasks [0007](0007-ahk-drawing-in-core.md),
   [0009](0009-mk2-hull-drawing-in-core.md) and [0011](0011-advance-visor-mk2-master.md).
3. Align the [`browser-test-konmari`](../../.agents/skills/browser-test-konmari/SKILL.md)
   skill and [`ARCHITECTURE.md`](../../docs/ARCHITECTURE.md): the root suites
   are hand-run legacy, never extended, never a gate.
4. In the [0.8.0 release plan](../2026-12-09-0-8-0-release.md), replace the
   references to the competition and Hangar suites as release checks.

## Acceptance

- [ ] No tracked document outside `docs/close-loop-reports/`, `docs/reviews/`,
  `docs/reports/` and `docs/releases/` instructs writing, extending or gating
  on a Playwright test. Those folders are history and stay as written.
- [ ] The epic no longer contains “drives the application from outside” and
  names no Playwright test as a target. The change adds no task, candidate
  work or collateral entry to it.
- [ ] `plans/tasks/0004-mode-a-end-to-end-tests.md` does not exist and no
  tracked document outside the history folders links to it.
- [ ] `pnpm check:repo` and `pnpm lint` pass.
- [ ] The hand-off lists every changed document for the designer to read
  against what they said.
