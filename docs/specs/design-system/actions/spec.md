---
generated:
  by: "antigravity/gemini-4-neon-high"
  at: "2026-12-26T14:34:38.237Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T15:21:58Z"
---

# Actions

## Context

Commands, navigation links and fitting cards share recognizable action and availability states. Making `.btn` alone the complete normal bracketed action ensures native buttons and navigation links render consistently on every supported surface without extra modifier classes or browser-default button chrome, while explicit variants remain opt-in and visually independent.

## Blueprint

**Contract:** `packages/design-system/src/styles/buttons.css`, `packages/design-system/src/ActionGroup.svelte`

**Usage:** [/lab/ds/game-interface/actions](../../../../packages/design-system-docs/src/content/game-interface/actions.mdx)

### Architecture

Shared definitions live in `packages/design-system/src/styles/buttons.css`, `tokens.css` and `packages/design-system/src/ActionGroup.svelte`; `/lab/ds/game-interface/actions` demonstrates action states and live group navigation. The accepted reference is `/lab/studies/buttons-2026-11-11#whole`.

- Actions include commands and navigation. Commands use native buttons; navigation uses native links. Use a single filled call to action alongside normal actions. Buttons have cut corners and a minimum 44px target. Compact editing modes and standalone pressed tools follow the separate developer-only [Toolbar contract](../toolbar/spec.md).
- Bare `.btn` binds the normal action pane to `--button-ground` and its brackets to `--btn-edge`.
- `.btn.btn-filled` retains its lime fill and pointer brightness; held it dims to 0.85 brightness. Keyboard focus draws dark 2px brackets inset 3px and suppresses the shared focus ring.
- Unavailable normal (`.btn` or `.btn.btn-normal`) and filled (`.btn.btn-filled`) actions have no fill (transparent, without browser-default fill), a muted label and full-opacity brackets; the normal action keeps `--color-bracket` brackets and the filled button's brackets remain lime. This frame is the one exception to lime marking what can be acted on or selected. Unavailable controls do not respond visually to a pointer.
- `.btn-blocked` adds a 12% alert-role background tint to an unavailable normal (`.btn` or `.btn.btn-normal`) or filled (`.btn.btn-filled`) action. Its brackets use the alert role at 65% opacity; its label mixes 65% alert with 35% muted text in sRGB for a subdued red. Geometry and disabled behavior remain unchanged; ordinary unavailable actions retain their muted labels and frames. This error-blocked state means a correctable prerequisite prevents the action; ordinary unavailability (including a launch already underway) has no alert tint. It has no hover or pressed feedback and stays non-activatable. It is distinct from danger actions, which command a destructive operation. Hosts supply a visible explanation and associate it with the affected action.
- `.text-link` uses lime text and a 1px underline at 20% lime; hover, focus and held brighten the line to full lime. Unavailable links have muted text and no line. Owners suppress activation of `aria-disabled` links.
- Bracket and underline changes ease over the fast duration; reduced motion removes transitions.
- Standalone action links (`.text-link.action-link`) have the same minimum height, padding, typography and group width as buttons, with underlined link appearance and a visible focus outline. Sentence links retain inline geometry.
- Vertical groups retain 8px gaps. Existing strip groups remain on a void surface and stack below 580px of host width. Preserve DOM and tab order.

Survival countdown uses Saira Stencil 700 outlines (SIL OFL), in Android green, as transient run-status information.

#### Part-choice frames and sanction marker

The `.btn-card` variant of a normal action (`.btn.btn-card` or compatible `.btn.btn-normal.btn-card`) keeps the cut shape, brackets, pointer, keyboard focus, held feedback and transitions, with a transparent resting body and no pressed underline. Its composed owner supplies the fitted or blocked fill. An `unsanctioned-band` is as wide as the button corner cut, uses the host's `--btn-edge`, and follows that edge through dim, lit and red states. `/lab/ds/game-interface/actions` demonstrates these shared definitions.

#### Action-group navigation

- `ActionGroup` composes native buttons styled with `.btn`, button-styled links and standalone links styled with `.text-link.action-link`, retaining their native semantics and activation. Its wrapper is a group with an optional `label`; grouping supplies neither menu, toolbar nor application semantics.
- `navigation="native"` is the default: layout only. Directional navigation is opt-in through `navigation="directional"`; existing CSS groups stay native.
- `layout` is `vertical` (default), `horizontal` or `strip`. Vertical uses Up/Down; horizontal uses Left/Right, following visual direction in RTL. Strip uses the existing 580px container threshold and switches to Up/Down when stacked. Horizontal stays in one row. DOM and Tab order stay unchanged.
- Home/End focus the first/last available action. `wrap=true` (default) cycles at the ends; `false` clamps there. Movement changes real DOM focus without activating or selecting. Keyboard focus uses the shared visible focus state.
- All available actions retain normal Tab stops. Tab and Shift+Tab leave the group normally. Enter and Space keep native button/link activation behavior; pointer and touch activate directly. The group never sets initial focus, traps focus or restores it: the screen/dialog owns those policies.
- Arrow traversal skips disabled, `aria-disabled`, hidden, inert and non-tabbable actions. `aria-disabled` actions may retain native Tab discovery; their owner suppresses activation. Empty groups do not capture keys.
- Only unmodified navigation keys originating on an available action in this group are handled. Nested groups, editable controls and composite widgets keep their own keys. Only handled keys suppress browser defaults.
- Screen-reader reading keys remain available through native semantics; operation through Tab and native activation is sufficient without arrows.

### Constraints

- Commands use native buttons; navigation uses native links, in sentences or action groups.
- Bare `.btn` owns the default normal-action contract; `.btn.btn-normal` remains a backward-compatible alias.
- Explicit variants (`.btn-filled`, `.btn-ghost`, `.btn-danger`, `.btn-link`, `.text-link`) retain independent ownership for existing consumers rather than inheriting normal-action defaults.
- A primary action is visually distinct from normal actions, and normal, filled and unavailable actions share the cut shape and bracket language.
- Hosts suppress unavailable activation while shared definitions own visual states; focus, hover, held, unavailable, error-blocked and reduced-motion states remain recognizable.
- Part-choice frames and sanction bands follow the shared action edge, and `aria-pressed` retains its indicator outside `.btn-card`.
- DOM and keyboard Tab order survive responsive group layout; directional groups move visible DOM focus while native Tab and activation remain usable.

## Scenarios

```gherkin
Feature: Actions

  Rule: Bare .btn provides the complete normal bracketed action

    Scenario Outline: Render a bare normal action across surfaces and states
      Given a <element> with only the .btn class on a <surface> surface
      When it renders at rest
      Then it displays the cut shape, the <ground> pane supplied by --button-ground without browser-default fill, a regular label and 1px --color-bracket brackets leaving the middle 40% open across top and bottom
      When a pointer moves over it or keyboard focus reaches it
      Then its brackets light to action lime without the shared focus outline ring
      When it is held
      Then its brackets stay action lime and its pane takes a 28% action tint

      Examples:
        | element         | surface | ground      |
        | native button   | void    | elevation 2 |
        | navigation link | void    | elevation 2 |
        | native button   | panel   | elevation 3 |
        | navigation link | panel   | elevation 3 |

    Scenario: Keep .btn.btn-normal markup compatible
      Given a native button or navigation link with both .btn and .btn-normal classes
      When it renders across rest, pointer, keyboard focus, held, unavailable and error-blocked states on the void or a panel
      Then its appearance and state feedback match bare .btn

    Scenario: Inspect an unavailable action
      Given a bare .btn native button or navigation link on the void or a panel that is disabled or aria-disabled
      When it renders and a pointer moves over it
      Then its unavailable frame remains visible with a transparent body, no browser-default fill, a muted label and full-opacity --color-bracket brackets without hover feedback
      And activation remains suppressed

    Scenario: Inspect an error-blocked action
      Given an unavailable bare .btn normal action or .btn.btn-filled action blocked by a correctable prerequisite
      When it renders with the .btn-blocked modifier
      Then a subtle alert tint distinguishes it from ordinary unavailability
      And its label is softened alert-red and its brackets are alert-red
      And it remains without hover or pressed feedback
      And a visible associated explanation identifies the blocking condition
      And activation remains suppressed

    Scenario: Preserve card and pressed behavior on bare .btn
      Given a bare .btn with .btn-card, an unsanctioned-band and aria-pressed set to true, and a separate bare .btn with aria-pressed set to true
      When both controls render and respond to pointer and keyboard focus
      Then the card action keeps the cut shape, brackets, transitions and band edge tracking with a transparent resting body and no pressed underline
      And the non-card pressed action displays the shared pressed indicator

  Rule: Explicit variants remain isolated from normal styling

    Scenario: Identify the primary action
      Given a group of commands with one primary .btn.btn-filled action and bare .btn normal actions
      When the group renders
      Then the primary action uses the filled treatment and the others use normal bracketed actions

    Scenario Outline: Keep explicit variants free of normal styling
      Given a native control with .btn and the explicit <variant> class
      When it renders across rest, hover, keyboard focus, held and unavailable states
      Then it keeps its <variant> appearance, with <focus_treatment> and <unavailable_treatment>
      And normal pane fill, normal brackets and normal state overrides do not leak in

      Examples:
        | variant    | focus_treatment                        | unavailable_treatment                           |
        | btn-filled | inset dark 2px brackets without ring   | transparent body, muted label and lime brackets |
        | btn-ghost  | the shared focus ring                  | the shared disabled fade                        |
        | btn-danger | the shared focus ring                  | the shared disabled fade                        |
        | btn-link   | the shared focus ring                  | the shared disabled fade                        |
        | text-link  | full-lime underline without focus ring | muted text without underline or fade            |

  Rule: ActionGroup preserves native semantics and optional directional navigation

    Scenario: Native grouping preserves browser navigation
      Given an ActionGroup with default navigation
      When I press an arrow key on an action
      Then the group leaves the key unhandled
      And every available action remains in the native Tab order

    Scenario: Navigate without activating
      Given a directional vertical group with an unavailable action between two available actions
      When I press Down on the first available action
      Then visible DOM focus moves to the next available action without activation
      When I press Home and then End
      Then focus moves to the first and then the last available action
      When I press Down
      Then focus wraps to the first available action

    Scenario: Stop at the edge when wrapping is disabled
      Given a directional horizontal group with wrap false
      When I press Right on its last available action in left-to-right layout
      Then focus stays on that action

    Scenario: Follow responsive strip orientation
      Given a directional strip group with its first action focused
      When its host width stacks the group vertically
      And I press Down
      Then focus moves to the next available action in unchanged DOM order

    Scenario: Leave and activate through native controls
      Given a directional group
      When I Tab through its last available action
      Then focus can leave the group
      And native keyboard, pointer and touch activation remain available

    Scenario: Preserve nested and modified key behavior
      Given a directional group containing a nested editable control and another group
      When a key originates in either nested control or uses a modifier
      Then the outer group leaves the key unhandled

    Scenario: Navigation link in an action group
      Given a vertical action group containing a button and a standalone .text-link.action-link
      When the group renders
      Then the link occupies the same width and minimum height as the button
      And it appears as underlined text
      When arrow navigation moves from the button to the link
      Then the link receives visible keyboard focus
      And Enter follows its native destination

  Rule: Canonical Actions guide demonstrates bare default usage and shared variants

    Scenario: Inspect bare default usage and shared variants in the canonical Actions guide
      Given the canonical Actions guide at /lab/ds/game-interface/actions
      When a reader inspects its state specimens, live controls, groups and API documentation
      Then normal actions demonstrate the simplest bare .btn usage without requiring .btn-normal across all supported states (including rest, pointer, held, keyboard focus, unavailable and error-blocked) on both void and panel surfaces
      And bare native buttons display the shared pane and brackets at rest and a transparent frame when unavailable without browser-default fill
      And the guide documents the class, property and ActionGroup API and demonstrates all shared variants (including filled, ghost, danger, link, text-link, error-blocked, part-choice card and sanction-band) and native, vertical, horizontal, unavailable, wrap, no-wrap and responsive group navigation behavior
```
