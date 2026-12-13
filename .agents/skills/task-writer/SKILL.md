---
name: task-writer
description: Write or update an atomic task, for a work that requires careful planning, and can be split to serial or sequental tasks
---

Tasks are transient, short-lived planning artefacts, living in `plans/tasks`. Historical tasks might live in the repo - but we do not expect a task to live after its delivery.

Name tasks as \[0001]-\[name].md, where 0001 is the first task inserted.

**A good taas has**
1. md-links to dependencies, relevant data
2. clear, binary verifiable acceptance criteria
3. minimal context

When a task follows a design discussion, carry agreed implementation decisions into the task, including details deliberately left out of the governing spec. When delegating the draft, include those decisions in the writer’s brief. For visual work, link an agreed reference or describe what the implementer should see and how to check it in the rendered result.
