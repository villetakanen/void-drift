# Void Drift design system · 21 December 2026

**Make the design system the executable reference for Void Drift’s visual and interaction language.** A designer, developer or agent should be able to start with a task, find an existing solution and see it working in the right context before writing code.

Start with discovery and the guide format. Today, 24 of 28 references sit under Components. Someone looking for ship colours finds one page under Game art, while the engine and cockpit references sit elsewhere. The Choices page puts most of its guidance in a Svelte demo, so an agent reading the MDX misses it. A passing coverage check tells us little about either experience.

The [direction](#direction) records our discussion. The [catalogue](#a-place-for-every-current-guide) and [iteration](#proposed-iteration) are proposals. The [current design system spec](../specs/design-system/spec.md) still governs implementation.

[Neon’s comments and my assessment](#neon-review) · [Original findings and screenshots](#evidence-from-the-two-assessments)

## Direction

Void Drift is a game first. Start by asking what the player needs to recognise, decide or control. In the Hangar, the player needs to tell which mount is selected, which engine is fitted, which replacements are legal and what a change will cost. A button can issue a command. It takes the whole composition to explain that decision.

**Foundations support three domains.** Game serves players and tools that present game elements. Sites serves the Field Guide, Lab, ShipCAD, Studies and the design system site itself. Internals serves only the design system’s own documentation and tooling. This hierarchy guides design ownership and discovery. Existing packages and directories can stay in place.

| Area | Design question | What a good reference shows |
| --- | --- | --- |
| **Foundations** | What makes this recognisably Void Drift? | Identity, colour roles, typography, geometry, surfaces, depth, motion and feedback across real examples. |
| **Game → Game interface** | What can I do, what have I chosen and what happens next? | Commands, workspaces, fitting, estimates, warnings, results and interruptions. Show the difference between focus, selection, installation and availability. |
| **Game → Flight interface** | What can I read and operate while flying? | Held and simultaneous inputs, instruments, peripheral signals and immediate feedback against a moving world. Keep keyboard and landscape iPad control connected to the same actions. |
| **Game → Game art** | What makes a ship, object or phenomenon read at game scale? | Materials and shade ramps, hulls, equipment, cockpits, celestial bodies, fields, light and effects. Compare enlarged artwork with its appearance in flight. |
| **Sites → Editorial** | How do I read, understand and follow a subject? | Type hierarchy, reading measure, illustration, captions, data, annotations and navigation. The Field Guide should feel like a carefully produced technical publication. |
| **Sites → Workbench** | How do I inspect, edit and compare precisely? | Tools, fields, inspectors, previews and workspaces. ShipCAD should feel like an engineering instrument. Studies and the DS combine editorial and workbench patterns. |
| **Internals → Documentation** | How do I publish a design system guide? | How the MDX collection connects a guide to its live examples, governing spec and contract. |
| **Internals → Specimens** | How do I demonstrate a component faithfully? | Frames that expose the component’s own spacing, examples on real surfaces and comparisons of interaction states. |
| **Internals → Reference tools** | How do I inspect a shared definition? | Token swatches, tables and inspectors that show values from the owning source. |

The [art direction](../DESIGN.md) gives ships, natural bodies and effects different drawing languages. The interface uses colour to signal a role. A hull uses colour to describe material and light. A selected mount drawn over that hull needs both.

The [public Field Guide](../specs/game/field-guide/spec.md) and [DS site](../../packages/design-system-docs/src/layouts/DesignSystemLayout.astro) already share PageHeader and Tray. The [Field Guide shell](../../apps/web/src/layouts/FieldGuideLayout.astro) supplies its own destinations and publishes readable HTML. Sharing editorial design leaves public articles, provenance and navigation independent of developer tools. The [developer viewport and input policy](../DESIGN.md#developer-facing-applications) applies to the Lab, ShipCAD, Studies and DS examples.

## A place for every current guide

The DS site should demonstrate Sites by using its document grid, figures, code listings and navigation. The frame around a live example belongs to Internals. The control inside it keeps its own design owner.

Use the [Tray](../specs/design-system/tray/spec.md) to show Foundations first, followed by the Game and Sites topics. Give Internals a quieter, separate group at the bottom. Its three current pages fit in one group. Keep Overview short and preserve the current URLs.

| Proposed group | Existing pages | What to connect or improve |
| --- | --- | --- |
| Foundations | Logomark, Colour roles, Typography, Surfaces | Spacing and cuts, focus, motion, feedback across host surfaces |
| Game · Game interface | Actions, Choices, Tabs, Initials, Viewport notice, Game field backdrop | Equipment comparison, setting rows, launch recovery, score feedback |
| Game · Flight interface | Flight controls | Thrust pads, resource readouts and directional cues |
| Game · Game art | Facet shade ramps, Parts, Engines, Weapons, Cockpits | Hull construction, planetary surfaces, fields and effects in motion |
| Sites · Editorial | Page header, Tray, Documents grid | Reading layouts, figures and captions, provenance |
| Sites · Workbench | Slider, Toolbar, Command bar, Side sheet, Side sheet list, Instrument parts | Native fields with units and validation, precise editing and comparison |
| Internals | Component frame, Color Token, TokenTable | A guide to authoring DS pages, state comparisons and source-backed token inspection |

### How people and agents find the same answer

A primary home alone leaves an author guessing where to start. Try these lookups before expanding the catalogue.

| Starting task | Route through the guides | What the answer must distinguish |
| --- | --- | --- |
| Choose one of five zoom levels in a workbench | Slider → Choices | Discrete named values, continuous adjustment and independent tool toggles |
| Give the Hangar a heading and navigation | Game interface → Actions → Page header | A destination link, a command and the header that hosts them |
| Publish a table in the Field Guide | Sites → Editorial → Documents grid → Typography | An ordinary HTML table with shared reading styles. Flag a missing editorial example if the guide cannot answer the task. |
| Compare token values in a DS guide | Internals → Reference tools → TokenTable | A private comparison tool for DS authors. The underlying tokens remain available to their intended consumers. |
| Show what happens when both turn pads are held | Flight interface → Flight controls → Thrust pads | The resolved action and the individual points of contact |
| Shade a hull and fit its canopy | Game art → Facet shade ramps → Cockpits | Planar hull light, manufacturer glass and the orientation of a placed master |

**For readers**, put short links beside the decision on the relevant page. For example, Slider could say “Choosing among fixed zoom labels? See Choices.” Show the same group headings in the [Lab index](../../apps/web/src/pages/lab/index.astro), which currently lists the entries in one section. The [Tray](../../packages/design-system/src/Tray.svelte) only needs grouped links. Keep the overview free of a second page list.

**For agents**, derive a local lookup from the [MDX collection](../../packages/design-system-docs/src/schema.mjs). Search titles, purposes and task phrases. A query for “choose one zoom level” should return Choices and identify SegmentedControl, even if the caller never uses that name. Recommend Internals only for DS authoring tasks. Return the matching guide, scope, closest alternatives, governing section and contract paths. Point the [interface-design skill](../../.agents/skills/interface-design/SKILL.md) at this lookup. If the task has no match, report what the nearest guide lacks and propose an extension or a new shared definition. Keep source paths in metadata and tooling.

**For maintainers**, define one primary guide per shared definition. Reserve `defines` for the contracts a page owns. Refer to other guides by ID for alternatives and examples that consume another definition. For instance, Surfaces owns the panel treatment and Game field backdrop uses it. Parts owns the marking and Engines shows it. Check related IDs, reverse spec links and agreement with contract paths. Review ambiguous overlaps before enforcing uniqueness.

## MDX guides, specs explain intent, code defines the contract

| Home | What belongs there | Example for a hull material |
| --- | --- | --- |
| **MDX · guide** | Lead with the decision. Show a working example, what to try, the expected result and the closest alternative. Include the smallest useful source example when someone needs to implement it. | Compare neighbouring shades on a lit plane and a hull at flight size. Explain when to look at interface colour roles instead. |
| **Spec · intent** | Purpose, observable outcomes, boundaries and constraints that must survive a redesign. Keep deliberate target sizes and input guarantees here. | The [shade ramp spec](../specs/design-system/facet-shade-ramps/spec.md) preserves order and the meaning of the shade labels. |
| **Code · contract** | Public HTML structure, CSS classes and tokens, typed component inputs, events, bindings, assets and rendering APIs, in the owning package. | [Authored CSS](../../packages/design-system/src/styles/facet-shade-ramps.css) supplies exact colours. The [reference reader](../../packages/design-system-docs/src/components/art-scales.ts) gets them through the shared parser. |

The [ramp guide](../../packages/design-system-docs/src/content/lch-colour-scales.mdx) already renders swatches from declarations and lets readers rotate light over dice. Try the same ramp on one real hull, using the [cockpit gallery’s](../../packages/design-system-docs/src/components/CockpitGallery.astro) enlarged and flight-scale views as a precedent. Show one canopy in both orientations. The [cockpit spec](../specs/design-system/cockpits/spec.md#constraints) explains the quarter-turn from a bow-up SVG master to a Canvas drawing with the bow pointing right.

Treat the [ship](../ship-drawing.md) and [weapon](../weapon-drawing.md) drawing guides as supporting instructions. Keep the governing spec section distinct in metadata. Connect readers to the [editable artwork download](../../apps/web/src/content/field-guide/ship-artwork.mdx) and existing [Lab instruments](../../apps/web/src/data/lab-pages.ts) for planets, suns, utility artwork and effects. The DS shows how to choose and apply a shared definition. The Lab hosts the full inspection and tuning tools.

### What the first screen of a guide could say

> **What changes when the player acts?** Use a Switch to turn Speed camera on or off. Use a SegmentedControl to choose Plan or View for the same ship. Use Tabs to open another ship’s workbench.
>
> Focus Speed camera in the example and press Space. The marker changes and the label stays put. Now try the Wasp’s built-in stabilizers. The setting stays on and Tab skips it. The example leaves your saved settings alone.

Put those controls beside the explanation, using the same panel and long hints as Settings. The [Tabs demo](../../packages/design-system-docs/src/components/LabTabs.svelte) already contains the three-way comparison. Bring its guidance into MDX. Keep state and wiring in a small specimen. Show host responsibilities before long source listings, then cover meaningful exceptions. Remove repeated prose, historical digressions and tables of incidental values. Preserve the [TokenTable](../../packages/design-system-docs/src/content/token-table.mdx) helper for comparisons where values matter and derive those values from source.

### Choosing an implementation

| Need | Starting point | Reason to add behaviour |
| --- | --- | --- |
| Article, caption, table or static layout | Semantic HTML, native CSS, MDX and Astro | Enhance only the part a reader can manipulate. |
| Site button, select or numeric field | Try scoped defaults for native elements in a site context. Show the minimal markup that receives them. | Apply a named variant for a meaningful difference. Keep native input, focus and form behaviour. |
| Game command or navigation | Start with the intended feedback and target. Use a button for commands and a link for navigation where they fit. | Add coordinated keyboard movement when the group requires it. |
| Tabs, modal dialog, editor or thrust pad | Use a shared implementation for state, focus, input coordination or geometry. | Svelte earns its place where it owns that behaviour. Keep game rules and saved state in the feature. |

The [Field Guide layout](../../apps/web/src/layouts/FieldGuideLayout.astro) already renders Svelte components without client hydration. Focus first on the prose inside interactive demo wrappers. Test native selects and numeric fields inside a workbench section alongside Switch, SegmentedControl and RingSlider. Compare the controls’ size, focus, appearance and input behaviour before and after applying the defaults. The [typography rules](../../packages/design-system/src/styles/typography.css) offer a precedent for isolating examples from document styles.

## Proposed iteration

The [grouping code](../../packages/design-system-docs/src/entries.ts) and [documentation layout spec](../specs/design-system/documentation-layout/spec.md) encode today’s categories. Agree on navigation and ownership in the governing specs. Update the collection schema before migrating entries. For product changes, check the affected specs for current human verification or an explicit waiver. Choices is unverified and the [Inputs](https://github.com/villetakanen/void-drift/blob/640318c9142a74fdafe552af0562df8d340c30c0/docs/specs/design-system/inputs/spec.md) verification predates its revision.

| Order | Work | Evidence of progress |
| --- | --- | --- |
| 1 · Discovery and authorship | Settle the group map, guide format, native styling scope and reuse workflow. Inventory each page for material to keep, move, rewrite or retire. | Starting from a task alone, a person and an agent can find the same guide and distinguish its nearest alternative. An agent can follow it to intent and contract without a second catalogue. |
| 2 · Prove the model | Rewrite Choices with a real panel, show a hull at flight size, reuse the thrust pad example, and try native workbench fields. Replace one copied value in the Command bar guide with a value read from CSS. | At 1280 px the examples fit and the switch track stays visible. Site defaults leave embedded controls intact. Changing the source token updates the displayed value without an MDX edit. |
| 3 · Polish and adopt | Resolve action spacing, surface overrides and backdrop differences. Cover equipment, launch recovery, score feedback, readouts and form fields. Replace local copies where the shared contract fits. | Compare title, Hangar, Settings and Top Scores in meaningful states. Preserve focus, input and saved values. Confirm that a repeated task no longer requires copying local CSS. |
| 4 · Complete the catalogue | Apply the editorial standard to the remaining references. Add examples for uncovered art, flight and site tasks in order of demonstrated need. | Every guide answers a decision, references a working definition and names its limits. A new task reveals a specific gap or a usable existing pattern. |

**Open decisions.** How far should native defaults reach within Sites? Should a blocked Hangar tint four actions when one explanation already describes them? Which art references need live comparisons first? My starting choices are a scoped workbench trial, a side-by-side launch comparison and a hull at flight scale.

## Neon review

After the initial assessments, I sent the draft to Gemini Neon High through `agy -p` for a second, read-only review. It traced three tasks through the proposed catalogue. I summarised its five comments and checked each against the repository.

| Neon’s comment | My assessment |
| --- | --- |
| Reorganising the Tray still hides controls used in several places. Private helpers look like public components. | **Adopt.** Our subsequent discussion placed documentation tools under Internals. Test the distinction by looking up a Field Guide table and a DS token table. Use the same task phrases and related entries for in-page links and the agent lookup. |
| A link to the Lab leaves the main pilot example outside the guide. | **Adopt with limits.** Show the shared pad example in the guide through the [existing host integration](../../apps/web/astro.config.mjs) if it fits. Retain the full Lab bench. Verify keyboard and landscape iPad gameplay on player screens. Keep the desktop example focused on pad feedback and leave the flight loop in the game. |
| Artists need a route from swatches to construction, placement and inspection. | **Adopt the route.** The axis difference is intentional and documented. Illustrate it. Keep one governing spec link and separate supporting guides. Defer a more complex metadata model until a concrete task needs it. |
| A shade edit already updates the ramp example. Native defaults could also change controls embedded in a document. | **Adopt both checks.** Use [Command bar](../../packages/design-system-docs/src/content/command-bar.mdx) to prove value derivation. Its [table](../../packages/design-system-docs/src/components/TokenTable.astro) currently prints supplied strings. Keep the Field Guide’s existing shared prose treatment on its [index](../../apps/web/src/pages/field-guide/index.astro) and [articles](../../apps/web/src/pages/field-guide/[slug].astro). |
| Spec status and ambiguous ownership could delay adoption. | **Address per change.** Settle ownership before adding checks. Resolve the specific verification gaps for each proposed change. A blanket rule against repeated file paths would conflate use with ownership. |

## Evidence from the two assessments

### Neon High’s assessment

In its independent source review via `agy -p` with `gemini-4-neon-high`, Neon found the strongest foundations in semantic colour roles, the CSS and Canvas checks, native buttons and links, dialog focus management and opt-in directional navigation. Keep those, the separate density of developer tools and the game’s ownership of flight and fitting rules.

1. **Move the guide out of the demo.** [Actions](../../packages/design-system-docs/src/content/actions.mdx) and [Choices](../../packages/design-system-docs/src/content/choices.mdx) each delegate almost all instruction to Svelte. [LabActions](../../packages/design-system-docs/src/components/LabActions.svelte) and [LabChoices](../../packages/design-system-docs/src/components/LabChoices.svelte) mix prose, API summaries, study links, state and examples. [Command bar](../../packages/design-system-docs/src/content/command-bar.mdx) shows a better technique. One small example supplies both the running control and the displayed source.
2. **Reconcile the contract before normalising appearances.** The [Actions spec](../specs/design-system/actions/spec.md) says 16 px horizontal padding. [Buttons](../../packages/design-system/src/styles/buttons.css) use the [token](../../packages/design-system/src/styles/tokens.css) that resolves to 32 px, also observed in Chrome. The same stylesheet declares `.button-group__section` as both `contents` and later `flex`. Decide the intended geometry before removing redundant CSS. Keep the minimum target and test long labels and stacked groups.
3. **Give consumers supported ways to compose surfaces.** [ShipBuilder](../../apps/web/src/components/ShipBuilder.svelte) sets `--_cut`, `--_fill` and `--_edge`, which [Surfaces](../specs/design-system/surfaces/spec.md) calls private. [PartCard](../../apps/web/src/components/hangar/PartCard.svelte) also writes the button fill directly. Establish which treatments the shared layer supports and compare fitted, held and blocked cards before changing those hooks.
4. **Cover recurring screen patterns.** Neon proposed setting rows, notices, panel headings, numeric readouts, fields and busy actions. It also flagged random group IDs in [SegmentedControl](../../packages/design-system/src/SegmentedControl.svelte) and possible edge clipping in [CommandBar](../../packages/design-system/src/CommandBar.svelte). Treat those last two as investigation leads. The four detailed radio descriptions resolved in my browser sample. I did not test hint placement at the viewport edge.

### Codex’s assessment

The title screen and Hangar already share a recognisable language. Cut corners, a single filled launch action and lime selection survive the jump from a sparse menu to a dense workbench. The most useful polish work is at the boundaries between a control and its surroundings.

| Observation | Consequence and proposed check |
| --- | --- |
| **Switch on a panel.** Compare [Settings](2026-12-21-design-system/settings1280.png), [Hangar](2026-12-21-design-system/hangar1280.png) and the [Choices example](2026-12-21-design-system/disabled1600.png). The [track](../../packages/design-system/src/Switch.svelte) and the Settings panel both compute to elevation 2. Only the marker reads clearly. | The OFF and ON markers look like separate badges in different columns. Try a surface-aware track or a quiet edge. Compare both states on the void, a console and a panel while preserving the full hit area and focus ring. |
| **Disabled feedback.** Hovering the disabled “Forced on” example changed the track filter from `none` to `brightness(1.2)`. Clicking left it checked. | The control invites an edit it rejects. Suppress the active hover cue while keeping the saved state legible. Check the forced stabilizers in the Hangar too. |
| **Choice details.** In [Choices at 1280](2026-12-21-design-system/chosen1280.png), “Corvette” runs into “Unavailable”. The Wasp facts sit beside its name while the next three sets wrap below. ArrowRight moved the zoom selection to 2× and showed focus. | Give the suffix breathing room and compare a consistent facts row at constrained widths. Keep the option name, description and keyboard selection intact. Check a long wrapped cockpit name separately. |
| **Comparing action states.** At [1280](2026-12-21-design-system/actions1280.png) the blocked state wraps under the row label, away from unavailable. At [1600](2026-12-21-design-system/actions1600.png) all six states align. | Keep unavailable and blocked adjacent at both widths. Let the example grid reflow by comparison group. Preserve actual button sizes. |
| **Backdrop composition.** [Settings](2026-12-21-design-system/settings1280.png) inherits brightness and blur from [FlightDeck](../../apps/web/src/components/FlightDeck.svelte). [Top Scores](2026-12-21-design-system/leaderboard1280.png) and the [MDX example](../../packages/design-system-docs/src/content/game-field-backdrop.mdx) use the overlay without that filtered stage. | The same scanlines read sharply on one screen and softly on another. The [backdrop spec](../specs/design-system/game-field-backdrop/spec.md) calls for the same treatment. Give the decorative composition one owner and check the same seed across hosts. Keep active flight and modal focus out of that comparison. |

The examples can also obscure which data they represent. [LabTabs](../../packages/design-system-docs/src/components/LabTabs.svelte) shows a Corvette with 8 slots and 140 mass. The Hangar shows 10 and 127. [Two ship revisions share the short name](../../packages/mode-a/src/lib/config.ts). Label the example as a sample fleet or use the player roster and its mount calculation when claiming to demonstrate the Hangar.

### Where I would narrow Neon’s recommendations

- **Preserve native groups.** Settings and Top Scores already use supported CSS strips. The [Actions spec](../specs/design-system/actions/spec.md) explicitly keeps native groups. Add directional navigation where the task calls for it.
- **Decide which action needs emphasis.** The [title screen](../specs/game/landing-page/spec.md) tints one blocked start action and promotes Hangar. The [Hangar](../specs/game/hangar/spec.md) disables four launches and associates each with one explanation. Compare that with four tinted buttons before adopting a universal rule. [Playground](../specs/game/playground/spec.md) deliberately uses red for both active and blocked messages.
- **Preserve interaction differences.** An unavailable tab remains discoverable, a disabled radio is skipped, and a focused tool can lose availability without losing focus. A single opacity value or disabled behaviour would hide these distinctions. Compare what the user can still do.

### Coverage and verification

| Audit at `49f197a4` | What it establishes |
| --- | --- |
| [Repository check](../../scripts/check-contracts.mjs) passed with 29 MDX entries covering 32 Svelte and CSS files. It also checked 23 Canvas colour roles, type families and the theme colour. | The collection covers the checked files. It does not measure guide quality or cover every public TypeScript export. |
| 19 of 24 specs below the design-system root have paired Contract and Usage lines. In all 19, the file sets matched the linked entry’s `defines`. | [Inputs](https://github.com/villetakanen/void-drift/blob/640318c9142a74fdafe552af0562df8d340c30c0/docs/specs/design-system/inputs/spec.md), [Artwork](../specs/design-system/artwork/spec.md) and [Side sheet](../specs/design-system/side-sheet/spec.md) each serve multiple pages. [Backdrop](../specs/design-system/game-field-backdrop/spec.md) lacks the pair. [Documentation layout](../specs/design-system/documentation-layout/spec.md) governs the shell. These need different treatment. |
| 28 references name 50 distinct files. Two paths recur. Surfaces and Game field backdrop both name `surfaces.css`. Parts and Engines both name `testing-marking.ts`. | File membership alone conflates defining a component with using it. The current check collects paths in a set, which hides overlaps. |
| The [Tray grouping](../../packages/design-system-docs/src/entries.ts) puts 24 references in Components, one in Game art and three in Helpers. Parts, Weapons, Engines and Cockpits sit in Components. | A reader looking under Game art finds only shade ramps. Group by task in the existing Tray. Preserve routes, the short overview and collection-driven navigation. |
| Nine child specs have empty verification lists, including Actions, Choices and Surfaces. `pnpm check:specs docs/specs/design-system` reports one existing error in [Artwork](../specs/design-system/artwork/spec.md). | The recorded verifier is a model where lint requires a human. The same spec still directs authors to register art pages in `lab-pages.ts`. Reconcile that instruction with the MDX collection when revisiting Artwork. Preserve provenance. |

### Examples to reuse or extend

- **Flight.** The [Lab index entry](../../apps/web/src/data/lab-pages.ts) for `/lab/controls` and the [DS guide](../../packages/design-system-docs/src/content/flight-controls.mdx) both say “Flight controls”. Label the bench “Thrust pads” and distinguish the pads and deck flaps inside the DS guide. The [working demo](../../apps/web/src/components/lab/LabThrustPads.svelte) already uses the real pad geometry and input resolver. Select LR to see both burn pads light. The demo has a state picker and pointer input. It does not bind the game’s flight keys. The [game controls spec](../specs/game/controls/spec.md#feedback) explains why holding both upper turn pads produces that same forward signal. The [DS input spec](https://github.com/villetakanen/void-drift/blob/640318c9142a74fdafe552af0562df8d340c30c0/docs/specs/design-system/inputs/spec.md#thrust-pads) also claims pad appearance. Resolve that overlap when assigning ownership.
- **Feedback.** [Top Scores](../../apps/web/src/components/Leaderboard.svelte) and [RankedResult](../../apps/web/src/components/RankedResult.svelte) cover loading, empty, retry and busy states. Compare focus and recovery before extracting a status pattern. Sorting and submission remain feature responsibilities.
- **Fields.** A scan of Svelte source under `apps/web/src/components/lab` found 25 native select tags in 11 files and 14 numeric inputs in seven. Compare [Sun Flight](../../apps/web/src/components/lab/SunFlightBench.svelte), [Render Model](../../apps/web/src/components/lab/RenderModel.svelte) and [ShipCAD stamp editing](../../packages/ship-cad/src/editor/ShipCadEditor.svelte). Preserve units, validation and deliberate commits when sharing presentation.

**Evidence limits.** I reviewed local Astro in desktop Chrome at 1280 × 900 and 1600 × 900, with selected pages at each width. Screenshots are linked above. External HTTPS requests were blocked, so the Top Scores capture shows the load failure and Retry action. Populated scores, physical iPad input, other browsers, assistive technology and reduced motion were outside this pass. The component checks were targeted observations. No product code or living spec changed.
