---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-22T06:14:54Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-22T06:19:40Z"
---

# Controls

## Blueprint

### Context

A pilot flies with five actions: turn left (`L`), turn right (`R`), forward
(`LR`, also called `F`), and forward while turning left or right (`LF`, `RF`).
Keyboard and touch players reach all five. On touch, each thumb can turn or
burn on its own side without crossing the screen, and the pads show which
controls they hold. Every input source drives the same simulation, so replays and
scores do not depend on how the player flew.

### Architecture

- `packages/core/src/lib/entities/Input.ts` resolves keyboard and pointer input
  into one of the five actions and writes the
  simulation's `InputState` (`leftThruster`, `rightThruster`, `fire`).
- Which engines an action fires depends on the chassis, stabilizers and linked
  engines; `packages/mode-a/src/lib/build-flight.ts` owns that mapping.
- `apps/web/src/components/controls/ThrustPads.svelte` draws the pads in the
  side gutters and turns pointer positions into pad presses. `/lab/controls`
  demonstrates both assemblies over the production starfield.
- [Game screen](../game-screen/spec.md) owns the gutters, gesture containment,
  focus, and clearing input when flight is blocked or paused. This contract owns
  the actions, how input resolves to them, and the pads' arrangement and
  appearance.
- [Options](../options/spec.md) owns the `invertControls` setting; this
  contract applies it.

### Constraints

#### Actions

The table shows actions with inversion off.

| Action     | Keyboard                           | Touch                                |
| ---------- | ---------------------------------- | ------------------------------------ |
| `L`        | `A` / `←`                          | upper pad, left gutter               |
| `R`        | `D` / `→`                          | upper pad, right gutter              |
| `LR` (`F`) | `W` / `↑`, `A` + `D`, or all three | a pad in each gutter, upper or lower |
| `LF`       | `W` + `A`                          | lower pad, left gutter               |
| `RF`       | `W` + `D`                          | lower pad, right gutter              |
- Everything held, from every source, resolves to one action: left only is
  `L`; right only is `R`; forward alone, or anything on both sides, is `LR`;
  forward with left only is `LF`; forward with right only is `RF`.
- Today `LF` and `RF` fire the same engines as `LR` on every chassis, so the
  `InputState` contract and replay input chunks are unchanged. A chassis that
  gives `LF` or `RF` their own engine mapping needs `InputState` and its replay
  schema extended first.
- `invertControls` swaps the player's left and right input before it
  resolves, so `L` and `R` swap, and so do `LF` and `RF`. It never remaps
  engines; the engine mapping sees only the resolved action.
- Thrust comes only from the pads; touches in the central fly area issue no
  action.

#### Automatic weapons command

- The pilot's choice is Auto or Off. Every new run and retry starts in Auto;
  the choice is run-local and survives pause, resume and energy emergency.
- Practice starts in active flight. In modes with an arrival countdown, the
  simulation holds all gameplay through 3, 2 and 1. On the first active tick
  at GO or FIGHT, every actor can engage under ordinary combat rules, even on
  approach. The pilot can toggle weapons from the first active tick in
  Practice, Derelicts, Gauntlet and both ranked and unranked Survival.
  Arena crossings and reinforcements leave firing and toggle eligibility unchanged.
- In active flight, click or tap the operable Weapons flap, or press and
  release either Shift key on its own, to reverse the simulation's choice.
  Shift acts once, on release; holding and repeat do not act. A chord does
  not count: a held Ctrl, Alt, Meta or other Shift blocks it, and a different
  key pressed before release cancels it, including Tab. Thrust already held
  when Shift goes down may continue, including
  repeat. A pointer press before release also cancels the shortcut; a click
  or tap on Weapons still issues its own command.
- An unavailable command is ignored, not queued. Standby, pause, [energy
  emergency](../parts/spec.md#weapon-operation), loss of flight focus or
  visibility, and run replacement cancel any pending Shift. Returning to
  active, operable flight requires a fresh activation.
- [Game Screen](../game-screen/spec.md) owns the flap readout; [Parts](../parts/spec.md#weapon-operation)
  owns weapon execution and the energy check.

#### Touch pads

- Each side gutter holds one pad assembly across its full width: an upper turn
  pad (`L` or `R`) and a lower burn pad (`LF` or `RF`) in the bottom corner, nested at 84%
  of the gutter width and 54% of the assembly height. A 60° seam, sloping 30°
  down from the bezel inward, divides them.
- The assembly stands at the bottom of its gutter, 320 CSS px tall. The pads
  are the only touch thrust; there are no other engine buttons.
- The whole gutter width is touchable. Each pointer maps to the pad under it,
  and a thumb sliding across the seam switches pad without lifting. A
  pointer that leaves the assembly releases its press.
- Independent pointers work together, on one side or both. Release,
  cancellation and lost pointer capture clear that pointer's press.

#### Feedback

- Pads are borderless, disjoint panes of translucent glass that let the stars
  show through. At rest they are blue (`--color-elev-3`), the burn pad denser
  than the turn pad. A lit pad turns to a thin yellow wash
  (`--color-selected`), again denser on the burn pad.
- Held keys and pads contribute lighting cues together, independently of
  inversion and engine output. Each turn key or upper pad lights its own
  upper pad. Holding turns on both sides also lights both lower pads.
  Either lower pad or the forward key (W or ↑) lights both lower pads.
  Only cues from controls still held are visible.
- Each pad carries a white (`--color-text`) two-line marking, an arrow and a
  caption (`◀ TURN · LEFT ENGINE`, `▶ TURN · RIGHT ENGINE`,
  `▲ BURN · BOTH ENGINES`), set at the same distance from the screen edge on
  both pads.

## Contract

### Definition of Done

- Every combination of held keys and pads resolves to the action the
  resolution rule gives, from keyboard, touch and both together.
- `L` fires the left thruster, `R` the right, and `LR`, `LF` and `RF` both;
  `invertControls` swaps left and right input, never engine outputs.
- Touches in the central fly area issue no action.
- A pointer sliding across the seam switches pad without lifting; leaving
  the assembly, release, cancellation and lost capture clear that pointer's
  press; independent pointers combine.
- Keyboard and touch follow the same pad feedback rules.
- Each side gutter shows the pad assembly with the arrangement, glass
  states and markings above.
- Each assembly stands at the bottom of its gutter, 320 CSS px tall; no
  other touch control fires an engine.

### Regression guardrails

- Recorded thrust inputs resolve to the same thrust actions on replay.
  The weapons command is separate from recorded thrust input.
- Keyboard play needs no pointer, and touch play needs no keyboard.
- Blur, a hidden page, pause and loss of flight suitability clear every held key
  and press before another simulation step. See [Game Screen coverage and recovery](../game-screen/spec.md#coverage-and-recovery).

### Scenarios

```gherkin
Scenario Outline: Each input reverses the same run-local choice
  Given active flight in Practice with weapons in Auto
  When I activate Weapons using <input>
  Then weapons switch to Off
  When I activate Weapons again using <input>
  Then weapons switch to Auto

  Examples:
    | input                     |
    | a standalone Shift release |
    | a mouse click             |
    | a touch tap               |

Scenario: Release confirms a standalone Shift, including during thrust
  Given operable Weapons in Auto and a thrust key already held
  When I press and hold either Shift through keyboard repeat
  Then thrust continues and the choice stays Auto
  When I release Shift without another key or pointer press
  Then weapons switch to Off once and thrust continues

Scenario: Shift+Tab moves focus without changing weapons
  Given operable Weapons in Auto
  When I hold Shift, press Tab, then release Shift
  Then focus moves backwards and weapons stay in Auto

Scenario Outline: Only a fresh activation can act after an interruption
  Given operable Weapons in Auto and a pending Shift press
  When <interruption> occurs and ends before I release Shift
  Then weapons stay in Auto through release
  And a fresh standalone Shift press and release switches weapons Off

  Examples:
    | interruption                              |
    | flight standby                            |
    | pause                                     |
    | energy emergency                          |
    | a pointer press away from the Weapons flap |

Scenario: Clicking Weapons with Shift held toggles once
  Given operable Weapons in Auto and a pending Shift press
  When I click Weapons and then release Shift
  Then the click switches weapons Off and release leaves them Off

Scenario Outline: Weapons operate on approach
  Given a <mode> countdown with a ready player weapon and a valid target in range
  When the countdown shows 3, 2 and 1
  Then no actor moves or fires, resources stay fixed and the run clock holds
  When <cue> starts active flight with the player still outside the arena
  Then the weapon fires on the first tick
  When I activate Weapons on approach and cross the boundary
  Then the choice stays Off until I activate Weapons again

  Examples:
    | mode              | cue   |
    | Derelicts         | GO    |
    | Gauntlet          | FIGHT |
    | ranked Survival   | GO    |
    | unranked Survival | GO    |

Scenario: Only a fresh run resets the choice
  Given weapons are Off in active flight
  When I pause and resume
  Then weapons remain Off
  When I start a new run or retry
  Then weapons start in Auto

Scenario: Emergency ignores commands without erasing the choice
  Given weapons are Off in active flight
  When energy emergency begins and I try Shift, mouse or touch
  Then weapons remain Off and no command is queued
  When the emergency ends
  Then the operable flap returns in Off

Scenario: Forward from two thumbs
  Given a touch player in flight
  When they hold the left and right upper pads
  Then the action is LR and both thrusters fire
  And all four pads light

Scenario: Forward while turning
  Given a touch player in flight with inversion off
  When they hold the left lower pad
  Then the action is LF
  And only the two burn pads light

Scenario: Keyboard forward while turning
  Given a keyboard player in flight with inversion off
  When they hold W and A
  Then the action is LF and only the left turn pad and both burn pads light

Scenario: Mixed inputs retain their own cues
  Given a player holding only the left arrow with inversion on
  When they also press the right upper pad
  Then all four pads light
  When they release the arrow
  Then only the right turn pad lights

Scenario: Slide across the seam
  Given inversion is off and a thumb holds the left upper pad
  When it slides onto the left lower pad without lifting
  Then the action changes from L to LF

Scenario: Fly area is inert
  Given a touch player in flight
  When they touch the central fly area
  Then no action is held and no thruster fires

Scenario: Cancelled touch
  Given a thumb holding the right lower pad
  When the touch is cancelled or loses pointer capture
  Then no action is held and no pad lights

Scenario: Focus lost while thrusting
  Given a keyboard player in flight holding a thrust key
  When the game window loses focus
  Then no action is held and no pad lights
  And the Paused dialog opens and the deck is hidden
  And the run stays paused until Resume

Scenario: Inverted controls
  Given invertControls is on
  When the player holds only the left upper pad or only the left arrow
  Then the action is R, the right thruster fires and only the left turn pad lights
```
