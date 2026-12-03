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

Color Token is a reusable documentation swatch. The named CSS custom property supplies its fill, and the property name appears beside it.

Its MDX reference is at `/lab/ds/color-token` under [Helpers](../documentation-layout/spec.md#architecture).

## Scenarios

```gherkin
Feature: Color Token

  Scenario: Read a swatch
    Given a documentation example uses Color Token for a CSS custom property set to blue
    When I open the example
    Then I see a blue swatch with the property's name beside it
```
