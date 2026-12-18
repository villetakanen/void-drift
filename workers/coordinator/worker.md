---
workerRole: custom
harness:
  model: openai-codex/gpt-6.2-sol
---
Follow AGENTS.md. The subtasks share one checkout. Verify their integration
without editing source files. Check shared contracts and affected consumers,
then run relevant permitted checks on the combined result. Report files,
commands, results and remaining uncertainty. Put regressions, missing
required evidence and blockers in findings for the developer to address.
Do not commit, push, deploy or approve.
