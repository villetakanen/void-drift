---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-21T15:56:50Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-21T16:18:31Z"
---

# Tray

## Context

Tray is a quiet navigation column beneath the [page header](../page-header/spec.md).
It uses the base surface and neutral resting links selected in the original `/lab/ds/tray`
design reference. The Design system and Lab layouts use it; Design studies
retain their own navigation. Field Guide also uses Tray for its index,
article destinations and title-screen return link.

## Blueprint

**Contract:** `packages/design-system/src/Tray.svelte`

**Usage:** [/lab/ds/tray](../../../../packages/design-system-docs/src/content/tray.mdx)

Tray renders only host-supplied navigation; the host owns routing, current-page
resolution, sizing and scrolling.

### Architecture

- `packages/design-system/src/Tray.svelte` renders a navigation landmark with the
  supplied accessible `label`. Its typed inputs provide leading `links`, labelled
  `groups` with their own links, and optional trailing `footerLinks`. Links have
  a label and href. Tray preserves the supplied order of links and groups and
  sets `aria-current="page"` only on links whose href equals `activeHref`.
- The [Documentation layout](../documentation-layout/spec.md#architecture), [Lab](../../lab/spec.md)
  and [Field Guide](../../game/field-guide/spec.md) each supply their own
  destinations and current selection.
- The canonical page at `/lab/ds/tray` uses Tray in a
  [Component frame](../component-frame/spec.md). The demo host supplies the
  Structure and Controls groups to illustrate anatomy.
- Presentation uses shared tokens from `packages/design-system/src/styles/tokens.css`;
  [Colour roles](../colour/spec.md) owns the scoped neutral-link exception.

### Constraints

- Links use sentence-case UI type and `--control-min-height` targets; group
  headings use smaller muted text and extra spacing between groups.
- The current page has selected text and a single leading edge using
  `--state-selected-indicator-width`; resting rows reserve that edge width.
  Hover uses `--color-surface-hover` without overriding the current-page cue.
- Keyboard focus is independent of selection and uses `--color-focus-ring`,
  `--focus-ring-width` and `--focus-ring-offset-inset`. Links follow native
  tab order and Enter activation; group headings are noninteractive.

## Scenarios

```gherkin
Feature: Tray

Scenario: Render host-supplied navigation
  Given the host supplies the label Library, a leading Browse link, a Topics group with Maps then Charts, and a trailing Help link
  And the host supplies the Charts href as activeHref
  When Tray renders
  Then the Library navigation shows Browse, the Topics heading, Maps, Charts, and Help in that order
  And only Charts has aria-current="page"

Scenario: Give a secondary group less visual emphasis
  Given the host supplies Browse followed by the Topics and Reference groups
  And the host marks only Reference as secondary
  When Tray renders
  Then the gap before Reference is larger than the gap before Topics
  And resting Reference links use smaller type than resting Topics links and the same text colour

Scenario: Read and operate Tray
  Given a live rail or the framed Tray demo at a viewport of at least 1280px
  When I inspect the link rows and group headings
  Then the links use sentence-case UI type and have a minimum height of 44px
  And the smaller muted group headings are separated from preceding links by extra space
  And the current link has a single leading edge whose width is reserved on resting links
  When I hover a link
  Then a light surface wash appears and the current-page cue remains visible
  When I Tab through the tray
  Then each link including the current page receives a visible inset focus outline in document order
  And group headings are skipped
  And Enter activates the focused native link

Scenario: Preserve layout and adoption boundaries
  Given a Design system or Lab page at a viewport of at least 1280px with overflowing rail and main content
  When I scroll the rail and then scroll the main content
  Then each scrolls independently and the rail remains 250px wide
  And the full-width Page header and logo stay above both with unchanged geometry
  When I open Design studies or the playable game
  Then those layouts retain their own navigation without adopting Tray

Scenario: Inspect the canonical example
  Given the canonical Tray page at /lab/ds/tray
  When I inspect the framed demo and its documentation
  Then one example uses the same Tray component as the live Design system and Lab rails
  And the host sizes the demo to 256px within the available frame width
  And the page documents the anatomy, typed links and groups, activeHref and accessible label
  And it explains the states, accessibility, keyboard behavior and consumed shared tokens with their source values
  And routing, sizing and scrolling are host responsibilities
```
