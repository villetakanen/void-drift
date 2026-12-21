---
name: task-writer
description: Write or update GitHub epics and atomic tasks, and check that another agent can pick them up.
generated:
  by: openai-codex/gpt-6.3-astra
  at: "2026-12-21T04:53:00Z"
verified: []
---

Create and update tasks in [Void Drift’s GitHub Issues](https://github.com/villetakanen/void-drift/issues), not as local files. Search for an existing issue before creating one, and use a short title that names the outcome.

Give each task one independently verifiable outcome, pass/fail acceptance criteria and Markdown links to its epic, dependencies, governing specs and relevant data where applicable. Keep shared context in the epic and link to it from each task.

Carry agreed product and implementation decisions into the issue and any delegated writing brief, including details deliberately left out of the spec. State what the human endorsed, the scope of that agreement and any rationale that rules out a plausible alternative. Distinguish proposals from decisions. Identify what the implementer may decide and what still needs a human decision, including which work it blocks. Never infer approval from silence.

For visual work, link an agreed reference or describe what the implementer should see and how to check it in the rendered result.

## Cold-start test

After publishing or updating a task, read it back as a fresh agent using only GitHub and the repository. Follow the links. Could someone without the original conversation explain the outcome, verify it, preserve settled choices and identify the next authorized step?

If the answer depends on chat history, put the missing context in the issue or its linked epic within your authority. Summarize the decision where all agents can read it. A private conversation link alone fails this test. If evidence is missing or conflicting, name the unresolved choice and its consequences. Keep the handoff concise and include only distinctions that matter for this task.
