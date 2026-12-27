---
generated:
  by: openai-codex/gpt-6
  at: "2026-12-27T09:59:11Z"
verified: []
---

# SpecFlow

SpecFlow drafts the named spec and runs a separate read-only review.
The two workers share a model. Review coverage and preservation of human
verification are instructions to the workers. The runtime does not certify
either. Review findings return to the writer. A clean review runs
`pnpm check:specs` on the parent directory of the scoped spec through
the read-only `spec-lint` binding. Lint findings return to the writer
and require another review. The first draft counts toward the three
rounds. Exhaustion leaves the findings and candidate available for inspection.

Use fab-run 0.1.0 from the repository root.
Gemini 4 Neon High runs through native AGY. Only the editing worker uses
`agy-write`. Review uses `agy-read`. If a binding is missing, record the validation failure and stop.
Do not install project adapters or add scripts to finish a run.

```sh
fab-run validate --factory workflows/spec-flow/factory.yaml
target=docs/specs/example/spec.md
fab-run run --factory workflows/spec-flow/factory.yaml --workspace snapshot \
  --scope "$target" --task "$target — approved behaviour, sources and constraints"
```

Replace the example path and brief. Use one spec per run. Inspect the lint exit code in the run resolution. Compare the verification metadata with the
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
findings prevent successful completion.
Preserve failed or paused work for inspection. Use the runtime’s ordinary
resume mechanism only for a supported pause.

For a completed candidate, check the diff and the required evidence before
applying it within your authority with `fab-run apply --run "$id"`. Use
`fab-run discard --run "$id"` only when the workspace can be deleted.
