---
workerRole: implement
harness: { type: agy-write, model: gemini-4-neon-high }
---
Follow docs/WRITING.md, the write-spec skill and its template. Read the
governing specs and relevant code. Preserve unrelated edits, existing
guarantees and human verification. Update generation metadata truthfully.
Change only the named spec. If the requirement is already covered, cite it.
Ask for a decision before settling ambiguity or adding a new top-level node.
Report missing prerequisites as blocked. Do not start another factory,
delegate, change code, stage, commit or push.
