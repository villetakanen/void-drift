---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-03T12:16:40Z"
verified: []
---

# Documents grid

## Context

Documents grid gives design-system documentation a readable prose column,
room for asides and tables, and full-width space for examples. It adapts to
its host's available width.

## Blueprint

**Contract:** `packages/design-system/src/styles/documents-grid.css`

**Usage:** [/lab/ds/tools-and-publications/documents-grid](../../../../packages/design-system-docs/src/content/tools-and-publications/documents-grid.mdx)

### Architecture

`packages/design-system/src/styles/documents-grid.css` owns the shared CSS component.
The [Documentation layout](../documentation-layout/spec.md) hosts the grid in
its main document. A separate inline-size query wrapper can supply the width
query when needed. [Typography](../typography/spec.md) owns shared prose
styling. [Surfaces and layers](../surfaces/spec.md#panels) owns the panel
treatment of document asides.

The canonical MDX reference at `/lab/ds/tools-and-publications/documents-grid` demonstrates the column
placements and the source-order fallback. Its [collection metadata](../spec.md#architecture)
names the stylesheet and this contract.

### Constraints

- The component fills 100% of its parent's width, including 16px padding on
  all sides. It provides an inline-size container and adapts to that available
  width rather than the viewport.
- At a width of at least `67ch + 67ch / φ + 64px`, the direct content uses a
  three-column grid: 67ch prose, a smaller golden-section gutter of `67ch / φ`
  (about 41.41ch), and an outside column that takes the remainder. The fixed
  64px accounts for both inline padding edges and both 16px column gaps.
  The threshold and tracks use the same `ch` basis.
- In the grid, direct children span all three columns by default. Direct `p`,
  `h1`–`h6`, `ul`, `ol`, `dl`, `blockquote`, and `pre` occupy the prose column;
  `table` spans prose and gutter; `aside` occupies only the gutter.
- Below the threshold, the content uses a flex column in source order.

- The page header and navigation retain their shell layout.
- Placement rules apply to direct children; nested content keeps the layout
  of its own component.

## Scenarios

```gherkin
Feature: Documents grid

Scenario: Follow the parent width
  Given a Documents grid in a parent whose width can change independently of the viewport
  When the parent is resized
  Then the component border box fills the parent's width with 16px padding on every side
  And the layout responds to the inline-size container

Scenario: Fit the three columns at the threshold
  Given an available width equal to 67ch plus 67ch divided by phi plus 64px
  When the document renders
  Then the grid has a 67ch prose column and a gutter of 67ch divided by phi
  And two 16px column gaps separate the three columns
  And the outside column takes all remaining width, including zero at the threshold

Scenario: Place direct content by element
  Given room for the three-column grid
  When a document renders headings h1 through h6, a paragraph, lists, a blockquote, preformatted text, a table, an aside, and a generic example block as direct children
  Then the headings, paragraph, lists, blockquote, and preformatted text occupy the prose column
  And the table spans prose and gutter
  And the aside occupies only the gutter
  And the generic example block spans all three columns

Scenario: Stack content below the threshold
  Given a three-column document at a supported Lab viewport width
  When its container becomes narrower than 67ch plus 67ch divided by phi plus 64px
  Then the content becomes a single flex column in source order

Scenario: Use the shared layout and find its reference
  Given the Design system overview at /lab/ds
  When I follow Documents grid in the Tray
  Then its canonical MDX page opens at /lab/ds/tools-and-publications/documents-grid
  And the overview and reference both get the grid from DesignSystemLayout's main content area
```
