---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-31T20:02:02Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-31T20:04:15Z"
---

# Physics Bench

## Context

Physics Bench measures the cost of a crowded flight around Earth. Gravity and atmosphere keep ships near one another long enough to exercise hull contacts alongside thrust, targeting and turret fire. Two collision models start from the same encounter. Their trajectories can diverge after impact, so contact rates and fleet counts give context to the timing comparison.

## Blueprint

The [Lab](../spec.md) owns the encounter, fleet and model selectors, and measurements. Earth uses the [Planet Inspector](../planet-inspector/spec.md) Earth appearance with The Cradle's body and physical atmosphere. The bench hosts production flight, [mounted targeting](../../game/targeting/spec.md) and rendering. The collision model selector applies only to physical ship-to-ship and ship-to-planet contacts in this bench. Legacy uses the radius-based physical contact model that preceded [current collisions](../../core/collisions/spec.md).

## Scenarios

```gherkin
Feature: Physics Bench

  Rule: The encounter sustains a reproducible flight workload

    Scenario: Open the bench from the Lab
      Given the developer is in the Lab Tools group
      When they open Physics Bench
      Then they see one Earth with physical atmosphere and 18 Bugs inside its gravity well
      And the flight view, run controls and timings follow the Weapons FX bench layout

    Scenario: Choose the mixed fleet
      Given either collision model is selected
      When the developer selects the mixed fleet
      Then six Bugs, six Wasps, four Fighter Mk.2s and two Advance X-D Pursuit Corvette Mk.1s start inside Earth's gravity well
      And the selected collision model stays active

    Scenario: Stage either fleet
      Given the developer has selected a fleet
      When its encounter starts
      Then every ship uses its production chassis geometry and carries one Ion Point Defence turret
      And Light ion engines occupy the chassis's default propulsion mounts
      And each ship starts with a repeatable position, velocity, heading and pilot phase
      And the starting headings and phases are staggered across the fleet

    Scenario: Fly and fire under load
      Given every ship has targeting enabled and treats every other ship as hostile
      When the simulation runs
      Then each pilot repeats 0.5 seconds of L and 0.5 seconds of F in simulation time
      And the ships move under thrust, gravity, atmospheric forces and the selected contact response
      And the production weapon rules determine each turret's target, aim and discharge
      And weapon hits and physical impacts preserve hull health and leave all 18 ships in flight

  Rule: Each model can replay the same starting encounter

    Scenario Outline: Start a fresh comparison
      Given the bench has accumulated timing and workload samples
      When the developer <action>
      Then the selected fleet returns to identical initial conditions under Legacy and Current
      And switching either selector preserves the other selection
      And the bench clears the previous run's effects, counters and timing samples

      Examples:
        | action                       |
        | selects Legacy from Current  |
        | selects Current from Legacy  |
        | changes fleet                |
        | resets the current selection |

    Scenario: Pause and resume
      Given the bench is running
      When the developer pauses it
      Then the flight and its measurements hold at the last simulated state
      When the developer selects Run
      Then simulation and measurement resume from that state, excluding paused time

  Rule: Measurements describe the workload that produced them

    Scenario: Inspect active flight
      Given the encounter is running
      When the developer reads the timing display
      Then they see median, 95th percentile and maximum durations in milliseconds for frame interval, simulation, collision detection and response, targeting and weapons, and rendering
      And they see the number of frame intervals longer than 33.34 ms in the timing window, matching the Weapons FX bench
      And they see ship-to-ship contacts, ship-to-planet contacts and turret discharges per simulated second
      And they see the current ship counts inside Earth's atmosphere and gravity well

    Scenario: Inspect the contact geometry
      Given either collision model is selected
      When the developer enables the collision geometry overlay
      Then the scene shows the physical contact boundaries used by that model
      And disabling the overlay returns to the flight view at the same point in the run
```
