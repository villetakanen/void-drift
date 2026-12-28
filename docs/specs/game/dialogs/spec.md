---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-14T07:07:46Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-14T07:28:59Z"
---

# Dialogs

## Context

Dialogs isolate the covered stage so the player can act without accidentally
operating the game behind it. A dialog interrupts a stage by covering the game
(or another live view) and requiring attention before the stage carries on.

## Blueprint

### Architecture

`packages/design-system/src/Dialog.svelte` and `packages/design-system/src/styles/surfaces.css`
implement the shared [dialog appearance](../../design-system/spec.md#surfaces-and-layers),
shown in a live, keyboard-operable demo at `/lab/ds/foundations/surfaces`.

Every dialog uses `Dialog.svelte`; no other shared component sets `role="dialog"`.
Props: `label` (accessible name), `onclose` (Escape calls it; omit it where
closing is not allowed), `returnFocus` (default true), `class` (extra panel
classes), and the content.

Structure: the host is positioned and holds two siblings, the stage (`data-stage`) and the
dialog. The dialog renders `.dialog-layer` (`--layer-overlay`) with the scrim and a `.panel`
that is `role="dialog"`, `aria-modal="true"`, named by `label`, `tabindex="-1"`.

In FlightDeck the stage is `.flight-stage-layer`: the canvas and the deck.

### Constraints

#### What counts as a dialog

| Dialog       | Screen                    | Label          | Escape           | Focus on open                                     |
| ------------ | ------------------------- | -------------- | ---------------- | ------------------------------------------------- |
| Paused       | game, builder test flight | "Paused"       | same as Resume   | Resume                                            |
| Run complete | game, custom survival     | "Run complete" | does nothing     | Return to launch source; for a ranked result, the dialog until its best check resolves, then Initials for a new best, else the launch source |

Not dialogs:

- Status messages (`.flight-message`, builder and leaderboard notices) announce; they don't
  interrupt. They are `role="status"` and never take focus.
- The Motion instrument's overlay pane is a disclosure: a menu button opens a pane over the
  instrument, which stays the subject. It keeps its own behaviour (motion-instrument.md): focus
  moves to its close button, Escape closes it and returns focus to the menu button.
- The opening screen is a normal game menu, with the shared scrim appearance but no modal behavior.
- Welcome in the [viewport notice](../../design-system/viewport-notice/spec.md) is also nonmodal.

A modal Interruption follows stage isolation and focus rules without exposing
covered actions. [Game Screen](../game-screen/spec.md#coverage-and-recovery)
governs when Interruption takes precedence over Pause and when Resume is allowed.
Run complete keeps its dialog and focus behavior at unsuitable sizes.

#### Pause content boundary

The Pause dialog contains run actions and navigation only. Settings controls
never appear inside it: no preference switches, sliders, selectors or embedded
settings panels, including experimental features such as
[Speed camera](../camera/speed-camera/spec.md). Its control belongs exclusively
to [Options](../options/spec.md). The Settings action navigates
to the separate Options page; it does not reveal settings inside the dialog.

#### Modal isolation and focus

- **Stage inert.** On open the stage gets `inert`. Nothing in it can be focused, clicked or
   found by assistive technology. Each dialog releases its hold on close. If dialogs
   overlap, the stage stays inert until the last hold is released.
   Returning from run complete opens the nonmodal launch-source screen or its Welcome.
- **Page isolation.** Siblings along the dialog's ancestor path are inert, including the
   page header. Tab and Shift+Tab wrap within the dialog, and focus cannot move outside it.
   Existing inert state is preserved and counted across dialog handovers. When
   Interruption takes over from Pause, move focus into the active notice without
   reactivating the deck or leaving Resume reachable.
- **The deck hides.** Parts marked `data-deck` inside an inert stage are
   `visibility: hidden`: instruments, thrust pads, [Pause and Weapons flaps](../game-screen/spec.md)
   (including passive or emergency readouts) and info rows.
- **The scrim shades the stage.** A `scrim-stage` takes `--scrim-filter` and a `--scrim-tint` colour
   blend, and the scrim layer carries `--scrim-surface`: the game reads as an offline feed behind
   the panel, its colours kept but pulled toward hue 290.
- **Focus moves in.** On open, focus moves to the element marked `data-autofocus`, else the
   first control in the panel, else the panel itself. Content that is still loading may mark itself
   `data-hold-focus`: focus then rests on the panel, and the content places it when it is ready,
   only if the player has not moved it.
- **Focus returns.** On close, focus returns to the element that had it when the dialog opened,
   if it is still in the page and not inert; otherwise it stays where the page puts it. The stage
   is released before focus returns, so a control inside the stage can take it back.
   `returnFocus={false}` allows a caller to hand focus to the game instead.
- **Escape.** Escape closes a dialog only where closing is allowed (`onclose` given).
   During play, Escape opens Pause. In Pause, an explicit Escape press resumes
   the run just like Resume, including after an interruption once space is
   suitable and the page is in the foreground. Escape never resumes while
   blocked or hidden. Escape does not dismiss Interruption and does nothing on
   Run complete.
- **Motion.** The scrim and the stage filter ease in over `--duration-fast`; with reduced
   motion they appear at once.
- **Contrast.** Muted text on a panel keeps 4.5:1 contrast with the star behind it.

[Browser coverage](../../../../tests/browser/dialogs.spec.ts) illustrates isolation and focus return.

## Scenarios

```gherkin
Feature: Dialogs

  Scenario: Dialog isolation
    Given any dialog is open
    When the player presses Tab repeatedly
    Then focus never reaches the deck or the canvas

  Scenario: Pause and resume from the keyboard
    Given a run in progress with focus on the Pause control
    When the player presses Escape
    Then the Paused dialog opens with focus on Resume
    And the deck is hidden
    When the player presses Escape again
    Then the run resumes and focus returns to the Pause control

  Scenario: Interruption takes over from Pause
    Given the Paused dialog has focus on Resume
    When the viewport becomes unsuitable
    Then focus moves into Interruption and the deck stays inert and hidden
    And Tab cannot reach Resume and Escape does not dismiss Interruption
    When the viewport becomes suitable again in the foreground
    Then focus moves into Pause and the run stays paused
    When the player presses Escape in Pause
    Then the same run resumes

  Scenario: Run complete cannot be dismissed
    Given the run complete dialog is open
    When the player presses Escape
    Then the dialog stays open and the stage stays inert
```
