---
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-13T19:04:41Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-13T19:07:27Z"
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
- **One owner in the web app.** `apps/web/src/lib/stores/ship-setup.ts` reads and writes the
  active ship and the per-chassis fittings for the title page and the Hangar.
  `TitleScreen.svelte`, `GameWrapper.svelte`, `FlightDeck.svelte` and
  `ShipBuilder.svelte` read it. Only the Hangar writes it, including
  changes from its Playground control and from validated build-link imports.
- **Neighbours.** [Ships](../../core/ships/spec.md) and [parts](../parts/spec.md) own
  what a ship and a fitting are. [Hangar](../hangar/spec.md) owns how ships are
  chosen and fitted on screen. [Playground](../experimental/spec.md) owns which
  ships and parts may be chosen and when launch is unavailable for
  unsanctioned content. The [game contract](../spec.md) owns
  modes, ranking and launch sources. [Title screen](../landing-page/spec.md)
  owns how the ship is drawn.

### Constraints

- **New player.** With nothing stored, the active ship is the Wasp, fitted with
  a light ion cannon, an ion point defence and one light ion engine, so that
  PRESS START flies an armed ship at once. Every other ship starts with its
  required engines fitted; what else it carries is catalog data, not part of
  this contract.
- **Making a ship active.** Choosing a ship in the Hangar makes it the active
  ship at once, with no Apply or confirm step. A valid Hangar
  [build link](../hangar/spec.md#build-links) makes its resolved target active;
  other Hangar queries do not choose a ship. A manual
  [Playground toggle](../experimental/spec.md#constraints) preserves the active
  ship and every saved fitting and system option.
- **Importing a fitting.** The store applies the validated parts, active
  chassis and effective Playground setting together and keeps them across
  visits when browser storage is available. The resolved target keeps its
  local `stabilizers` and `linkedEngines`. Every other saved fitting stays
  unchanged, including the outgoing ship's when an import enables Playground
  and targets a different chassis.
- **Fitting.** Changing the active ship's fitting in the Hangar changes the
  active ship at once.
- **Fitting validity.** Required engines are always fitted: they can be swapped
  but never removed. Optional slots may be empty. A valid fitting does not
  override [Playground launch eligibility](../experimental/spec.md#constraints).
- **Every launch flies it.** PRESS START, Survival from the Hangar, Practice and
  Derelicts all fly the active ship in its fitting. Launch availability for
  unsanctioned content follows [Playground](../experimental/spec.md).
- **Title screen.** The title screen shows the active ship in its fitting.
- **Persistence.** The active ship and every chassis's fitting are kept in this
  browser across visits. Without browser storage the game runs in memory from
  the new player's ships, and the Hangar's save status says that choices will
  not be kept.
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
- **Stable during a run.** The active ship never changes during a run, and a
  run's ship is fixed when it starts.

## Contract

### Definition of Done

- A1: `BuildStoreSchema` holds the active chassis alongside the per-chassis
  fittings; an existing `void-drift-builds-v3` store without an active chassis
  migrates with every valid current catalog fitting kept and the Wasp active.
- A2: With nothing stored, the active ship is the Wasp with a light ion
  cannon, an ion point defence and one light ion engine, and every other ship
  in the catalog has its required engines fitted.
- A3: Choosing a ship in the Hangar, by pointer, keyboard or touch, makes it
  active with no further action; a legacy `chassis` query without build-link
  parameters leaves the active ship unchanged.
- A4: Returning to the title screen shows the active ship in its fitting.
  When Playground allows launch, PRESS START flies it.
- A5: When Playground allows launch, Survival from the Hangar, Practice and
  Derelicts fly the active ship in its fitting.
- A6: Required engines cannot be removed from any ship; every stored fitting
  that parses includes them.
- A7: The active ship and each chassis's fitting survive a page reload;
  switching away and back through the Hangar's chooser restores a chassis's
  fitting.
- A8: A corrupt store falls back per failed value and keeps every valid
  current catalog fitting; unavailable storage leaves the game playable in
  memory, and the Hangar's save status says choices will not be kept.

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
    Given a device with no stored ships
    When I open the title screen
    Then the Wasp is shown with its light ion cannon, ion point defence and light ion engine
    When I press Start
    Then I fly that Wasp

  Scenario: Choosing a ship makes it active
    Given I open the Hangar
    When I choose another ship with a Playground-eligible fitting
    And return to the title screen
    Then the title screen shows that ship in its fitting
    And PRESS START flies it

  Scenario: Fittings stay with their ship
    Given I fitted one ship and then chose another using the Hangar's chooser
    When I use the chooser to return to the first ship
    Then it has the fitting I left on it

  Scenario: Every launch flies the active ship
    Given a ship other than the Wasp is the active ship and Playground allows launch
    When I start Practice or Derelicts from the Hangar
    Then the run flies that ship in its fitting

  Scenario: Required engines stay
    Given any ship in the Hangar
    When I try to empty a required engine slot
    Then the engine can only be swapped, not removed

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
