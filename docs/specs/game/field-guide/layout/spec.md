---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2027-01-01T08:55:46Z"
verified:
  - by: "human:ville-takanen"
    at: "2027-01-01T09:19:11Z"
---

# Field Guide layout

## Context

The [Field Guide](../spec.md) index and articles follow the Design system’s
[Documentation layout](../../../design-system/documentation-layout/spec.md) shell model.

## Blueprint

### Architecture

| File | Responsibility |
| --- | --- |
| [index.astro](../../../../../apps/web/src/pages/field-guide/index.astro) | Astro generates the Field Guide index from the [`fieldGuide` content collection](../../../../../apps/web/src/content.config.ts). |
| [FieldGuideLayout.astro](../../../../../apps/web/src/layouts/FieldGuideLayout.astro) | Implements the shell for Field Guide pages. |
| [field-guide.ts](../../../../../apps/web/src/lib/field-guide.ts) | Loads published article entries for the index and article routes. |
| [chapters.json](../../../../../apps/web/src/content/field-guide/chapters.json) | Supplies the editorial grouping and order. |
| [field-guide-chapters.ts](../../../../../apps/web/src/lib/field-guide-chapters.ts) | Maps the chapter configuration and published entries to Tray groups and links. |

## Scenarios

```gherkin
Feature: Field Guide layout

  Scenario: Find an article in a chapter
    Given a published article belongs to a chapter
    When a reader opens the Field Guide
    Then the Tray lists the article under that chapter

  Scenario: Follow an article from the Tray
    Given a reader is on the Field Guide index
    When they follow a published article’s link in the Tray
    Then the article opens and only its Tray link is marked current
```
