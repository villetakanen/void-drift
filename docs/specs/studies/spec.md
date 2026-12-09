---
generated:
  by: "anthropic/claude-fable-5-2"
  at: "2026-12-06T14:21:31Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-06T14:22:39Z"
---

# Studies

## Context

A study investigates one design question with temporary instruments and
examples. Its findings, reasons and remaining uncertainty are kept as a record
that outlasts that apparatus and later changes to the game, so a reader can
find the study while it is open and after it closes.

Studies at `/lab/studies`, [Lab](../lab/spec.md) at `/lab` and the
[Design system](../design-system/spec.md) at `/lab/ds` are peer sites; the
shared `/lab` prefix does not make Studies part of the Lab.

## Blueprint

- **One source of metadata.** A study's title, question, phase and status are
  written in its MDX frontmatter and nowhere else. The
  [collection schema](../../../apps/web/src/content.config.ts) defines the
  fields and allowed values. The
  [detail page](../../../apps/web/src/pages/lab/studies/[id].astro), the
  [Studies index](../../../apps/web/src/pages/lab/studies/index.astro) and the
  Lab's study highlights all read that entry.
- **Only collection entries are studies.** Standalone reviews, archives,
  utility artwork and other standalone pages are not entries and appear in
  neither listing, even when they use the study layout. The layout shows study
  metadata only when given an entry; it does not infer any from a URL.
- **Closed studies stand alone.** A study that is `accepted`, `ruled-out` or
  `stopped` reads without JavaScript and without live game code. Its findings,
  reasons and remaining uncertainty are static text. Its evidence is versioned
  media (images, recorded clips, image sequences) with captions that give the
  conditions needed to interpret it. Static layout components and native
  browser media controls are compatible with this rule. `open` and `blocked`
  studies may embed hydrated examples.
- **Embedded tools keep their own rules.** A study may embed a Lab instrument
  or a Design system component; that tool's own spec still governs it.
  Experimental styles stay scoped to the example. Simulated or substituted
  conditions are labelled with the example.
- **A conclusion is a proposal.** A study's selection settles the study only.
  Shared behaviour changes after the affected feature's own spec records the
  decision and its scope.

The [study layout](../../../apps/web/src/layouts/StudyLayout.astro) composes
the shared [page header](../design-system/page-header/spec.md) with the
Design studies name, the study title and peer-site navigation. The article
keeps its own H1, phase, status and question. Prose has a bounded reading
width; figures and examples can use the wider page. Interactive study surfaces
follow the
[developer-facing application guidance](../../DESIGN.md#developer-facing-applications).

## Scenarios

```gherkin
Feature: Studies

  Scenario: Close a study
    Given a study becomes accepted, ruled-out or stopped
    When a reader opens its record without JavaScript
    Then its findings, reasons, remaining uncertainty and versioned evidence are available
    And reading the evidence does not depend on live game rendering

  Scenario: Share the study layout without being a study
    Given a standalone review uses the study layout
    When a reader browses the Studies index and the Lab's study highlights
    Then the review appears in neither listing
    And the review page shows no study metadata inferred from its URL

  Scenario: Adopt a proposal
    Given a study selects a proposal
    When the project adopts it
    Then the affected feature's own spec records the intended change and its scope
    And study selection alone does not change shared behaviour
```
