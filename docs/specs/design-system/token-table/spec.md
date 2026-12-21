---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T13:24:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T15:29:58Z"
---

# TokenTable

## Context

[Design system](../spec.md) readers need to compare tokens and understand what each is for.

## Blueprint

**Contract:** `packages/design-system-docs/src/components/TokenTable.astro`

**Usage:** [/lab/ds/token-table](../../../../packages/design-system-docs/src/content/token-table.mdx)

TokenTable is a reusable documentation table with one row per token and columns for its name, value and description.

The reference follows the [catalogue grouping](../documentation-layout/spec.md#scenarios).

## Scenarios

```gherkin
Feature: TokenTable

  Scenario: Read a token example
    Given I am comparing token values in the Design system
    When I open the TokenTable reference
    Then its example shows each token's name, value and description together in one row
```
