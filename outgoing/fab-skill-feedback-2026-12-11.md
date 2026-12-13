# FAB field report: close-loop, write-spec and first-mate in Void Drift

Draft for review, 11 December 2026. Not sent.

This report reads every close-loop record in Void Drift and asks where three FAB tools could improve: the `close-loop` skill, the `write-spec` skill as run through the project's `spec-writer` agent, and the `first-mate` skill.

## Summary

| Tool | Verdict | Largest opportunity |
| --- | --- | --- |
| close-loop | Produces honest, usable records at low cost. | Nothing reads the records. The same problem was recorded 24 times in 18 days without reaching anyone. Ship the cross-report step, and add the few structured fields it needs. |
| write-spec / spec-writer | Its "leave unsettled behaviour unwritten" rule works and is praised repeatedly. | It has no test for what belongs in a living spec. Eleven loops put task, release, presentation or implementation detail into specs and had to take it out again. Verification bookkeeping is the second gap. |
| first-mate | Independent review found real defects in 24 delegating loops. The coordinator checking the final state itself also paid off. | First assignments are too broad: six loops got nothing back and had to split and redispatch. A 7 December revision also dropped two local rules whose absence shows up in the following days. |

## Evidence base

| Property | Value |
| --- | --- |
| Source | [`docs/close-loop-reports/`](../docs/close-loop-reports/), all 91 files |
| Period | 23 November to 11 December 2026 |
| Schema | 11 version 1, 80 version 2 |
| Version 2 content | 259 issues: 104 `context`, 98 `project`, 57 `harness`; 70 with `interpretation: null` |
| First-mate loops | 31 reports name the mode; about a dozen more describe the same delegate-and-review pattern without naming it |
| Spec-writing loops | 16 reports name `spec-writer` or `write-spec`; more describe delegated spec writing |

Read these limits before the findings:

- The records are agent self-assessments written from memory. None was independently audited. Issue counts measure what agents noticed and chose to write down.
- Theme counts are my classification after reading every record. Another reader would draw some boundaries differently.
- Reports do not record host, model or skill version, so no finding is attributed to PI, Codex or Claude Code. Three hosts wrote into the same directory.
- All three skills changed during the period. Findings that a later revision appears to address are marked.
- Project-specific findings (game rules, the sandbox, Astro's dev-server lock, Java for the Firebase emulators) are left out unless they bear on a skill.

Reports are cited by the eight-character ID in their filename.

## close-loop

### What works

- **Low cost, high compliance.** 80 version 2 reports in 17 days, several per working day, including after short loops.
- **Observation, effect and interpretation stay separate.** 27% of issues carry `interpretation: null` instead of a guessed cause, and suspected causes are labelled as suspected throughout.
- **Agents report their own errors.** `context` is the largest area, and most of its entries are first-person misreadings of intent (`4d8ae2d9` records an unauthorized edit and a full rollback).
- **Version 2 is cheaper than version 1 without losing the useful part.** Version 1 reports average about 3.5 kB against 2.3 kB, and spend much of the difference on evidence locators.

### Opportunities

| # | Finding | Evidence | Suggested change |
| --- | --- | --- | --- |
| C1 | **No process consumes the reports.** The skill assigns interpretation across reports to "a separate process" and forbids reading earlier reports. FAB ships no such process, so recurrence is invisible to everyone. | "Tree-wide spec lint fails on pre-existing findings" appears in 24 reports from 23 November to 10 December (first `2026-11-23T151138-lab-tray`, last `6c3b0f41`). Sub-agent returned no change: 6. Sandbox blocks browser or preview: 11. Agent lookup scope: 4 in two days. | Ship a companion skill or script that reads a date range, groups issues and proposes repairs for human decision. This report is a manual run of it. |
| C2 | **The schema lacks the fields a reader needs to group reports.** `loop` is free text of 5 to 90 words. Host, model, skills used and governing spec or task are absent; version 1's `work_ref` was dropped. | I could not split any finding below by host or model. First-mate loops were identified by searching prose. | Add optional structured fields: `host`, `model`, `skills` (array), `refs` (array of spec or task paths). All are known from context at closeout, so the "no investigation" rule holds. |
| C3 | **The tool boundary is in the body, but agents act before the body loads.** | `e3460787` and `2e7d9614` both ran `git status` in the same batch that read the skill. `e3460787` notes that the summary in context does not mention the ban. | Put the rule in the frontmatter `description`: load this skill alone, before any other tool call. |
| C4 | **File naming is left open**, so the directory does not sort and is not portable. | Seven naming patterns. 19 of 80 version 2 files have no date; 45 have no topic slug; two contain colons, which Windows rejects. Timestamps mix `Z`, `+00:00` and `+02:00`. | Prescribe `YYYY-MM-DD-<slug>-<uuid>.json` and UTC `recorded_at`. |
| C5 | **`area` does not separate the agent's own misreading from its environment**, and one phenomenon lands in several areas. | A sub-agent returning no change is filed as `project` (`52fb0e32`), `harness` (`c6937ce4`, `1a68e24f`, `b959144d`) and `context` (`eab5e532`). Most `context` entries are "I treated X as Y". | Either add `agent` for the author's own error, or define each area with one example. Until then, treat `area` as unreliable for grouping. |
| C6 | **Every version 2 report has at least one issue.** The skill permits `[]`, and no agent used it. Some entries record no effect. | 80 of 80. Examples: a server that did not start and was not needed (`6c3b0f41`), `sed` used instead of the edit tool with "None observed" (`1a9ac45c`). | Minor. Consider stating that an issue with no effect on the loop is omitted. |
| C7 | **A closeout can be delegated.** | `40be90fa` was written by a "closeout worker" from context the coordinator supplied. | State that the session that ran the loop writes the report itself. |

C1 and C2 belong together: the fields in C2 are what the process in C1 would group by.

## write-spec and spec-writer

`spec-writer` is a project-local agent that reads the project instructions and follows the `write-spec` skill. Findings marked *skill* concern FAB's `write-spec`; findings marked *agent* concern the wrapper, which FAB may or may not ship as a prefab.

### What works

- **Unsettled behaviour stays unwritten and comes back as a decision.** Six reports credit this directly: `df131c55`, `d57e5868`, `f11385f9`, `3c3bcfc5`, `1a9ac45c`, `6c3b0f41`. In `6c3b0f41` every declined proposal was later decided by the designer in one or two messages.
- **Concrete examples for open decisions** (`d57e5868`) and **proposed defaults to adopt or overturn** (`df131c55`) get quick answers.
- **Resuming the same spec-writer across revisions** keeps follow-ups short (`d57e5868`, `3c3bcfc5`, `6c3b0f41`).
- **Spec-versus-code disagreements are surfaced, not resolved silently** (`df131c55`, `f4940e2d`, `d9b5f632`).

### Opportunities

| # | Finding | Evidence | Suggested change |
| --- | --- | --- | --- |
| S1 | **Nothing tests whether a statement belongs in a living spec.** Agents put task invariants, release configuration, per-ship values, presentation wording and current implementation detail into specs. The skill excludes acceptance criteria and task lists, but not these. *skill* | 11 reports: `fefd12ed`, `e6b67c7b`, `b959144d`, `584d4901`, `6e17380e`, `368d94df`, `b665b76b`, `5177dc97`, `75c54b09`, `ef0c46f6`, `e3b2c0a6`. In `584d4901` one small table-wording change needed three spec amendments because the spec pinned column labels. | Add a belonging test before writing. For example: would the statement still hold after the next ship, page or release? If not, it belongs in the task, plan, catalogue or code. Have the writer report instance-specific requests in the handover instead of writing them. |
| S2 | **Verification bookkeeping is underspecified.** The skill defines the `verified` format but not who records a human check, how, or what counts as substantive. Agents hand-edit timestamps. *skill* | Recorded by direct edit after the writer was told not to, with doubt about the procedure (`6c3b0f41`); recorded with `sed` (`1a9ac45c`); one-entry limit surprised the agent (`d9b5f632`); a reverted sentence had its `generated` stamp "reset by hand" (`d57e5868`); seven specs kept provenance on an assumption about what "substantive" means (`3c3bcfc5`). | State the procedure in one place: who writes the entry, the exact edit, and that a revert restores the earlier `generated`. Give two or three examples of substantive and non-substantive edits. A small script that writes the entry would remove hand-edited timestamps. |
| S3 | **Small edits churn provenance.** Each substantive edit restamps `generated`, which unverifies the spec. | `584d4901`: three stamps in one session, "the verified entry now predates all of them". | Follows from S1 (less presentation detail means fewer amendments). Otherwise accept as the cost of the model. |
| S4 | **Ownership is settled late.** The rule lands in the wrong spec first, or a parent is amended when only a child changes. *skill* | `d57e5868`, `d0524401`, `fefd12ed`, `3745c110`, `b959144d`, `6c3b0f41`, `9ce3c5e1`. | Before writing, name the owning node and why; put it first in the handover. Amend a parent only when the parent's own rule changes. |
| S5 | **Context drifted toward user-story phrasing**, then toward the request that triggered the spec. *skill* | Before the 30 November revision: `d57e5868`, `afe1e691`, `f4940e2d`. After it: `088d3139` (the trigger became the rationale), and earlier `ecb1e2ab` (first consumer taken as the component's purpose). | The 30 November revision appears to fix the first form. Add one line: the request that prompted a spec is not its rationale. Add a root or boundary example beside the leaf-shaped template (`afe1e691`). |
| S6 | **The check cannot confirm a clean change in a tree with existing findings.** | 24 reports (see C1). Agents scope by directory and filter output by path; the checker takes one directory per call (`75c54b09`); a task demanded a tree-wide pass it could not get (`b665b76b`). `e243be5f` compared against `HEAD`, which answered the real question. | If FAB ships the checker: accept several paths and offer a mode that fails only on findings new since a base commit. If not, have the skill say to report changed-spec results and tree-wide debt separately. |

### Packaging observation

The `write-spec` skill and its three reference files all carry `verified: []`, and `first-mate` carries a `verified` entry dated four days before its `generated` stamp. Under `write-spec`'s own rule a check "covers the text only when dated at or after generation", so none of the four is verified as installed. If the install or update step restamps `generated`, it should also decide what happens to `verified`.

## first-mate

### What works

- **Independent review finds real defects.** 24 loops that delegated review name at least one concrete defect it caught before handoff, including pointer-capture and focus bugs (`e88841cb`), silent autosave rejection at a float boundary (`e0980d20`), XML-unsafe export (`fefd12ed`) and a camera that looked outside a turn (`eddce160`).
- **"Check the final state yourself" catches what reports miss.** Wrapped table text at 1280 px (`8ef15793`), a dependency-boundary violation that scoped checks passed (`6e17380e`), layer order (`df131c55`).
- **Observed and reported checks are kept apart in handoffs** (`1a9ac45c`, `badae3a6`, `eddce160`). Sub-agent reports did contain errors: a wrong test count (`df131c55`), a pass that did not cover the new file (`1b3d9681`), a pass over a wrong assertion (`b8bb5de1`).
- **Settling decisions before dispatch gives one-pass briefs** (`1b3d9681`, `d57e5868`, `afe1e691`, `134f9cff`, `e243be5f`).
- **The split-and-redispatch rule recovers every time it is needed** (see F1).

### Opportunities

| # | Finding | Evidence | Suggested change |
| --- | --- | --- | --- |
| F1 | **The first assignment is too broad.** "Atomic task" does not stop an end-to-end first dispatch, which returns baseline evidence or nothing. | `c6937ce4`, `52fb0e32`, `1a68e24f`, `b959144d`, `2328c1b0`, `eab5e532`. The last is one day after the 7 December revision added the recovery rule. | Add a sizing rule for the first dispatch, drawn from the splits that worked: one layer per assignment (model or codec, then storage, then UI, then browser guard), each with its own check command. Never dispatch a whole feature first. |
| F2 | **Parallel work starts before its shared interface or dependency exists.** | Two packages chose different export conventions and nobody owned linking (`3688b9a9`); workers started before their schema existed (`2328c1b0`); a blocking dependency was not called out (`5177dc97`). Loops that fixed the interface first ran cleanly (`8ef15793`, `1a68e24f`, `eddce160`). | Before parallel dispatch: fix the shared interface in the briefs, name who owns shared wiring, and hold dependents until their dependency has landed. |
| F3 | **The 7 December revision dropped two rules added on 29 November**: dispatch only with an explicit model, and report a blocker only when no available route can do the work. | The model rule followed `576ec849`, where a worker inherited the coordinator's top-tier model and the human aborted it. After the revision, four loops in two days found no agents in the default lookup scope (`368d94df`, `89c1b6a5`, `e243be5f`, `75c54b09`), and `e243be5f` reported `spec-writer` unavailable until the human questioned it. | Restore both in host-neutral form: never rely on model inheritance; before reporting a role unavailable, look in every agent scope the host offers. I could not tell whether the revision was a prefab update or a local edit. |
| F4 | **The requested evidence does not match the role's tools.** Read-only reviewers cannot see a diff or run a check. | `e88841cb`, `df131c55`, `d57e5868` (before the review-brief sentence was added); `b665b76b` (after it: a reviewer was asked for a runtime check). `1a9ac45c` shows the working pattern: hand the reviewer a prepared diff file. | The review-brief sentence covers the diff. Add: send a runtime check to a role with a shell. Consider giving the prefab reviewer read-only Git. |
| F5 | **Briefs restate instead of pointing.** A paraphrased spec or an assumed command introduces errors. | A prompt that restated the spec and prescribed testing was rejected by the human (`088d3139`); a brief named a script that does not exist (`d9b5f632`); a follow-up stopped for a waiver the human had already given (`b959144d`). | Brief by reference: spec or task path, scope, the authorization already given, and check commands confirmed to exist. Do not paraphrase the governing spec. |
| F6 | **The coordinator dispatches before reading what the task links to.** | `4d8ae2d9`: delegated without reading the linked work package, then edited a brief without authorization; the human asked for a full rollback. `6c3b0f41`: briefed the spec-writer before reading the epic, costing a full spec revision. | Before the first dispatch, read the task's linked predecessor and epic. This is the costliest single failure in the corpus, though seen only twice. |
| F7 | **Corrections sent to a running worker may not land.** | `d0524401`, `6c3b0f41`. | Say so, and require reading the result for the correction before accepting it. |
| F8 | **Pending and blocked items are not tracked across the loop.** | Pushed without resuming a pending correction (`3974f424`); a blocked dependency surfaced only when the human asked (`5177dc97`). | Keep a list of open assignments and blocked items; walk it before commit, push or handoff. |
| F9 | **The skill is silent on shared checkouts.** 18 reports mention concurrent work in one checkout. | Two sessions edited one file (`df131c55`, `d57e5868`). The briefing that worked: re-read before each edit, make targeted edits, run no tree-wide formatter. `3688b9a9` verified against an isolated copy. | Add the concurrency briefing as a rule for shared checkouts, and suggest an isolated copy for verification. |
| F10 | **Activation can conflict within one prompt.** | `8e2add72`: "you are the first mate" and "Work directly" in the same request. | State which wins, or tell the agent to ask. |

## Suggested order

1. **C1 with C2**: the cross-report step. Everything else in this report came from doing it by hand once.
2. **S1**: the belonging test. It is the most frequent correction a human had to make in spec work.
3. **F1 and F2**: sizing and sequencing the first dispatch.
4. **F3**: restore the two dropped first-mate rules.
5. **S2**: one stated procedure for recording verification.
6. **C3 and C4**: one-line fixes.
