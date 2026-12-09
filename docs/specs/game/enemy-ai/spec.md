---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-07T06:59:20Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-07T07:04:58Z"
---

# Enemy AI

## Context

Enemy AI pilots a ship by choosing commands for its current objective. It uses
an authored AI pilot profile and the ship’s current capabilities to predict how
each available action will move the ship through the world and what it will
cost in energy. The AI pilot compares those predictions to choose its next command.

## Blueprint

### Architecture

The encounter supplies each enemy’s identity, target and world state. It
schedules arrivals and planning decisions and determines the encounter result.

An **AI pilot profile** defines the objectives a pilot can pursue and the actions
it can choose. Each enemy tracks its own objective, commands and energy. The AI
chooses a command from the profile’s available actions, and the ship executes it
under ordinary flight rules. The [A/H-K Mk.1 pilot](ahk-mk-1/spec.md) defines the
carrier’s attack and retreat objectives.

### Constraints

During flight, the AI evaluates precomputed moves from the ship’s current state.
Running full game physics for every candidate move is too slow for live flight.
For each candidate, the pilot accounts for the fitted ship’s motion and energy
limits, command changes and hazards along the path through the current world.

### Solar recovery

A solar-capable enemy starts recovery strictly below 20% of energy capacity.
It resumes its encounter objective when energy reaches at least 80%. During
recovery it suppresses new weapon requests. Plasma already emitted continues
in flight. The pilot favours paths that gain energy after life support, steering
and thrust. It derives solar targets and radii from the encounter’s star and
accounts for its damage field, its surface and moving planets.

## Scenarios

```gherkin
Feature: Enemy AI

  Scenario: Replay a planning decision
    Given an enemy with a validated AI pilot profile and an encounter target
    When the planner runs twice from identical state, world and inputs
    Then it chooses the same command and path, including when candidates tie
    And live actors, their energy and world orbits remain unchanged

  Scenario: A Scout reaches the lower recovery boundary
    Given an attacking Scout has emitted a plasma shot
    When its energy falls exactly to the lower recovery boundary
    Then it continues its attack objective
    When its energy drops below that boundary
    Then it suppresses new shots and the emitted plasma continues in flight

  Scenario: A Scout is already flying away from the star
    Given a recovering Scout moving outward at speed
    When it evaluates coasting and tangential solar passes
    Then it accounts for net charge along each path
    And its chosen path respects star and planet clearance
```
