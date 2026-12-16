---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T10:57:50Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T11:17:09Z"
---

# Mount Planner

## Context

A visual mount layout must translate into exact code changes. JSON pasted into
a coding-agent prompt carries the layout and its production baseline so the
agent can use the numbers directly and detect intervening changes.

## Blueprint

### Architecture

| Boundary | Responsibility |
| --- | --- |
| Production inputs | [Ships](../../core/ships/spec.md) supplies production chassis geometry, fitting links, crossbar routes, and shared fitting rules, mount transforms and drawing. |
| Planner state | The [Lab](../spec.md) owns `/lab/mount-planner` and its captured Original and editable Draft. Preview fittings and camera state are separate from layout state. The planner is separate from the [Hangar](../../game/hangar/spec.md) and [ShipCAD](../../shipCAD/spec.md). |
| Handoff | The [mount plan schema](../../../../apps/web/src/components/lab/mount-planner/mount-plan.ts) defines the outbound JSON artifact consumed by the coding agent. The planner has no import interface. |

### Constraints

- Draft edits cannot write production definitions, deployed behaviour or player saves.
- Preserve exact ship-local numbers in storage and export. Readout formatting must not quantize geometry.

## Scenarios

```gherkin
Feature: Mount Planner

  Scenario: Open a production chassis
    Given a production chassis with mounts, fitting links and crossbar routes
    When the planner opens that chassis
    Then read-only Original shows the captured production layout and Draft starts from the same layout
    And the chassis is centered and fitted to the view

  Scenario: Switch chassis with an edited draft
    Given a draft has unsaved layout changes and the view is manually panned and zoomed
    When another chassis is chosen
    Then the outgoing draft stays recoverable or the planner asks for a decision before replacing it
    And the newly opened chassis is centered and fitted to the view

  Scenario: Select before moving with mouse or touch
    Given an unselected mount or crossbar midpoint handle in Draft
    When a mouse or touch press travels past the drag threshold before release
    Then the target is visibly selected on press but the gesture changes neither geometry nor history
    When a fresh gesture on the selected target commits a changed pose or route after deliberate travel
    Then the edit needs no separate Move mode and is one undo operation

  Scenario: Leave geometry alone without a deliberate change
    Given a selected mount or crossbar handle in Draft
    When a fresh gesture stays below the drag threshold, is canceled, or ends at the original value
    Then geometry and history are unchanged

  Scenario: Inspect and edit a mount exactly
    Given a mount has a production position more precise than its formatted readout
    When the mount is selected on the ship or by its label
    Then the view identifies the ship-local origin and axes and the inspector shows its identity, exact pose and any mirror partner
    And opening the chassis, selecting the mount and formatting the readout leave stored values unchanged
    When X is set to -12.125 and the angle to 0.53125 radians through keyboard-accessible fields
    Then the same draft used by drag and the rotation control holds those exact values
    And the controls state units and show snapping where it applies

  Scenario: Keep overlapping or off-hull placements
    Given an existing mount in Draft
    When it is moved off the hull or over another mount
    Then the placement remains editable and copyable without changing any mount identity, type or dimensions

  Scenario: Keep a production pair linked
    Given a production mirror pair in Draft
    When either member is moved or rotated to X = -12, Y = -15 and angle = 0.5 radians
    Then its partner has X = -12, Y = 15 and angle = -0.5 radians
    And the pair is identified as production and cannot be unlinked
    And one undo restores both poses and one redo reapplies the edit

  Scenario: Link and unlink a planner-only pair
    Given two distinct unpaired mounts of matching type and dimensions
    When the selected mount is linked to the other
    Then the partner reflects the selected pose across the longitudinal axis as (X, -Y, -angle)
    And the pair is identified as planner-only without adding a fitting link or crossbar
    When the planner-only pair is unlinked
    Then both poses stay in place
    And linking and unlinking each undo and redo as one edit

  Scenario: Fit one Corvette side pair without refitting the other
    Given a Corvette Mk.1 draft with Light ion engines in both side pairs
    When Heavy ion is chosen from the follower in side pair 2
    Then the fitted preview shows Heavy ion in both mounts of pair 2
    And pair 1 and every other fitting stay unchanged, as do the draft geometry, links and routes
    And Copy layout carries the two side-pair choices separately

  Scenario: Choose a valid preview fitting
    Given a draft with a selected mount
    When its fitting choices are opened
    Then only compatible parts are offered, with Empty only where production fitting permits it
    When a choice is made from either member of a production side pair
    Then that choice applies to both members of that pair only, and the draft layout stays unchanged

  Scenario: Inspect the same layout with different preview markings
    Given a draft with an engine-compatible mount and a production crossbar
    When Fitted and Empty are inspected
    Then Fitted shows the chosen parts with slot markings and Empty shows the slot footprints without parts
    And both show crossbar paths and handles and guides from each engine-compatible mount's rear edge along its local negative X, regardless of fitting
    When In-game and the separate fitted flight-scale preview are inspected
    Then In-game shows the unmarked flight drawing and the separate preview uses production flight scale
    And neither shows the guides or crossbar markings or offers crossbar editing

  Scenario: Compare Original and Draft without losing work
    Given Draft moves a mount and reroutes a crossbar from their captured positions
    When Original is inspected and then Draft is shown again
    Then Original shows the captured geometry and routing without allowing layout edits
    And Draft retains its edits, with the same preview fittings and framing in both views
    And changing the preview or camera does not change the layout or fitting choices

  Scenario: Fit both layouts without moving the camera during a drag
    Given automatic framing is active and visible extents differ between Original and Draft
    When a draft drag commits, the view resizes or the preview changes
    Then both layouts fit with padding for the hull, parts and visible markings, including both sets of routes, handles and guides in marked views
    And the transform stays fixed during the drag and refits after commit
    When the view is manually panned or zoomed
    Then automatic framing is off until Fit ship restores it

  Scenario: Route only the selected production crossbar in a rotated view
    Given a production crossbar at X = -40 in a rotated Fitted or Empty view
    When its midpoint handle or keyboard inspector entry is selected
    Then the inspector identifies it by the production secondary mount key and shows its signed X
    When a fresh deliberate drag travels 1.3 ship units forward and also sideways
    Then both bends are at absolute ship-local X = -38.5 and the legs still meet the unchanged mounts
    And the drawn path, handle and framing use that same resolved route
    And no other route, mount, pairing or fitting changes
    And Original still shows X = -40 and one undo in Draft restores X = -40

  Scenario: Snap a numeric route edit at a half-step tie
    Given a selected production crossbar in a marked Draft view
    When a finite X of -38.25 is committed in the keyboard inspector
    Then the stored and displayed X is -38.5, snapping to the nearest 0.5 ship unit with ties away from zero as for dragging
    And a changed field commit undoes and redoes as one edit

  Scenario: Reset layout edits together
    Given Draft has changed mount poses, planner mirror links and crossbar routes
    When Reset is used
    Then the captured poses, links and routes are restored together
    And one undo restores all three sets of edits and one redo reapplies the reset

  Scenario: Copy one complete handoff, not a patch
    Given a draft with edited and untouched mounts, a planner-only pair and a rerouted production crossbar
    When Copy layout is activated twice without changing the draft
    Then each copy writes the same complete JSON document for a coding-agent prompt with no export-only rounding
    And it identifies the exact production chassis and specifies coordinates from the production ship-local origin: production units, +X forward, +Y right and radians with Canvas rotation sign
    And the captured mount baseline preserves every stable identity, group, index, type, dimension, exact pose and production link
    And Draft records every resolved pose, including untouched mounts and both members of each pair, and distinguishes production from planner-only pairs
    And Original and Draft each record every production crossbar's exact absolute X by secondary mount key, with no route for a planner-only pair
    And preview fitting choices are recorded separately from geometry and routing
    And the planner offers no way to load the JSON back into a draft

  Scenario: Copy with the clipboard unavailable
    Given a draft with moved mounts, rerouted crossbars and changed preview fittings
    When Copy layout cannot write to the clipboard
    Then the same complete JSON, including both captured baselines, is available as selectable text
    And the planner reports that it was not copied

  Scenario: Stop on production drift even when mounts match
    Given a handoff captured a crossbar at X = -40 and proposes X = -38.5
    And current production routes that crossbar at X = -39 without moving any mount
    When the agent checks both captured baselines against current production before applying approved values
    Then it identifies the crossbar by secondary mount key and applies none of the handoff pending a designer decision

  Scenario: Detect drift that a chassis ID cannot reveal
    Given the chassis ID still matches but production has added, removed or changed a mount or crossbar since capture
    When the agent compares the captured keys, identities, links and exact values against production
    Then it identifies the affected mount or crossbar keys and applies none of the handoff pending a designer decision
```
