---
generated:
  by: openai-codex/gpt-6.2-astra
  at: "2026-12-21T05:21:01Z"
verified:
  - by: human:ville-takanen
    at: "2026-12-21T05:58:20Z"
---

# Curve Edge

## Context

Curve Edge lets a designer pull the bow into line with the wing while keeping a pointed nose. Where an outline should flow into straight edges at both ends, the designer can shape each transition independently.

## Blueprint

The [Editor](../spec.md) targets the active mesh. Pointer targeting uses [Split Edge’s hit order and CSS-pixel tolerance](../split-edge/spec.md#aim-and-preview). The [Model](../../model/spec.md#curved-boundaries) retains the shoulder’s relationship to the wing so the outline follows later edits.

For a unit plan normal n to the aimed chord, let d be the signed projection of the drag from its starting point onto n. The quadratic midpoint lies d from the chord when the reach is 2d / ((S − G) · n), where S is the smooth endpoint and G its guide neighbour. Either normal orientation gives the same reach.

## Scenarios

```gherkin
Feature: Curve Edge

  Rule: Preview the endpoint and guide before shaping the boundary

    Scenario: Offer the tool on the active mesh
      Given I am editing a mesh
      When I inspect the available tools
      Then Curve Edge is available exactly when the mesh has an eligible endpoint to pull or an existing curve to straighten

    Scenario: Aim at the shoulder
      Given the active mesh has an exposed straight bow edge with a unique straight boundary neighbour at the shoulder
      When I choose Curve Edge and hover nearer the shoulder
      Then eligible edges are highlighted and the shoulder and its proposed guide continuation are visible
      And touch targeting gives the same feedback before the pull

    Scenario: Exclude ineligible targets
      Given an internal edge, a straight target with an ambiguous guide or an edge of an inactive mesh
      When I aim there
      Then Curve Edge offers no pull on that target

  Rule: One pull shapes both sides of the bow

    Scenario: Pull and release
      Given the shoulder and wing guide are previewed
      When I press the bow edge and drag perpendicular to its chord
      Then the stage and live flight previews show the quadratic bow and its mirror with a sharp nose
      When I release a valid pull
      Then both sides commit as one edit

    Scenario: Reach a validity limit
      Given a valid pull in progress
      When increasing positive reach would flatten the nose, cross another face or violate a Body shaping limit
      Then the preview stops at the last valid position reachable continuously from the chord (the greatest representable valid reach below an excluded boundary) and Tool options identifies the limiting rule
      And release commits the displayed result even if the pointer has moved beyond it

    Scenario: Keep the pressed endpoint throughout the pull
      Given I press or touch an edge within the Split Edge hit tolerance
      When the editor resolves the hit at press and focuses the stage
      Then it locks the edge, nearer endpoint in plan and guide for this gesture
      And touch shows the same endpoint and guide before movement
      When I move along the chord or pull to the side that gives a nonpositive reach
      Then along-chord movement contributes nothing and release at nonpositive reach makes no edit

    Scenario: Aim at an endpoint without a usable guide
      Given the nearer end of a straight target lacks exactly one other exposed edge that stays straight after both curves are applied, or its guide is collinear with the chord
      When I press the edge
      Then Tool options explains the refusal and the farther end is not substituted

    Scenario: Resolve an exact midpoint
      Given the press projects to the chord midpoint
      When only one endpoint has an eligible guide
      Then that endpoint is previewed
      When both endpoints qualify
      Then the first actual edge endpoint in the first face’s winding order is previewed, reflected onto its twin for a mirrored hit
      And substituted lock anchors play no part in this order

    Scenario: Shape a boundary with the stage keyboard controls
      Given Curve Edge has stage focus
      When I use the Split Edge traversal arrows
      Then aim visits exposed edges in traversal order and offers each eligible smooth end in canonical order
      When I press Enter on a straight target
      Then the target locks and ArrowUp increases the midpoint displacement by 0.25 plan WU toward positive reach while ArrowDown decreases it by 0.25 WU
      And the same limits and preview apply as for a pointer pull
      When I press Enter again
      Then the displayed pull commits once and keyboard traversal resumes

    Scenario: Cancel the pull
      Given a pull has changed the live preview
      When I press Escape
      Then both sides return to their state before the gesture without committing an edit

    Scenario: Restore the chords
      Given a curved bow and its mirror
      When I click or tap the displayed curve within the edge tolerance, or press Enter with that curve keyboard-aimed
      Then the curved target stays selected while I move focus to Tool options
      When I activate Straighten there and the resulting footprints are valid
      Then both boundaries return to their chords and every node keeps its position

  Rule: Refine a curved boundary with one Smooth end and one Corner end

    Scenario: Adjust proportional reach
      Given I reselect a curved edge
      When I inspect the stage and Tool options
      Then the stage shows its guide and constrained handle and Tool options shows its proportional reach
      When I drag the handle along the guide or enter the equivalent percentage in Tool options
      Then both inputs preview the same curve and mirror within the shaping limits
      And committing applies the displayed result to both sides as one edit

    Scenario: Exchange the Smooth and Corner ends
      Given an existing curve has several eligible adjoining guides at its Corner end
      When I propose that end as Smooth
      Then I can preview each eligible guide and explicitly select the adjoining edge
      When I commit a valid choice
      Then the previous Smooth end becomes Corner and both endpoints keep their positions

    Scenario: Explain an unavailable sweep
      Given the proposed guide permits a sweep on only one side of the chord
      When I try to sweep inward or outward on the unavailable side
      Then Tool options identifies the unavailable direction and the preview keeps the chosen guide

    Scenario: Cancel a refinement
      Given I am previewing a different Smooth end, guide or reach
      When I press Escape
      Then the previous endpoints, guide relationship, reach and mirrored outline return without an edit

    Scenario: Reload a refined starter shoulder
      Given I committed 65% reach at the starter shoulder using the wing as its guide
      When I reload the design and reselect the curved edge
      Then the shoulder still shows the wing guide and 65% reach
      And the editor, flight previews and exported SVG reproduce the committed outline and its mirror

  Rule: Both Smooth follows a chosen straight neighbour at each end

    Scenario: Add the second tangent
      Given a selected one-end curve has an eligible straight neighbour at its Corner end
      When I choose Both Smooth in Tool options and select the guide at that end
      Then the preview shows a cubic that continues both selected guide lines and its mirror
      And committing the edit keeps both endpoints fixed

    Scenario: Shape the segment or refine one end
      Given a Both Smooth segment with compatible guides
      When I pull the segment
      Then both reaches adjust while the endpoints and guide choices stay fixed
      When I adjust one end’s constrained handle or proportional reach in Tool options
      Then only that end’s reach changes and the mirrored edit follows it
      And convex and inward sweeps are available where the guides and footprint permit them
      When the requested shape exceeds a cubic handle limit, would loop or reverse, or would overlap another face
      Then the preview stops at the valid limit and Tool options identifies the limiting rule

    Scenario: Return either end to Corner
      Given a selected Both Smooth curve
      When I set either end to Corner and commit a valid edit
      Then the boundary and its mirror become quadratic with the other end’s selected guide and reach
      When I instead straighten a valid Both Smooth boundary
      Then both guide relationships are removed on both sides and the endpoints stay fixed

    Scenario: Reopen a Both Smooth boundary
      Given I committed a Both Smooth boundary with different reaches at its ends
      When I reload the design and reselect the segment
      Then both selected guides and their respective reaches are restored
      And surface selection, stamp clipping, stage and flight previews and SVG export follow the same cubic footprint
```
