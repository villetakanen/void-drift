---
generated:
  by: anthropic/claude-fable-5-2
  at: "2026-11-29T03:17:51Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-11T09:02:43Z"
---

# Epics

An epic names an overarching direction for related work. It can hold plans and
tasks without committing to deliver them all. Closing an epic does not depend
on completing any fixed share of its tasks. Specs in `docs/specs/` own expected
behaviour; plans in `docs/plans/` map territory; tasks define their own outcomes.

The link between a task and an epic runs one way. A task can link to its epic;
an epic never links to a task. To find an epic's tasks, search `plans/tasks/`
for links to the epic.

| Epic | Kind | Horizon |
| --- | --- | --- |
| [Factory Repair, Part Four](factory-repair-4/work-package.md) | Architecture and harness | Draft. Open-ended: a path for moving code and tests to where the architecture places them, as they are touched |
| [Factory Repair, Part Three](factory-repair-3/work-package.md) | Architecture and harness | Closed — planning failure; retained for the lesson |
| [Ship CAD](shipCAD/work-package.md) | Feature | Slower. That week: a proof of concept shipped on the package-and-mount model |

Factory Repair, Part Two is retired. Its work package remains in Git history;
the [Design System cutover evidence](factory-repair-2/design-system-content-collection-blocker.md)
and the [0.7.6 release record](../releases/0.7.6.md) record what landed.

## Historical working arrangement for Part Two

The proposal below records the 2026-11-29 coordination discussion, not current
branch or worktree policy. See [Development](../development.md) for the current
workflow.

### Verification state

This arrangement is a proposal by the generating agent and has not been
verified by a human. It has not been tried: no worktree or branch was created in
writing it. The repository facts it rests on were read at `91e532e4` on
2026-11-29.

> The browser verification proposal below is superseded; follow [development](../development.md) and [AGENTS.md](../../AGENTS.md) for current checks.

### Repository baseline on 2026-11-29

- All work happens in one shared checkout, on `feat/0-7-0`, which tracks
  `origin/feat/0-7-0` and was level with it. The branch is 26 commits ahead of
  `main` and lacks one commit from it, `ec989cdb` (the 0.7.3 release merge).
- `docs/development.md` (decision of 2026-11-08): a commit saves the whole
  shared tree, the branch is the unit of work, and a worktree is for a trial that
  would disturb the shared tree. Its result returns with `git merge --squash` and
  the worktree is removed.
- The shared preview serves the shared checkout on port 4321. Browser
  verification takes `PLAYWRIGHT_PORT` and `PLAYWRIGHT_FIREBASE_PORT` so another
  worktree can run its own. Port overrides do not isolate the Firebase emulator
  ports.
- Sibling worktree directories have been used before
  (`../void-drift-release-0.7.2`).

### Proposal

| | Factory Repair | Ship CAD |
| --- | --- | --- |
| Where | The shared checkout | A worktree at `../void-drift-shipcad` |
| Branch | The integration branch | `feat/ship-cad`, cut from the integration branch |
| Preview | Shared preview, port 4321 | Its own dev server on another port |
| Browser checks | Default ports | `PLAYWRIGHT_PORT=4342 PLAYWRIGHT_FIREBASE_PORT=4343` |

**Factory Repair stays in the shared checkout.** Its changes must reach
everyone incrementally, they touch the files every session reads, and the
shared preview already shows them. In a worktree each move would wait for a
merge while other sessions kept editing the old layout. The cost is that
unrelated sessions in the shared checkout see files move under them, so moves
are small, announced by their commit, and committed promptly.

**Ship CAD gets a worktree.** Its files are almost all new and in one package,
so it rarely needs the shared tree, and a week of half-built editor should not
ride along in every shared commit.

**Ship CAD returns by merge, not by squash.** This departs from the 2026-11-08
rule, which fits a one-off trial. A squash discards the merge base, so a branch
that returns several times in a week would meet the same conflicts each time.
Proposed: `git merge --no-ff feat/ship-cad` in the shared checkout at each
coherent increment, and the worktree lives until the epic pauses. The
alternative that keeps the existing rule is to squash each increment and then
reset `feat/ship-cad` to the integration tip; it works, and loses the branch's
history each time.

### Ownership

| Owner | Paths |
| --- | --- |
| Ship CAD | `packages/ship-cad/`, the `/lab/ship-cad` route, `docs/specs/shipCAD/`, `docs/epics/shipCAD/` |
| Factory Repair | Everything else that either epic changes, and all shared boundaries |

Shared boundaries are the files where the two streams would collide:

- Workspace wiring: root `package.json`, `pnpm-workspace.yaml`,
  `pnpm-lock.yaml`, `apps/web/package.json`, `apps/web/astro.config.mjs`,
  `apps/web/tsconfig.json`, `tsconfig.check.json`, `vitest.config.ts`,
  `biome.json`.
- Factory checks: `scripts/check-contracts.mjs`, `scripts/verify-selection.mjs`.
- The Design system, Lab and Studies packages as Factory Repair creates them,
  and their public entry points.
- The public exports of `packages/core` and `packages/mode-a`.
- Shared navigation: `apps/web/src/data/lab-pages.ts`, layouts and the page
  header.
- Context documents: `AGENTS.md` and `docs/ARCHITECTURE.md`.

### Rules

1. **Shared boundaries change in the shared checkout only.** The Ship CAD
   worktree does not edit them. When Ship CAD needs one changed, the change is
   made in the shared checkout as its own commit and reaches the worktree by
   merge.
2. **Change flows one way between returns.** Integration into the worktree by
   `git merge <integration branch>`; the worktree into integration only at a
   Ship CAD return.
3. **A boundary change names its consumers.** A commit that moves or renames
   something Ship CAD uses says so in its body, and Ship CAD synchronises before
   continuing.
4. **Returns are green.** Ship CAD merges integration, passes
   `pnpm verify:changed` in the worktree, and only then returns.
5. **Nothing is pushed without the designer's word**, as now.
6. **Each epic's document records its own open decisions.** A decision that
   affects both is recorded in both.

### Day one

Before the worktree is created, in the shared checkout:

1. Merge `main` into the integration branch so the 0.7.3 release merge is
   present.
2. Agree this arrangement and the integration branch (decisions 1 and 2 below).
3. Land the Ship CAD package slot as one commit: an empty
   `packages/ship-cad` with its manifest and an integration that injects an
   empty `/lab/ship-cad`, the `workspace:*` dependency and integration entry in
   `apps/web`, the path entries in `tsconfig.check.json`, the lockfile, and the
   isolation check. After this the worktree needs no shared wiring. This is
   also the first proof of the
   [package mount](../../packages/ship-cad/src/route/integration.mjs)
   proposed for the other developer applications, and follows the
   [amended ShipCAD spec](shipCAD/work-package.md#route-ownership-amendment).
4. Create the worktree from that commit.

### Synchronisation points

| When | Who | What |
| --- | --- | --- |
| Start of each Ship CAD session | Ship CAD | Merge the integration branch into `feat/ship-cad` |
| After any commit that touches a shared boundary | Ship CAD | The same, before further work |
| When the Design system package lands | Both | Ship CAD synchronises; the editor increment is unblocked |
| At each coherent Ship CAD increment | Ship CAD, in the shared checkout | Return by merge |
| Thursday end of day | Both | Ship CAD returns its proof of concept, so Friday integrates a small difference |
| Friday | Factory Repair | Final synchronisation, full `pnpm verify` on the integration branch, and the three week criteria read against the result |

### Unresolved decisions

1. **Integration branch.** Continue on `feat/0-7-0`, or cut `feat/0-8-0` now
   that the roadmap's open section is 0.8.0 and 0.7.4 is the package version.
   Proposal: cut `feat/0-8-0` from the current tip after merging `main`.
2. **Merge or squash** for Ship CAD returns, as above. Proposal: merge, and
   amend the shared-checkout section of `docs/development.md` if agreed.
3. **Push sequence.** When the integration branch is pushed, and whether
   `feat/ship-cad` is pushed at all. Proposal: push the integration branch at
   the end of each day on the designer's word; keep `feat/ship-cad` local.
4. **Worktree preview.** Whether `pnpm dev:ensure` behaves in a second checkout
   is untested; the shared-preview job is described as per checkout. Until
   tested, the worktree runs a plain dev server on a port other than 4321.
5. **Emulator suites in the worktree.** Firebase emulator ports are not
   isolated, so backend suites should run in one checkout at a time. Proposal:
   only in the shared checkout.
