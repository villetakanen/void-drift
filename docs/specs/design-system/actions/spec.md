---
generated:
  by: "antigravity/gemini-4-neon-high"
  at: "2026-12-27T09:44:30Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-27T10:41:57Z"
---

# Actions

## Context

Commands, navigation links and part choices share recognizable action and availability states across game and Lab surfaces without sacrificing native browser semantics. Defaulting an unadorned action to the normal action removes modifier boilerplate while keeping explicit variants independent. Separating vertical groups from horizontal action strips keeps spatial layout and directional keyboard expectations predictable across narrow and wide hosts alike.

## Blueprint

**Contract:** `packages/design-system/src/styles/buttons.css`, `packages/design-system/src/ActionGroup.svelte`

**Usage:** [/lab/ds/game-interface/actions](../../../../packages/design-system-docs/src/content/game-interface/actions.mdx)

### Architecture

Commands use native buttons and navigation uses native links. Shared styles communicate action state. Hosts own availability, explanations, activation guards and screen focus policy.

Actions compose into exactly two containers, a vertical group and a horizontal action strip. Each retains its orientation independently of available space. Both preserve native control semantics and support optional directional keyboard navigation.

## Scenarios

```gherkin
Feature: Actions

  Rule: Shared actions distinguish states, variants and pressed behavior accessibly

    Scenario: Default normal action, alias compatibility and reduced motion
      Given a native button or navigation link using the default normal action or its normal-action alias on a supported surface
      When it renders at rest and responds to pointer hover, keyboard focus and held input
      Then both forms behave and present identical recognizable state feedback with visible keyboard focus
      When reduced motion is preferred
      Then state changes complete without motion transitions

    Scenario: Explicit variants remain independent of normal styling
      Given a primary call to action, normal actions and other explicit button and link variants
      When they render across interactive and unavailable states
      Then the primary action stays distinguishable from normal actions
      And each explicit variant keeps its own state presentation without inheriting normal-action styling

    Scenario: Unavailable and error-blocked actions suppress activation
      Given a disabled or aria-disabled native action and an unavailable action marked error-blocked for a correctable prerequisite
      When a user hovers, focuses or attempts to activate either action by pointer, touch or keyboard
      Then neither shows hover or pressed feedback and the host suppresses activation
      And the error-blocked action stays distinct from ordinary unavailability and destructive commands with an associated visible host explanation

    Scenario: Part-choice card omits the ordinary pressed indicator
      Given a pressed ordinary normal action and a pressed part-choice card action with a sanction marker
      When both respond to pointer hover and keyboard focus
      Then the ordinary pressed action displays the pressed indicator while the card action omits it
      And the card action retains shared interaction feedback with its sanction marker tracking the action state

  Rule: Vertical groups and horizontal action strips keep fixed orientation and native semantics

    Scenario: Fixed-orientation containers preserve native semantics and navigation
      Given a vertical group and a horizontal action strip containing native buttons and standalone action links in default native mode
      When available space narrows and a user presses arrow keys or Tabs through either container
      Then each container retains its orientation and DOM order without stacking or switching axis
      And directional keys remain unhandled while buttons and standalone action links keep their native roles, Tab stops, visible focus, screen-reader reading compatibility and native keyboard, pointer and touch activation
      And optional group labeling adds no menu, toolbar or application role while the host retains initial focus, trapping and restoration policy

  Rule: Optional directional navigation moves visible DOM focus across eligible nearest-group actions

    Scenario: Navigate vertically through wrapped descendants, skip ineligible items and wrap by default
      Given a directional vertical group whose nearest-group eligible actions include wrapped buttons and standalone action links, alongside disabled, aria-disabled, hidden, inert, non-tabbable and nested-group actions
      When a user presses Down, Up, Home, End and then Down past the last eligible action
      Then visible DOM focus skips ineligible and nested-group actions, moves across nearest-group eligible actions without activating, reaches first on Home and last on End, and wraps by default
      And Tab and Shift+Tab still move through and leave the group in DOM order with native activation and aria-disabled Tab discovery preserved

    Scenario: Navigate a horizontal action strip with RTL direction and optional clamping
      Given a directional horizontal action strip configured to clamp in a narrow container
      When a user presses Right past the last eligible action in LTR and presses Left then Right from the first eligible action in RTL
      Then the strip retains horizontal navigation regardless of width, clamps at the LTR boundary and moves forward on Left and back on Right in RTL

    Scenario: Isolate nested controls, modified keys and empty containers
      Given a directional container holding a nested action container, an editable control and a composite widget, plus an empty directional container
      When a navigation key uses a modifier, originates in a nested control, or is pressed in an empty container
      Then the outer or empty container leaves the key unhandled without suppressing browser defaults

  Rule: Canonical Actions guide demonstrates shared actions and both containers

    Scenario: Inspect the canonical Actions guide
      Given the canonical Actions guide at /lab/ds/game-interface/actions
      When a reader inspects its examples and documentation
      Then it demonstrates default normal actions across surfaces and states, explicit variants, unavailable and error-blocked actions with explanations, and part-choice cards with sanction markers
      And it documents the shared contract and demonstrates native and directional vertical groups and fixed-orientation horizontal action strips with skipping, wrapping and clamping
```
