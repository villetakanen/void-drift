---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-02T19:20:07Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-09T14:11:23Z"
---

# Field Guide layout

## Context

Readers move between the index and articles in the [Field Guide](../spec.md).
The guide supplies its own identity, destinations and reading content within
an established documentation shell pattern.

## Blueprint

The index and articles follow the Design system’s
[Documentation layout](../../../design-system/documentation-layout/spec.md)
shell pattern: a full-width [Page header](../../../design-system/page-header/spec.md)
above the [Tray](../../../design-system/tray/spec.md) and main content. The guide
follows the same shell presentation and responsive policy, including the
[rail sizing and scrolling pattern](../../../design-system/tray/spec.md#scenarios).

The header uses Field Guide as the site identity. The index supplies no page
name. An article supplies its title as the page name and `/field-guide` as the
site link. The shared mark returns to the game's title screen.

The shell labels the Tray “Field Guide navigation” and supplies “Field Guide”
(`/field-guide`) and “Title screen” (`/`), in that order, then an “Articles”
group linking each published article by title. The shell sets the current
destination from the page path, ignoring a trailing slash.

The index and article body use shared [reading typography](../../../design-system/typography/spec.md#rules).
The shared prose measure limits the reading column, not the shell. In the
reading column, [article provenance](../spec.md#article-provenance) appears in
a footer below the body and outside the prose treatment. Return links beneath
the article use the shared ordinary-link defaults.

## Scenarios

```gherkin
Feature: Field Guide layout

  Scenario: Follow an article from the Tray
    Given a reader is on the Field Guide index
    When they follow a published article’s link in the Tray
    Then the article opens and only its Tray link is marked current
```
