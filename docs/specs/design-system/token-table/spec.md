---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T11:01:07Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-03T11:02:07Z"
---

# TokenTable

## Context

[Design system](../spec.md) readers need to compare tokens and understand what each is for.

## Blueprint

**Contract:** `packages/design-system-docs/src/components/TokenTable.astro`

**Usage:** [/lab/ds/documentation/token-table](../../../../packages/design-system-docs/src/content/documentation/token-table.mdx)

TokenTable is a reusable documentation table with one row per token and columns for its name, value and description.

Its published usage page appears under [Documentation](../documentation-layout/spec.md#architecture).

## Scenarios

```gherkin
Feature: TokenTable

  Scenario: Read a token example
    Given I am browsing Documentation in the Design system
    When I open the Token table guide
    Then its example shows each token's name, value and description together in one row
```
