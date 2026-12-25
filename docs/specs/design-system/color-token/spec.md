---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T10:37:24Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-03T10:45:37Z"
---

# Color Token

## Context

[Design system](../spec.md) docs use swatches to show readers which colour a token produces.

## Blueprint

**Contract:** `packages/design-system-docs/src/components/ColorToken.astro`

**Usage:** [/lab/ds/documentation/color-token](../../../../packages/design-system-docs/src/content/documentation/color-token.mdx)

Color Token is a reusable documentation swatch. The named CSS custom property supplies its fill, and the property name appears beside it.

Its usage page appears under [Documentation](../documentation-layout/spec.md#architecture).

## Scenarios

```gherkin
Feature: Color Token

  Scenario: Read a swatch
    Given a documentation example uses Color Token for a CSS custom property set to blue
    When I open the example
    Then I see a blue swatch with the property's name beside it
```
