# Writing

Templates carry structure; skills carry process; this guide governs technical
writing in Void Drift—documentation, living specs, plans, Lab study records,
code comments, and commit messages. For player-facing copy and lore, follow
[Design](DESIGN.md#brand).

## Principles

1. **Choose the most information-dense form.** Do not write paragraphs when a
   table, diagram, scenario, or link carries the same truth faster and more
   unambiguously.
2. **Say it once, in its governing home.** Every rule, schema, or decision has
   one authoritative source. Link to that source instead of restating it.
3. **Lead with the point.** Put the conclusion, rule, or instruction first.
   State a reason only when it changes a decision.

## Choose the form that carries the information

| To show | Prefer | Rules |
| --- | --- | --- |
| Relationships, topology, dependency direction, state transitions, or process flow | **Mermaid** | Name nodes clearly; label edges where direction alone is ambiguous. Use a numbered list instead when giving steps a person performs in sequence. |
| Behaviour under conditions (starting state, trigger, observable outcome) | **Gherkin** | `Given` condition, `When` action or event, `Then` observable outcome. Keep boundary cases at or beyond limits. |
| Comparable items, rules, roles, limits, or mappings | **Table** | One item per row, parallel values per column. Use a flat list if labels alone suffice. |
| Exact fields, token values, types, or CLI invocations maintained in code | **Link** | Point to the Zod schema, `tokens.css`, script, or config. Include a minimal example only when needed to act. |
| Purpose, an invariant, a boundary, or a reason that changes a decision | **Short prose** | State the rule directly in active voice and present tense. |

Never translate a table, Mermaid diagram, or Gherkin block back into adjacent
prose. Delete introductory filler that merely announces what a heading, table,
or diagram already shows. Keep a general rule alongside a scenario only when the
example alone does not establish the boundary.

## Style and mechanics

- **Active voice and present tense:** Name the actor and the action ("The render
  loop composites the layer", not "The layer is composited").
- **Direct instructions:** Use imperatives for steps and rules ("Run
  `pnpm check:specs`", not "You should run").
- **Concrete nouns and canonical terms:** Name the exact layer, ship part,
  schema, or file. Use [Architecture](ARCHITECTURE.md#canonical-feature-names)
  for flight and ship vocabulary.
- **No invented framing:** State measurable or observable properties ("The
  device adds energy storage capacity", not "Carry more possibility into the
  next encounter").
- **Distinguish fact, proposal, and contract:**
  - *Code and schemas* show what exists today.
  - *Studies* record findings and proposals within the study's scope.
  - *Plans* map territory and open questions with their real alternatives.
  - *Specs* state agreed behaviour as the expected situation, never history,
    changes, plans, or what the code does or does not do yet ("The panel stays
    flat", not "The panel now stays flat" or "Not implemented yet"). When code
    and spec disagree, the spec has drifted or the code is legacy; the spec
    does not record the gap.

For punctuation, capitalization, and mechanics not covered here, follow the
[Google developer documentation style guide](https://developers.google.com/style).

## DRY: edit without losing meaning

Before deleting a repeated claim:

1. Check the surviving source. Confirm it preserves the claim's **scope,
   trigger conditions, obligation strength, exceptions, and failure outcome**.
2. Leave a link if a reader at the deleted location would otherwise miss the
   governing rule.
3. If two passages disagree, do not silently pick one—surface the discrepancy
   with a concrete example that distinguishes the outcomes.
