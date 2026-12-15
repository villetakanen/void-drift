---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T07:19:56Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T07:42:42Z"
---

# Active ship

## Blueprint

### Context

The player flies one ship at a time: the active ship. It is what the title
screen shows and what every launch flies. The Hangar is where the player
chooses and fits ships.

A new player must be able to press Start without visiting the Hangar first. For
that reason alone the Wasp comes fitted. It is not a suggested build, and no
ship has a default fitting the player can return to.

### Architecture

- **What it is.** The active ship is a chassis plus that chassis's fitting.
  In the Hangar's ship chooser, each chassis keeps its own fitting: switching
  away and back restores the fitting the player left on that chassis.
- **Contract.** Loadouts are validated by `LoadoutSchema` and stored per chassis
  by `BuildStoreSchema` (`packages/mode-a/src/lib/schemas/loadout.ts`). The
  stored active chassis is part of that Zod contract, defined there before any
  consumer reads it.
- **One owner in the web app.** `apps/web/src/lib/stores/ship-setup.ts` owns the
  active ship and the per-chassis fittings. Only the Hangar can change this
  state through player actions, including its Playground control and
  validated build-link imports.
- **Neighbours.** [Ships](../../core/ships/spec.md) and [parts](../parts/spec.md) own
  what a ship and a fitting are. [Hangar](../hangar/spec.md) owns how ships are
  chosen and fitted on screen. [Playground](../playground/spec.md) owns which
  ships and parts may be chosen and when launch is unavailable for
  unsanctioned content. The [game contract](../spec.md) owns
  modes, ranking and launch sources. [Title screen](../landing-page/spec.md)
  owns how the ship is drawn.

### Constraints

- **New player.** With nothing stored, the active ship is the Wasp, fitted with
  a light ion cannon, an ion point defence and one light ion engine, so that
  PRESS START flies an armed ship at once. Every other ship starts with a
  fitting that meets its propulsion requirement; what else it carries is
  catalog data, not part of this contract.
- **Making a ship active.** Choosing a ship in the Hangar makes it the active
  ship at once, with no Apply or confirm step. A valid Hangar
  [build link](../hangar/spec.md#build-links) makes its resolved target active;
  other Hangar queries do not choose a ship. A manual
  [Playground toggle](../playground/spec.md#constraints) preserves the active
  ship and every saved fitting and system option.
- **Importing a fitting.** The store applies the validated parts, active
  chassis and effective Playground setting together and keeps them across
  visits when browser storage is available. The resolved target keeps its
  local `stabilizers` and `linkedEngines`. Every other saved fitting stays
  unchanged, including the outgoing ship's when an import enables Playground
  and targets a different chassis.
- **Fitting.** Changing the active ship's fitting in the Hangar changes the
  active ship at once.
- **Fitting validity.** Apply [Parts' fitting-validity rules](../parts/spec.md#constraints).
  A valid fitting does not override
  [Playground launch eligibility](../playground/spec.md#constraints).
- **Launch.** Every permitted launch flies the active ship in its current fitting.
  The [game contract](../spec.md#constraints) requires suitable flight space.
- **Title screen.** The title screen shows the active ship in its fitting.
- **Persistence.** When browser storage is available, the active ship and every
  chassis's fitting are kept in this browser across visits. Without readable
  saved choices, the game starts with the new player's ships in memory.
  Storage failure leaves choosing, fitting and flying usable in memory, and
  the store does not report unsaved changes as persisted. [Hangar](../hangar/spec.md#constraints)
  owns how save status is shown.
- **Catalog expansion.** Adding chassis preserves the valid saved active
  chassis, per-chassis fittings and their system options, and Playground
  setting. For each added chassis with no saved fitting, use its catalog
  default without changing the existing fittings.
- **Local save recovery.** On load, replace each stored value that fails
  validation with the value a new player would have. If the saved active
  chassis is invalid or absent from the current player catalog, select the
  starter chassis. Keep every valid saved fitting and its system options for
  its own current catalog chassis, including the starter chassis's saved
  fitting. Never transfer parts or system options from a retired chassis to
  another chassis, even if it replaces the retired one and accepts the same
  parts. Recovery is independent of Playground: a listed but unsanctioned
  chassis is not retired. A [rejected build link](../hangar/spec.md#build-links)
  leaves the local active ship, fittings and Playground unchanged; it does
  not trigger or prevent ordinary local save recovery.
- **Stable during a run.** The active ship never changes during a run. The
  run's ship and fitting are fixed when it starts.

## Contract

### Definition of Done

- A1: `BuildStoreSchema` holds the active chassis alongside the per-chassis
  fittings; an existing `void-drift-builds-v3` store without an active chassis
  migrates with every valid current catalog fitting kept and the Wasp active.
- A2: With nothing stored, the active ship is the Wasp with a light ion
  cannon, an ion point defence and one light ion engine, and every other ship
  in the catalog starts with a fitting that meets its propulsion requirement.
- A3: Choosing a ship in the Hangar makes it active with no further action;
  a legacy `chassis` query without build-link parameters leaves the active
  ship unchanged.
- A4: Returning to the title screen shows the active ship in its fitting.
- A5: Every permitted launch flies the active ship in its current fitting.
- A6: Every stored fitting that parses meets
  [Parts' fitting-validity rules](../parts/spec.md#constraints).
- A7: When browser storage is available, the active ship and each chassis's
  fitting survive a page reload. Switching away and back through the Hangar's
  chooser restores a chassis's fitting even without browser storage.
- A8: A corrupt store falls back per failed value and keeps every valid
  current catalog fitting. Unavailable storage leaves the game playable in
  memory, and the store reports that changes are not persisted.

### Regression guardrails

- One module owns the active ship in the web app; no page keeps its own copy.
- The title screen and the launched run always show and fly the same ship and
  fitting.
- Choosing a ship in the Hangar's ship chooser never changes another chassis's
  fitting.
- Storage failures never block starting, playing or finishing a run.

### Scenarios

```gherkin
Feature: Active ship

  Scenario: A new player can fly at once
    Given a device with no stored ships and suitable flight space
    When I open the title screen
    Then the Wasp is shown with its light ion cannon, ion point defence and light ion engine
    When I activate PRESS START without visiting the Hangar
    Then I fly that Wasp

  Scenario: Choosing a ship makes it active
    Given I open the Hangar
    When I choose another ship and return to the title screen
    Then the title screen shows that ship in its fitting
    When I start a permitted run with PRESS START
    Then I fly that ship in its fitting

  Scenario: Fittings stay with their ship
    Given I fitted one ship and then chose another using the Hangar's chooser
    When I use the chooser to return to the first ship
    Then it has the fitting I left on it

  Scenario: A Practice launch flies the active ship
    Given a ship other than the Wasp is active
    When I start a permitted Practice run from the Hangar
    Then the run flies that ship in its fitting

  Scenario: Recover a stored fitting missing required propulsion
    Given the saved active chassis is the Wasp but its stored fitting lacks its required engine
    And other current catalog chassis have valid saved fittings
    When I load the game
    Then validation rejects the stored Wasp fitting
    And the Wasp stays active with its new-player fitting
    And the other chassis keep their saved fittings and system options

  Scenario: A corrupt store keeps what it can
    Given the stored active chassis is not valid
    And another ship's stored fitting is valid
    When I load the game
    Then the Wasp is the active ship
    And the other ship keeps its fitting

  Scenario: A retired active chassis leaves current fittings intact
    Given my saved active chassis is absent from the current player catalog
    And I have a valid customized fitting on the starter chassis
    And a current chassis other than the starter replaces the retired chassis
    And that replacement has its own valid saved fitting and can accept the retired chassis's parts
    When I load the game
    Then the starter chassis is active in its saved fitting with its own system options
    And the replacement keeps its own fitted parts and system options
```
