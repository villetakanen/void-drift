# SpecFlow

SpecFlow drafts the named spec and runs a separate read-only review.
The two workers share a model. Review coverage and preservation of human
verification are instructions to the workers. The runtime does not certify
either. It does not run the project linter.

Use fab-run 0.4.0 or later from the repository root.
Gemini 4 Neon High runs through native AGY. Only the editing worker uses
`agy-write`. Review uses `agy-read`. If a binding is missing, record the validation failure and stop.
Do not install project adapters or add scripts to finish a run.

```sh
fab-run validate --factory workflows/spec-flow/factory.yaml
target=docs/specs/example/spec.md
fab-run run --factory workflows/spec-flow/factory.yaml --workspace snapshot \
  --scope "$target" --task "$target — approved behaviour, sources and constraints"
```

Replace the example path and brief. Use one spec per run. In the managed
worktree reported by status, run `pnpm check:specs docs/specs/example` for
the actual spec directory. Compare the verification metadata with the
original and inspect the whole spec before acceptance. Human verification
remains a separate decision.

Keep the run ID from the started event. Inspect the result from the caller.

```sh
fab-run status --run "$id"
fab-run diff --run "$id"
fab-run inspect "$id"
```

Record the run ID, stage, observed result and any missing capability in the
close-loop report. Separate operator checks from factory evidence. Unresolved
findings prevent successful completion. There is no automatic repair loop.
Preserve failed or paused work for inspection. Use the runtime’s ordinary
resume mechanism only for a supported pause.

For a completed candidate, check the diff and the required evidence before
applying it within your authority with `fab-run apply --run "$id"`. Use
`fab-run discard --run "$id"` only when the workspace can be deleted.
