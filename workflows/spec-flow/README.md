# SpecFlow

Use one run per new or substantively amended spec. Start in the root of a
trusted Void Drift checkout. Keep other editors out of the checkout during a run.
Put the exact path first, followed by the agreed behaviour, sources and limits.

```sh
fab-run run --factory workflows/spec-flow/factory.yaml --scope . \
  --task 'docs/specs/<feature>/spec.md <approved brief and sources>'
fab-run status --run "$id"
```

AGY Neon High writes using the repository skill and template. The host checks
generation metadata, preserves human verification and runs the spec linter.
Codex Astra 6.3 High reviews the entire file read-only against the original and
brief. Findings return to Neon for another draft and review. A clean run leaves
the text for human verification. It never commits or pushes.

For a decision pause, use the run ID and pending candidate from status.

```sh
fab-run resume --run "$id" --candidate "$candidate" --answer "$decision"
```

For a blocked run, inspect the reported cause and working tree before retrying.
Scope checks detect Git-visible edits after the worker runs. They do not undo
changes. Inspect new files as well as the diff. The local run history contains
the brief and original spec. Live runs send project context to the configured providers.

## Setup and tests

Use a delivery-capable fab-run, Node, Git, pnpm and authenticated agy and Codex
CLIs. The installer prefers the ChatGPT desktop CLI on macOS. Set
VOID_DRIFT_CODEX to an absolute executable path to override it.
Review the adapter and reinstall after changing it or moving a CLI.

```sh
node workflows/spec-flow/install.mjs
fab-run validate --factory workflows/spec-flow/factory.yaml
node --test workflows/spec-flow/factory.test.mjs
```

Installation registers vd-neon and vd-astra in FAB_HOME (default ~/.fab).
The test uses temporary bindings, stand-in providers and the real spec linter.
