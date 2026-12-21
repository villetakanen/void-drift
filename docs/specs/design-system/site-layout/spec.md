---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-21T15:47:54Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T15:50:56Z"
---

# Site layout

## Context

Site layout keeps the header and navigation in place while an article or tool scrolls. The Field Guide and [Design system](../spec.md) documentation use two columns. Lab tools can add an inspector beside the main region.

## Blueprint

**Contract:** `packages/design-system/src/styles/site-layout.css`

**Usage:** `/lab/ds/site-layout` · `packages/design-system-docs/src/content/site-layout.mdx`

The shared library supplies native CSS that lays out the initial HTML without JavaScript or a dependency on the documentation app. Sites supply the [Page header](../page-header/spec.md) and [Tray](../tray/spec.md), including destinations, index data and current link. Each host sets its document metadata, viewport policy, main content layout and inspector contents.

A documentation page can use [Documents grid](../documents-grid/spec.md) inside its main region.

## Scenarios

```gherkin
Feature: Site layout

  Rule: The header spans the site above its scrolling regions

    Scenario: Read a Field Guide page without an inspector
      Given the Field Guide supplies a header, Tray and article
      When the page opens
      Then the header spans the full width with spacing-sm vertical and spacing-md horizontal insets
      And below it the Tray occupies 250px and the article region takes all remaining width

    Scenario: Work beside a Lab inspector
      Given a Lab page supplies an inspector
      When the page opens
      Then the row below the header contains a 250px Tray, a flexible main region and a 300px inspector in that order

    Scenario Outline: Scroll a long region
      Given a page <layout> has overflowing content in each region below the header
      When I scroll the <region> vertically
      Then its content moves while the header and the other regions stay in place

      Examples:
        | layout               | region      |
        | without an inspector | Tray        |
        | without an inspector | main region |
        | with an inspector    | Tray        |
        | with an inspector    | main region |
        | with an inspector    | inspector   |

  Rule: The host arranges content within the main region

    Scenario: Read documentation with a margin note
      Given a documentation page supplies a Documents grid with prose and a margin note
      When the page opens without an inspector
      Then the prose and note appear together inside the main region
```
