---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-24T09:31:39Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-24T09:31:55Z"
---

# Documentation layout

## Context

The Design system documentation is the executable reference for Void Drift’s visual and interaction language. It brings design guidance, usage examples and working specimens together in a single browsable collection.

The documentation layout gives that collection a consistent structure. It establishes how subjects are organised, how individual guides are presented and how their relationship to the wider system is made visible.

## Blueprint

### Architecture

The [Design system](../spec.md) collection route wraps each rendered MDX entry, including the overview, exactly once in `DesignSystemLayout`. The layout places a full-width [Page header](../page-header/spec.md) above the [Tray](../tray/spec.md) and main document, with no shell inspector. Entry identity and navigation state vary without changing this structure.

The shell applies the shared [Documents grid](../documents-grid/spec.md) once to `main` or its content wrapper. The grid governs placement within the document, not the shell. The shell applies [Typography’s prose rules](../typography/spec.md#rules) on every page, without opt-in.

The layout supplies Tray’s `activeHref` from the current path. It selects the most specific eligible destination that matches the path exactly or as a slash-delimited prefix. Only Overview and published Design system destinations are eligible.

Each guide’s folder in the [collection](../spec.md#architecture) determines its subject. The Tray preserves collection display order within each subject.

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
    And the tray has no footer links

  Scenario Outline: Find and read a guide by subject
    Given the viewport is <width> pixels wide
    When I browse the Design system Tray
    Then I can reach every guide under Foundations, Game interface, Game art, Tools and publications, or Documentation
    And each guide label is fully readable
    And Game art groups hull shades, engines, weapons and cockpits together
    When I follow a guide
    Then its page header uses the same guide title and only its Tray link is marked current
    And the Design system section of the Lab index links that title to the same page

    Examples:
      | width |
      | 1280  |
      | 1600  |
```
