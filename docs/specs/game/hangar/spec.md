---

title: "Spec: Hangar"
status: draft
generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-12-15T07:19:45Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-15T07:42:42Z"

---

# Hangar

## Context

The Hangar is the player's workbench between flights. Here the player chooses a ship, sees how a fitting changes what it can do, and tries it in Practice before flying for a score.

The browser address lets players pass a fitting to someone else without a separate Share control. It shares the parts, not the sender's ship-system choices: the recipient keeps their own choices for the ship the link opens.

## Blueprint

Choosing or fitting a ship changes the active ship at once, with no Apply step.
See [Active ship](../active-ship/spec.md) for title-screen presentation and how
other launch sources use the active ship.

### Architecture

- **Route.** [The Hangar route](../../../../apps/web/src/pages/hangar.astro) mounts
  [the workbench](../../../../apps/web/src/components/ShipBuilder.svelte) at `/hangar`.
  Ordinary navigation to the Hangar targets plain `/hangar`.
- **Shared definitions.** The Hangar keeps no ship, part, slot or figure of its
  own. Ships and parts come from the [catalogs](../../../../packages/mode-a/src/lib/schemas/loadout.ts). The chooser uses the same `slotAccepts` compatibility rule as `LoadoutSchema`, and each edit is validated before saving. The workbench takes
  slots and drawing from `buildMounts` and `drawBuild`, and figures from
  `buildStats` ([ships](../../core/ships/spec.md), [parts](../parts/spec.md)).
- **State.** The Hangar reads and writes the active ship and each ship's
  fitting through the [ship setup store](../../../../apps/web/src/lib/stores/ship-setup.ts), which also exposes the [Playground setting](../playground/spec.md).
- **Build-link boundary.** The Zod build-link schema, query parser, fitting
  conversion and encoder belong to Mode A, with the schema in its
  [build-link schema module](../../../../packages/mode-a/src/lib/schemas/build-link.ts).
  The web app passes the query to Mode A rather than parsing it itself.
  Mode A validates the resulting fitting with `LoadoutSchema` before the
  store applies it and the setting.
- **Flight.** [FlightDeck](../../../../apps/web/src/components/FlightDeck.svelte) receives the active
  ship, the mode and the return to the Hangar.
- **Interface.** The opening composes the shared [Page header](../../design-system/page-header/spec.md)
  with plain Hangar identity, `Switch` for the binary Playground setting, and
  Settings navigation. Shared `Tabs` provides ship workspaces. Plan/View uses `SegmentedControl`; controls and
  visual tokens follow the [design system](../../design-system/spec.md).
  Parts and flight-estimate panes use the shared `cut-surface`, which owns their edges.

### Constraints

- Shared controls and visual tokens follow the [SegmentedControl](../../design-system/segmented-control/spec.md) and [Switch](../../design-system/switch/spec.md) contracts.
- **Opening.** One compact row sits above the ship chooser: the linked logo
  and plain Hangar identity on the left, the labeled Playground Switch followed
  by Settings as the last item on the right. Settings opens `/settings?from=hangar`
  with a Return to Hangar action, as defined by [Options](../options/spec.md). The logo's accessible name identifies Void Drift and the link returns to `/`. The Playground Switch shows Off or On, exposes checkbox semantics and responds to pointer or Space. The header does not wrap within supported
  landscape iPad widths, and switching Playground leaves its height unchanged.
  There is no duplicate return link, version label, routine save-status line,
  or scoring explanation in the header.
- **Page spacing.** The header and workbench share a gutter that narrows on smaller screens.
  A compact gap separates the header from the chooser. The page scrolls, with flight actions in a sticky footer.
- **Regions.** Below the opening the Hangar has distinct regions for the ship
  chooser, the ship display, the parts, the ship's systems, the flight
  estimates and the flight actions.
- **Opening fitting.** Without a valid build link, the Hangar shows the local
  active ship in its fitting. A valid [build link](#build-links) replaces the
  target's parts and makes that ship active.
- **Choosing.** [Playground](../playground/spec.md#constraints) governs which
  ships the chooser lists and which tabs are unavailable. The selected ship
  shows the fitting the player left on it. Shared `Tabs` owns the workbench panel. Each tab shows the ship's short name, slot count
  and chassis mass, with no catalog badge. The row stretches across its host
  and stays one button tall. Keyboard activation is manual: arrows, Home and
  End move focus without saving a choice; Enter or Space selects. Pointer and
  touch select immediately.
- **Fitting.** The player selects a slot and fits a part the slot accepts,
  or empties it if the result meets [Parts' fitting-validity rules](../parts/spec.md#constraints).
  A linked engine pair is one choice, made on its primary slot; the follower
  shows that it is linked. A fitting change touches only that slot or pair.
- **Part chooser.** The selected slot name leads directly into the choices,
  with no helper paragraph between them. [PartCard](../../../../apps/web/src/components/hangar/PartCard.svelte) owns card dimensions and spacing.
  Each compatible part has a small unframed drawing at top left, its name and two lines of prose beside it,
  and the figures supplied by [Parts](../parts/spec.md) in one inset row below. Sanctioned parts precede unsanctioned parts,
  retaining catalog order within each class. `Keep empty` is the sole empty
  action. Show it first for any slot or linked-pair primary that can be empty
  while leaving a valid fitting, and show it as fitted when the slot or pair
  is empty. Omit it on linked followers and wherever emptying the slot or pair
  would make the fitting invalid.
- **Retired rail gun.** Show the rail gun only on the selected mount where it is
  already fitted. Its card is disabled, but the fitting can be removed or replaced.
- **Card states.** Cards use the shared action frame with no raised fill or
  pressed underline. Fitted means black ground and lit brackets. Unsanctioned
  means a hatched closing band following the bracket colour, with an accessible
  description. With Playground Off an unfitted unsanctioned card stays listed,
  dims as a whole, remains keyboard discoverable, and cannot
  activate by pointer, keyboard or touch. An unsanctioned fitting remains full
  strength with red brackets, band and a faint red ground until replaced or
  removed. Its accessible description explains the remedy. State changes use
  the shared short fade and respect reduced motion.
- **Columns.** On desktop and landscape iPad, the parts pane fits its cards without shrinking them.
  As space tightens, estimates narrow and wrap before the ship display loses its working space. Below the three-column layout the regions stack without horizontal
  scrolling. The ship tabs retain their shared selection behaviour.
- **Plan and View.** Plan shows the slots, what occupies them, what fits and
  which are linked. View shows the ship as it flies, with no markings. Switching
  keeps the fitting and the selection, and parts can be fitted in both.
  Fitted parts retain the same size relative to the hull in both modes;
  Plan does not shrink them to fit inside slot markers.
  Slot outlines, selection brackets and labels draw above all fitted parts.
  Drawing and Hangar framing use the same [chassis-authored schematic crossbar paths](../../core/ships/spec.md#architecture).
  Crossbar routing does not move mounts or change fitting linkage.
  Designers draft mount layouts and routes in the Lab's [Mount Planner](../../lab/mount-planner/spec.md).
- **Systems.** The stabilizer and linked-engines choices of the
  [ship](../../core/ships/spec.md) are made here, kept per ship and used in flight.
- **Estimates.** The Hangar shows the assembled ship's figures and says under
  what conditions they hold. The cruise ceiling is shown with its hull and
  engine parts, and each engine shows its contribution. The Hangar displays the figures supplied by Ships and Parts with their supplied units.
- **Flight actions.** The Hangar offers, in this order, Practice, Derelicts,
  [Gauntlet](../gauntlet/spec.md) and Survival. Survival is the primary action;
  the other actions are normal actions. A Hangar launch flies the active ship
  in its fitting. Abort or game over returns to the Hangar with the ship unchanged.
- **Playground.** The Hangar Switch controls the setting manually. A valid
  [build link](#build-links) can also enable it. [Playground](../playground/spec.md)
  owns what the setting locks, marks and blocks.
- **Launch context.** Show the shared `PlaygroundStatus` to the left of the
  flight buttons without changing the header. [Playground](../playground/spec.md#constraints)
  defines the status copy and when it appears. When Playground blocks launch,
  use the status as the accessible description of each unavailable flight
  action. The sticky launch row stays visible at the bottom and overlaps the
  content as it scrolls behind the row.
- **Save status.** Loading, recovery and unavailable-storage messages appear in
  the launch context when relevant. Successful ordinary persistence adds no
  permanent status text to the header.
- **Input.** Everything in the Hangar works with pointer and keyboard on a
  desktop and by touch on an iPad in landscape.

- **Continuity.** Editing one ship never changes another ship's fitting. Selecting a slot, switching Plan/View and finishing a flight do not edit the fitting. Storage failure leaves choosing, fitting and flying usable without claiming a successful save. Returning from Settings preserves the active ship, fitting and preferences; selected slot and Plan/View need not be restored.

### Build links

The query at `/hangar` carries a version, a ship, a positional list of parts and
an optional Playground instruction.

| Parameter | Value |
| --- | --- |
| `v` | Required. `1`. |
| `ship` | Required. Exactly one current player catalog chassis ID. The ID names the same chassis with Playground Off or On, with no alias between revisions. |
| `parts` | Required. A comma-separated list of catalog part IDs or `-` for an empty mount. `rail` is not a shareable part ID. |
| `playground` | Optional. `on` enables Playground; absence keeps the recipient's setting. A link never turns it Off. |

Use the same deterministic mount order to read and write `v=1` links. Keep
entry positions stable for each chassis ID that remains in the catalog, even
when the roster or mount display order changes. List one entry per settable
mount: side, hull, then aft, by mount index within each group. For a layout with
only a single centreline engine and a middle fitting mount, list the engine
first and the middle fitting second. Keep explicit empty entries. Omit each
linked follower and derive its part from its primary, including both the
blade-root and rear engine pairs on Fiddler. This order is not the raw
`buildMounts` display order, and the list is not `fittedParts`, which omits
empties. Neither `stabilizers` nor `linkedEngines` is part of the link.

For `corvette-mk1`, the eight entries are the primary mounts of side pairs 1
and 2, then equipment mounts 05, 06, 07 and 08, then universal mounts 09 and
10, in that order. The [chassis mount table](../../core/ships/corvette-mk1/spec.md#constraints)
identifies the physical mounts.

Treat the presence of any of the four parameters as a build-link attempt.
Ignore unrelated parameters, including legacy `chassis`; a query with none of
the four does not attempt an import. Reject the whole link if a required
parameter is missing, any build parameter is duplicated, the version or
Playground value is unsupported, the ship ID is not in the current player catalog
(including retired IDs), a part token is neither `-` nor a shareable catalog
part ID (for example, an unknown ID or `rail`), or the list length differs from
the named chassis's settable mount count.

Only after the link passes those checks:

1. Determine the effective Playground setting without changing stored state.
2. Match each entry to its mount using the chooser's `slotAccepts` rule. Treat
   `-` and shareable parts that do not fit their mount as empty without shifting
   later entries. Leave optional mounts empty; fill an empty required engine
   mount with Light ion (`ion`), not the recipient's previous engine. For
   `corvette-mk1`, resolve both side entries before applying fallback: if one
   pair is empty, leave it empty as long as the other is fitted. If both are
   empty, fit `ion` to pair 1 and leave pair 2 empty. Copy each resulting
   primary choice to its linked follower, including emptiness. Replace all
   target parts, including clearing any saved rail; keep the target's local
   system choices.
3. Apply the validated result through the [active ship store contract](../active-ship/spec.md).
   This is an import, not a manual Playground toggle. With Playground Off,
   compatible unsanctioned content can still be imported. Unsanctioned fitted
   parts show the red card state, and the [launch block](../playground/spec.md#constraints)
   still applies to an unsanctioned ship or part.

Rejecting a build link leaves the active ship, every fitting and Playground
unchanged, even if the link requests `playground=on`. Ordinary [storage
migration and recovery](../active-ship/spec.md#constraints) are separate and
still apply. Show a brief, nonblocking bad-link notice outside the header,
and replace the bad address with the address for the local active build.

The Hangar address follows the active ship, its parts and Playground on
opening and as they change. Encode the active ship's actual chassis ID, include
`playground=on` only when On, and encode any saved rail as `-` without removing
it from the local fitting. Replace the current history entry without re-importing the
build or adding an entry. Players copy the browser address; the Hangar has no
Share control.

## Scenarios

```gherkin
Feature: Hangar

  Scenario: The Hangar opens on the ship I fly
    Given I previously selected a ship other than the starter ship
    When I open the Hangar
    Then it shows that ship in its fitting

  Scenario: Open a shared build
    Given my Wasp is active and my Scout has its own fitting and system choices
    And browser storage is available
    When I open /hangar?v=1&ship=scout&parts=ion,-,battery
    Then the Scout becomes active with Light ion, an empty hull mount and an aft battery
    And it keeps its local stabilizers and linked-engines choices
    And my Wasp's fitting is unchanged
    When I later open plain /hangar
    Then the imported Scout fitting is still active

  Scenario: An entry does not fit its mount
    Given my Wasp has a Plasma engine and both wing mounts fitted
    When I open /hangar?v=1&ship=wasp&parts=battery,plasma,battery
    Then the Wasp has a Light ion engine rather than its saved Plasma engine
    And its first wing mount is empty and its second wing mount has a battery

  Scenario: A malformed build leaves local choices intact
    Given Playground is Off and my Wasp is active
    When I open /hangar?v=1&ship=scout&parts=ion,-&playground=on
    Then my Wasp is still active and every fitting is unchanged
    And Playground stays Off
    And a brief nonblocking bad-link notice appears outside the header
    And the address is replaced with my Wasp's build address

  Scenario Outline: Playground does not change which chassis a link opens
    Given Playground is <before> and a different ship is active
    And I have a valid link naming a current player catalog chassis ID
    When I open the link with <instruction>
    Then the named chassis becomes active with the linked fitting and its own local system choices
    And the outgoing ship's saved fitting is unchanged
    And Playground is <after>

    Examples:
      | before | instruction               | after |
      | Off    | no Playground instruction | Off   |
      | On     | no Playground instruction | On    |
      | Off    | playground=on             | On    |

  Scenario: A retired chassis ID does not open its replacement
    Given Playground is Off and I have a valid local active build
    And a saved build link names a chassis no longer in the player catalog
    And its replacement would accept the same part list
    When I open that link with playground=on
    Then the link is rejected and my local ship remains active
    And every fitting is unchanged and Playground stays Off

  Scenario: A Fiddler link supplies one part per engine pair
    Given Playground is already On
    When I open /hangar?v=1&ship=fiddler&parts=ion,-,light-ion-cannon,battery,-,gravity-coil,heavy-ion
    Then Playground stays On and the Fiddler is active
    And both blade-root engines are Light ion and both rear engines are Heavy ion
    And the five hull mounts show empty, Light ion cannon, Battery, empty and Gravity coil in order

  Scenario: A Corvette link preserves a single fitted side pair
    Given Playground is already On
    When I open /hangar?v=1&ship=corvette-mk1&parts=-,heavy-ion,light-ion-cannon,-,-,ion-point-defence,drone-launcher,heavy-well
    Then pair 1 is empty and both engines of pair 2 are Heavy ion
    And mounts 05 through 10 show Light Ion Cannon, empty, empty, Ion Point Defence, Drone Launcher and Heavy Potential Well in order
    And the address encodes the same eight entries

  Scenario: A Corvette link without usable side engines falls back to pair 1
    Given my Corvette Mk.1 has Light ion engines in all four side mounts
    When I open /hangar?v=1&ship=corvette-mk1&parts=battery,-,-,-,-,-,heavy-ion,-&playground=on
    Then pair 1 has two Light ion engines and pair 2 is empty
    And mount 09 has Heavy ion and every other non-side mount is empty
    And the address encodes parts=ion,-,-,-,-,-,heavy-ion,-

  Scenario: A saved rail shares as an empty mount
    Given my active Scout has a saved rail in its aft mount
    When I copy the Hangar address
    Then the aft entry is - and the local rail is still fitted
    When I open that address as a build link
    Then the aft mount is empty

  Scenario: Import an unsanctioned part with Playground Off
    Given Playground is Off
    And a valid link lists an unsanctioned catalog part in a compatible mount on a sanctioned chassis
    When I open that link without a Playground instruction
    Then Playground stays Off and the part is fitted in that mount
    And the fitted part has the red unsanctioned state
    And every flight launch is unavailable

  Scenario: The address follows a Hangar edit
    Given my active Wasp has Light ion, a battery in its first wing mount and an empty second wing mount
    When I empty the first wing mount
    Then the address carries v=1, ship=wasp and parts=ion,-,- without adding a history entry
    When I choose another ship and turn Playground On
    Then the address carries the new active ship's exact catalog chassis ID, its parts and playground=on
    And opening that address in another browser shows the shared fitting with Playground On

  Scenario: Change preferences and return to the Hangar
    Given I chose a ship and changed its fitting in the Hangar
    When I activate Settings after Playground in the compact header
    Then Options opens at /settings?from=hangar
    When I change a preference and activate Return to Hangar
    Then /hangar opens with the same active ship and fitting
    And my preference is kept
    And the header remains one row at supported landscape iPad widths

  Scenario: Align the header and workbench
    Given the Hangar is open in a wide viewport
    When I narrow the viewport to the compact layout
    Then the header and workbench stay aligned inside narrower page gutters
    And the gap between the header and chooser stays the same
    And the flight actions stay visible as I scroll the page

  Scenario: Fit an optional slot
    Given an optional slot selected in Plan
    When I fit a part the slot accepts
    Then the part appears on the ship at once
    And the estimates change
    When I empty the slot
    Then the slot is empty and the other fittings are unchanged

  Scenario: A required linked engine pair is one choice
    Given a ship with a required linked engine pair
    When I fit another engine on the primary slot
    Then both engines of the pair change
    And the linked slot shows that it follows the primary
    And there is no choice that leaves the pair empty

  Scenario: Empty one side pair but keep the last
    Given Playground is On and both side pairs are fitted on my Corvette Mk.1
    When I choose Keep empty on the primary of pair 1
    Then both mounts of pair 1 are empty and pair 2 is unchanged
    When I select the primary of pair 2
    Then there is no Keep empty choice
    When I refit pair 1 and select the primary of pair 2 again
    Then Keep empty is available for pair 2

  Scenario: Look at the ship as flown
    Given a fitted ship with a slot selected in Plan
    When I switch to View
    Then the ship is drawn as it flies, without slot markings
    And the fitting and the selection are unchanged

  Scenario: Try a change and come back
    Given I changed a fitting in the Hangar
    And the resulting build is eligible to launch and there is suitable flight space
    When I start Practice, then pause and abort
    Then I am back in the Hangar with that fitting

  Scenario: Flight actions
    Given I am in the Hangar with an eligible build and suitable flight space
    When I look at the flight actions
    Then I see Practice, Derelicts, Gauntlet and Survival in that order
    And Survival is the primary action
    When I launch Gauntlet
    Then Gauntlet starts with the active ship

  Scenario: Explain a blocked build beside the launch actions
    Given Playground is Off and the active build is unsanctioned
    When I view the Hangar launch row
    Then the shared Playground blocked-build status appears to the left of the buttons
    And every flight launch is unavailable with the status as its description
    When I restore Playground eligibility by changing the build or enabling Playground
    Then the Playground block clears for every flight action without an automatic fitting change
    And the shared status reflects the new Playground setting and build

  Scenario: Storage is unavailable
    Given the browser cannot store data and there is suitable flight space
    When I choose a ship and fit it with a Playground-eligible build
    Then I can still fly it
    And the save status says the choices will not be kept
```
