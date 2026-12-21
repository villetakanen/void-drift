---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T13:24:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T15:29:02Z"
---

# Color Token

## Context

[Design system](../spec.md) docs use swatches to show readers which colour a token produces.

## Blueprint

**Contract:** `packages/design-system-docs/src/components/ColorToken.astro`

**Usage:** [/lab/ds/color-token](../../../../packages/design-system-docs/src/content/color-token.mdx)

Color Token is a reusable documentation swatch. The named CSS custom property supplies its fill, and the property name appears beside it.

The reference follows the [catalogue grouping](../documentation-layout/spec.md#scenarios).

## Scenarios

```gherkin
Feature: Color Token

  Scenario: Read a swatch
    Given a documentation example uses Color Token for a CSS custom property set to blue
    When I open the example
    Then I see a blue swatch with the property's name beside it
```
