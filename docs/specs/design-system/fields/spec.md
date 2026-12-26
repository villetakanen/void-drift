---
generated:
  by: "antigravity/gemini-4-neon-high"
  at: "2026-12-26T10:22:38.472Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-26T11:46:15Z"
---

# Fields

## Context

Developer tools, Lab benches and editors routinely collect two kinds of input beside a live preview—often inside a narrow [Side sheet](../side-sheet/spec.md): choosing one value from a longer or dynamic list of named options, and entering an exact number, including negative and fractional values, without slider stepping.

Shared Fields unify labelled native selection and precise numeric entry with one label, hint, unit and feedback treatment. Centralising those controls prevents tools from rebuilding ad-hoc inputs with diverging narrow-column overflow, focus, draft, validation or recovery behaviour, while leaving domain validation, defaults and application timing with each host.

Choose the control that fits the task:

- Use [SegmentedControl](../segmented-control/spec.md) when choosing from a small fixed set of short, mutually exclusive options where seeing every choice at once helps comparison.
- Use labelled native selection when the option list is longer, dynamic, carries long option names in a narrow column, or needs a compact single-row control.
- Use [RingSlider](../ring-slider/spec.md) for bounded numeric scrubbing and stepping, and pair it with an exact numeric field when a parameter benefits from both coarse range adjustment and exact numeric entry.
- Keep [Switch](../switch/spec.md) for independent on/off settings, [Side sheet list](../side-sheet/list/spec.md) for browsable row stacks, and [Initials](../initials/spec.md) for arcade player tags.

## Blueprint

**Contract:** Shared selection and numeric field components and styles in `packages/design-system/src/` (`@void-drift/design-system`).

**Usage:** `/lab/ds/tools-and-publications/fields` (`packages/design-system-docs/src/content/tools-and-publications/fields.mdx`).

### Architecture

Fields provide two native-backed form controls that share one labelled field anatomy—an associated visible label, a native control, an optional hint, an optional unit and an optional feedback message:

- **Labelled native selection** uses a native HTML `<select>` with `<option>` elements, preserving platform option menus, keyboard selection and unavailable (`disabled`) options.
- **Precise numeric entry** uses a native text-entry `<input>` with decimal input semantics (`inputmode="decimal"`) so the user’s draft string—including leading minus signs, decimal points, fractional digits and incomplete or unparseable text—stays intact during editing instead of being silently cleared or normalized by browser number-input sanitization.

| Boundary | Field owns | Host owns |
| --- | --- | --- |
| Selection | Native `<select>` semantics, associated label, hint, unit, feedback slot, narrow-column truncation, focus and disabled presentation | Option list, option labels and availability, selected value, validation and side effects |
| Numeric entry | Native text-entry input, associated label, hint, unit, local draft string while editing, finite-number parsing, commit and cancel triggers, focus, disabled and feedback presentation | Accepted numeric value, display formatting and precision, validation rules, rejection messages, defaults (including any empty-input default), application timing (on commit or while typing) and side effects |
| Paired `RingSlider` | Exact numeric entry and synchronization with host updates without wrapping or altering [RingSlider](../ring-slider/spec.md) | Shared accepted value, slider bounds and step, and preview updates |
| Canonical guide | Executable **Tools and publications** guide at `/lab/ds/tools-and-publications/fields` in [Documentation layout](../documentation-layout/spec.md) | Enclosing layout, [Side sheet](../side-sheet/spec.md) width (`--side-sheet-width`) and preview rendering |

Fields inherit shared visual foundations from [Typography](../typography/spec.md), [Colour roles](../colour/spec.md), [Surfaces and layers](../surfaces/spec.md) and [`tokens.css`](../../../../packages/design-system/src/styles/tokens.css).

The package boundary follows [Design system](../spec.md#architecture) and [Workspace structure](../../../ARCHITECTURE.md#workspace-structure): runtime field definitions live in `@void-drift/design-system` without depending on documentation or consumers. The executable guide lives in `@void-drift/design-system-docs` under `tools-and-publications`, lists its shared runtime files in `defines` and links to this `#architecture` section in `specs`, and stays unreachable from the player entry.

### Constraints

- **Accepted-value integrity:** Every incomplete, unparseable or host-rejected numeric edit leaves the host’s accepted value unchanged, rather than substituting `0`, `NaN` or an unvalidated number.
- **Developer-facing scope:** Designed for mouse and keyboard at 1280 CSS px and up, plus pen on qualifying iPads without relying on hover, under [developer-facing applications](../../../DESIGN.md#developer-facing-applications). Labels, hints, units, feedback, selection affordances and commit or cancel actions remain legible and operable without hover.
- **Narrow Side sheet fit:** Both field kinds fit inside a narrow [Side sheet](../side-sheet/spec.md) without forcing horizontal overflow, clipping the keyboard focus ring or colliding unit text with values or selection indicators.
- **Surface contrast and error cues:** Labels, values, hints, units and feedback satisfy [Colour roles](../colour/spec.md#contrast-on-each-surface) across docked and overlay side sheets and tool surfaces. Invalid feedback pairs the shared alert role with visible host or parse text rather than colour alone.
- **Independent composition:** Pairing a precise numeric field with a [RingSlider](../ring-slider/spec.md) keeps both controls independently usable and preserves each control’s contract.
- **Reduced motion:** State and focus transitions respect `prefers-reduced-motion: reduce`.

## Scenarios

```gherkin
Feature: Fields

  Rule: Labelled native selection fits narrow sheets and preserves unavailable choices

    Scenario: Select from long and unavailable options in a narrow Side sheet
      Given a narrow docked Side sheet contains a labelled native selection field with a hint, an initially selected option longer than the field width, another available option and an unavailable option
      When I inspect the field and focus it by keyboard
      Then the label and hint are visible and associated with the native select
      And the long selected label truncates cleanly without widening the sheet or overlapping the select indicator
      And the shared keyboard focus ring is visible without clipping
      When I open the option list and attempt to select the unavailable option
      Then the unavailable option remains visible and cannot be selected
      And selecting the other available option reports the chosen value to the host

    Scenario: Retain an unavailable selected value until another option is chosen
      Given a native selection field whose currently selected option becomes unavailable
      When the field renders the updated availability
      Then the field keeps displaying that selected value without changing the host value
      When I choose an available option
      Then selection skips unavailable options and updates the host value

    Scenario: Disable a selection field
      Given a native selection field showing a selected value, label and hint
      When the host disables the field
      Then the native select rejects focus, pointer, pen and keyboard changes and keeps its displayed value
      And the field dims to the shared disabled opacity without hover feedback

  Rule: Precise numeric entry supports negative, fractional and incomplete drafts without silent replacement

    Scenario Outline: Commit negative and fractional values
      Given a precise numeric field inside a narrow Side sheet with accepted value `10`, unit `u` and a hint
      When I focus the numeric field by keyboard, replace the text with `<draft>` and commit by <trigger>
      Then the shared keyboard focus ring is visible without clipping while focused
      And the host receives `<proposed>` as the proposed numeric value
      And once the host accepts it, the field shows the accepted value with unit `u` and no error feedback
      And <focus_outcome>

      Examples:
        | draft  | trigger       | proposed | focus_outcome                                     |
        | -12.5  | Enter         | -12.5    | focus stays in the numeric field                  |
        | 0.025  | leaving focus | 0.025    | focus moves to the next control or clicked target |
        | -.75   | Enter         | -0.75    | focus stays in the numeric field                  |

    Scenario Outline: Keep an incomplete draft editable without changing the accepted value
      Given a precise numeric field with accepted value `4.5`
      When I replace the text with `<incomplete>` without committing
      Then the input keeps `<incomplete>` visible for continued editing
      And the host’s accepted value stays `4.5`
      When I continue typing `<rest>` and press Enter
      Then the host receives `<final>` and updates the accepted value

      Examples:
        | incomplete | rest | final |
        | -          | 3.25 | -3.25 |
        | 12.        | 5    | 12.5  |
        | -.         | 5    | -0.5  |

    Scenario: Cancel an uncommitted draft with Escape
      Given a precise numeric field inside an open overlay Side sheet with accepted value `8`
      When I type `-99` without committing and press Escape
      Then the field restores `8`, clears any draft feedback and keeps focus
      And the host receives no commit and the accepted value stays `8`
      And the overlay Side sheet stays open
      When I press Escape again with no uncommitted draft
      Then the overlay Side sheet closes and focus returns to its menu button

    Scenario Outline: Cancel an uncommitted or rejected draft with mouse or pen
      Given a precise numeric field with accepted value `8` and a host rule accepting values from `-64` to `64`
      When I focus the field and replace the text with `15` without committing
      Then a cancel control is visible without hovering
      When I activate the cancel control with <input> without hovering
      Then the field restores `8` and clears any draft feedback without triggering a blur commit
      And the host receives no commit and the accepted value stays `8`
      When I focus the field, replace the text with `120` and leave focus
      Then the accepted value stays `8` and the field keeps `120` with visible rejection feedback
      And the cancel control remains visible without hovering
      When I activate the cancel control with <input> without hovering
      Then the field restores `8` and clears the rejection feedback
      And the host receives no commit and the accepted value stays `8`

      Examples:
        | input |
        | mouse |
        | pen   |

    Scenario: Reject an out-of-range edit and recover by editing
      Given a precise numeric field with accepted value `12` and a host rule accepting values from `-64` to `64`
      When I type `120` and press Enter
      Then the host’s accepted value stays `12`
      And the field displays visible alert feedback explaining the rejection while keeping `120` in the input
      When I leave focus without correcting `120`
      Then the accepted value stays `12` and the rejection feedback remains visible
      When I return to the field, replace `120` with `-24.5` and press Enter
      Then the accepted value updates to `-24.5` and the alert feedback clears

    Scenario Outline: Reject an invalid or incomplete commit and recover by cancelling
      Given a precise numeric field with accepted value `6.25`
      When I replace the text with `<draft>` and press Enter
      Then the host’s accepted value stays `6.25`
      And the input keeps `<draft>` visible with visible alert feedback
      When I press Escape
      Then the field restores `6.25`, clears the alert feedback and keeps focus

      Examples:
        | draft |
        | -     |
        | abc   |
        | 1.2.3 |

    Scenario: Apply host defaults and immediate application timing
      Given a host configures a numeric field with accepted value `2`, default `10` on empty commit and immediate application while typing
      When I replace the text with `-`, then `-4`, then `-4.`, then `-4.5`
      Then the input preserves `-` while the accepted value stays `2`
      And the host applies `-4` immediately when typed
      And the input preserves `-4.` while the accepted value stays `-4`
      And the host applies `-4.5` immediately when typed
      When I clear the field to empty and press Enter
      Then the host applies its default `10` and the field displays `10`

    Scenario: Disable a numeric field
      Given a precise numeric field showing `-4.5` with unit `u` and a hint
      When the host disables the field
      Then the native input rejects focus, pointer, pen and keyboard input and keeps `-4.5`, its label, unit and hint
      And the field dims to the shared disabled opacity without hover feedback

  Rule: A precise numeric field and an independently usable RingSlider stay synchronized with the host and live preview

    Scenario: Drive a live preview from selection, exact entry and a paired RingSlider
      Given a narrow Side sheet beside a live preview contains a native selection field for the preview option
      And a precise numeric field paired with an independently usable RingSlider bound to the same numeric parameter
      When I change the native selection field
      Then the live preview updates to match the selected option
      When I move the RingSlider to `18`
      Then the live preview and the numeric field both update to `18`
      When I enter `18.375` in the numeric field and press Enter
      Then the live preview updates to `18.375` and the RingSlider reflects the host’s `18.375`
      When I enter an out-of-range value `999` in the numeric field and press Enter
      Then the numeric field shows rejection feedback while the live preview and RingSlider stay at `18.375`

    Scenario: Synchronize controls when the host changes values
      Given a live preview has a native selection field with selected option `Orbit`
      And a precise numeric field and a paired RingSlider bound to a shared numeric parameter with accepted value `12`
      And the numeric field holds an uncommitted or rejected draft
      When a host preset or reset changes the selection to `Drift` and the numeric parameter to `0`
      Then the live preview updates to `Drift` and `0`
      And the native selection field displays `Drift`
      And the RingSlider and the numeric field both update to `0`
      And the numeric field clears its stale draft and rejection feedback

  Rule: The Tools and publications guide demonstrates states, control choice and hover-free input

    Scenario Outline: Operate the executable Fields guide without hover
      Given I open `/lab/ds/tools-and-publications/fields` at a <width> CSS px viewport
      When I inspect the guide and operate its narrow Side sheet examples with <input> without hovering
      Then the guide is reachable under Tools and publications in the Design system Tray and on `/lab`
      And it demonstrates labelled native selection with long options, unavailable choices, visible focus and disabled state
      And it demonstrates precise numeric entry with label, hint, unit, negative and fractional edits, an incomplete draft, rejection, recovery, cancellation and disabled state
      And it drives a live preview from a select and an exact numeric field paired with an independently usable RingSlider that stay in sync with host changes
      And it shows a short SegmentedControl example demonstrating when a segmented choice suffices instead of a native select
      And all labels, hints, units, feedback and controls remain readable and operable without hover

      Examples:
        | width | input    |
        | 1280  | mouse    |
        | 1280  | keyboard |
        | 1280  | pen      |
        | 1600  | mouse    |
        | 1600  | keyboard |
        | 1600  | pen      |
```
