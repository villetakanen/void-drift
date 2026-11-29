---
generated:
  by: "openai-codex/gpt-6.1-terra"
  at: "2026-11-29T07:50:50Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-11-25T09:16:37+02:00"
---

# Design system

## Blueprint

### Context

The design system is Void Drift's shared visual language: identity, typography,
colour, elevation, surfaces, layers, inputs and the shared marks on ship
part artwork. It keeps the game HUD, menus and
the Lab consistent in one register, utilitarian sci-fi neon on the void, so a
screen composes shared definitions instead of inventing its own.

The Design system at `/lab/ds`, [Lab](../../lab/spec.md) at `/lab`,
[Studies](../../studies/spec.md) at `/lab/studies` and [ShipCAD](../../shipCAD/spec.md) at `/lab/ship-cad` are peer development tools.
Their URL nesting is a convention. The Design system owns its definitions and
canonical examples; its peers consume them without acquiring ownership.

### Architecture

- `@void-drift/design-system` owns and exports shared UI primitives, stylesheets,
  tokens and self-hosted fonts. Its framework-free Canvas entry provides the
  role and typography API; Canvas mirrors stay in parity with CSS tokens.
- The private `@void-drift/design-system-docs` workspace owns the executable
  documentation and its registry. The shell mounts it and composes its registry
  outward into shared navigation. The library and game do not depend on docs;
  the [workspace boundary](../monorepo/spec.md#current-design-system-dependency-boundary)
  governs dependencies.
- Live game- and Lab-owned examples retain their owners. The shell can supply
  them at composition, or docs can consume owner public exports; docs do not
  import back into `apps/web`. The canonical specs remain in this tree.
- The design system has one canonical home, `/lab/ds`. Each app-wide shared
  part has one canonical page at `/lab/ds/<name>`. Instrument-scoped parts are
  grouped on one Instrument parts page because their contracts make sense in
  the context of an instrument. The overview at `/lab/ds` lists
  every page with the files that define the part and the section of this
  contract that describes it. The docs-owned registry supplies this list.
- A part that is not on the overview does not exist. Work that needs one
  says so; it does not build the part in place.
- Each shared input and stylesheet is named by a canonical page with its files
  and contract section. The earlier addresses `/lab/tokens`, `/lab/typography`,
  `/lab/surfaces` and `/lab/logomark` remain unchanged. These pages belong to
  the Design system and use its layout; their URLs do not imply Lab ownership.
  Documentation and examples are not reachable from the player entry.
- Feature specs consume the system. Changing a definition is design work,
  recorded here and demonstrated on its design-system page in the same change.

- [Side sheet](side-sheet/spec.md) owns shared instrument parameter surfaces.
- [Page header](page-header/spec.md) owns shared page identity, navigation and container adaptation.
- [Component frame](component-frame/spec.md) owns the dashed line that traces a documentation example's own box, and the example's width container.
- [Documents grid](documents-grid/spec.md) owns the responsive layout of Design system documentation.
- [Tray](tray/spec.md) owns the shared navigation component used by the
  Design system layout and its canonical demo. The overview lists Tray in its
  component catalog.
- [Typography](typography/spec.md) owns that domain's definitions and acceptance behavior.
- [Colour roles](colour/spec.md) owns that domain's definitions and acceptance behavior.
- [Surfaces and layers](surfaces/spec.md) owns that domain's definitions and acceptance behavior.
- [Ship part artwork](artwork/spec.md) owns that domain's definitions and acceptance behavior.
- [Identity](identity/spec.md) owns that domain's definitions and acceptance behavior.
- [Actions](actions/spec.md) owns that domain's definitions and acceptance behavior.
- [Input presentation](inputs/spec.md) owns Tabs, RingSlider, thrust-pad presentation and the [shared deck flaps](inputs/spec.md#deck-flaps).
- [Choice controls](choices/spec.md) owns SegmentedControl, Switch and their usage boundaries.
- [Initials](initials/spec.md) owns the three-letter entry for a player's tag.
- [Game field backdrop](game-field-backdrop/spec.md) owns the shared generated
  decorative field and scrim used by the Title Screen, Settings and Top Scores.

#### Surfaces and layers

The [surface contract](surfaces/spec.md) owns cut surfaces, panels and scrims.

### Constraints

- Components and Canvas take visual roles from shared tokens.
- Screens compose shared primitives, with content and layout owned by the host.
- Interface information uses text roles; identity, actions and selection use their matching roles.
- Shared definitions have canonical design-system pages with source files and contract links.
- Game artwork and physics values retain their game-owned definitions.

## Contract

### Definition of Done

- `/lab/ds` lists each shared part's canonical page, real source files and current contract.
- Every shared input and stylesheet is covered by the registry.
- Feature specs consume the current shared names rather than defining local replacements.
- Shared controls and stateful consumers retain their specified keyboard, pointer and touch behavior.

### Regression guardrails

- Token changes retain Canvas parity and theme-color parity.
- Renames update live consumers and registry references together.
- Study-local decisions and historical records retain their own scope.
- Changing appearance preserves authored data and gameplay state.

### Scenarios

```gherkin
Scenario: Find a shared control's owner
  Given the design-system overview
  When I open Choices
  Then the registry names SegmentedControl and Switch source files
  And it links the choice-control contract

Scenario: Open instrument parts
  Given the design-system overview
  When I open Instrument parts
  Then its canonical address is /lab/ds/instrument-parts
  And it documents instrument-scoped parts together on one page
  And its examples distinguish shared instrument parts from specific displays

Scenario: Discover Tray as a shared component
  Given the Design system overview at /lab/ds
  When I inspect the component catalog
  Then it lists Tray from the Design system registry with /lab/ds/tray as its canonical page
  And the entry names the current Tray source file and links the Tray contract
  And Tray appears as a component rather than as a separate design reference

Scenario: Mount documentation without changing ownership
  Given the shell mounts Design system documentation
  When a reader opens a historical address such as /lab/tokens
  Then the Design system page appears at the same address
  And shared navigation includes the docs-owned registry
  And game- and Lab-owned live examples retain their owners

Scenario: Cover a new shared primitive
  Given a shared input is added to the repository
  When repository contracts are checked
  Then its canonical design-system page names its file and governing contract

Scenario: Rename a shared primitive
  Given a shared control has production, Lab and study consumers
  When its public component name changes
  Then every live shared-component import and registry path uses the current name
  And its state contract and input behavior remain intact
```
