---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-02T04:21:14Z"
verified: []
---

# Documentation layout

## Context

Readers move between the Design system overview and individual references. A fixed shell keeps navigation in the same place and puts explanations and live examples together in the document.

## Blueprint

### Architecture

The [Design system](../spec.md) collection route wraps each rendered MDX entry, including the overview, exactly once in `DesignSystemLayout`. The layout places a full-width [Page header](../page-header/spec.md) above the [Tray](../tray/spec.md) and main document, with no shell inspector. Entry identity and navigation state vary without changing this structure.

The shell applies the shared [Documents grid](../documents-grid/spec.md) once to `main` or its content wrapper. The grid governs placement within the document, not the shell. The shell applies [Typography’s prose rules](../typography/spec.md#rules) on every page, without opt-in.

The layout supplies Tray’s `activeHref` from the current path. It selects the most specific eligible destination that matches the path exactly or as a slash-delimited prefix. Only Overview and published Design system destinations are eligible.

### Constraints

- Every entry supplies authored prose in its main document; it may embed live specimens alongside that prose. Supplementary details belong in the document, not in shell chrome.
- Entries supply document content only. They neither instantiate the shell nor configure it through presentation flags, shell classes or named shell slots.

## Scenarios

```gherkin
Feature: Documentation layout

  Scenario: Read details in the shared shell
    Given Overview, Logomark and Typography are published collection entries
    When I open each page
    Then each renders one full-width Page header above the Tray and main document, with no inspector rail
    And Logomark explains its mark conversion in the main document
    And Typography describes its type and Canvas references in the main document

  Scenario: Browse Design system documentation
    Given I am on the overview at /lab/ds
    When I inspect the labelled tray navigation
    Then the first link is Overview to /lab/ds, and only Overview is marked current
    And the Components group lists the published entries in their relative display order, excluding Overview
    And the tray contains only Overview and the Components group, with no footer links
    When I follow Tray to /lab/ds/tray
    Then only Tray is marked current
```
