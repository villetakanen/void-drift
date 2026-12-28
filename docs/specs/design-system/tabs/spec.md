---
title: "Tabs"
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-24T15:52:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-24T16:51:11Z"
---

# Tabs

## Context

Tabs are a group of HTML buttons that control which content panel is visible. Each button represents one panel. Selecting a tab displays its associated panel in the shared content area. Form values use value controls, commands use buttons and page navigation uses links.

## Blueprint

**Contract:** [`packages/design-system/src/Tabs.svelte`](../../../../packages/design-system/src/Tabs.svelte)

**Usage:** [/lab/ds/game-interface/tabs](../../../../packages/design-system-docs/src/content/game-interface/tabs.mdx)

### Architecture

[Design system](../spec.md) · [Tokens](../../../../packages/design-system/src/styles/tokens.css)

- The component follows the WAI-ARIA Authoring Practices tabs pattern. The row, tabs and panels expose tablist, tab and tabpanel semantics.
- The component binds the selected tab ID to the host and links each tab to its panel. The host supplies the selected panel’s content.
- The row has one cut-button outline with straight dividers. The selected tab uses the selected colour. Other available tabs use `--color-elev-2` with a faint action tint on hover. Keyboard focus uses the shared inset ring. The component draws no surface around the panel.
- Each tab starts with its name. By default, up to two short facts appear at the opposite end, stacked in caption text. Facts use muted text when unselected and on-brand text when selected. The row may omit facts. With or without facts, the row is one button tall and its text never wraps. The panel holds richer content. The tab label supplies its accessible name and its facts supply its accessible description.
- An unavailable tab has a transparent fill, a `--color-elev-2` border and muted text at full opacity. It receives keyboard focus so its facts are readable. Hover gives no feedback, and pointer and keyboard activation have no effect. If the selected tab becomes unavailable, it stays selected until another available tab is activated.
- Use manual activation when opening a panel is slow or consequential.
- Tabs fit their content and never shrink. When the row overflows, it scrolls horizontally to reveal the focused tab. The host and page retain their widths. `stretch` shares the host width between tabs.
- The Lab guide demonstrates facts, unavailable tabs, automatic and manual activation, overflow and stretching. Focus and reduced motion follow shared foundations.

## Scenarios

```gherkin
Feature: Tabs

  Scenario: Navigate a row with default automatic activation
    Given the selected tab is the row’s single tab stop
    When I enter the row and use Left or Right Arrow
    Then focus wraps at either end and selects each available tab it reaches
      And Home and End focus the first and last tabs
      And Tab moves focus to the panel

  Scenario: Open a ship workspace
    Given the Hangar offers sibling ship workspaces
    When I activate another ship tab
    Then Tabs exposes its associated workbench panel
      And the row exposes the ship tabs as a tablist

  Scenario: Choose a workspace with manual activation
    Given the Hangar ship workspaces use manual activation and the first ship is selected
    When I press Right
    Then focus moves without changing the selected panel
    When I press Enter or Space
    Then the focused tab and its associated panel become selected

  Scenario: Inspect an unavailable ship workspace
    Given the next ship tab is unavailable
    When I move focus to it with Right Arrow and press Space
    Then its name and facts are accessible and the current ship panel stays selected

  Scenario: Preserve an unavailable selection
    Given the selected tab becomes unavailable
    When the row redraws
    Then its selected value stays unchanged
      And an unavailable tab cannot be newly activated

  Scenario: Inspect overflowing tabs
    Given a tab row wider than its host
    When keyboard focus reaches an offscreen tab
    Then the row scrolls that tab into view without widening the host
```
