# Sound engineering — 15 December 2026

The aim is an expressive sound workshop and a repeatable way to hear its results aboard a flying ship. This report preserves the discussion; its audition ideas and instrument proposals are not approved sounds, specifications or authorization to change gameplay. The [sound direction](../DESIGN.md#sound-direction) is the broader design context. The earlier [flight sound report](2026-12-12-flight-sound-effects.md) supplies other cue briefs, not listening results.

## Why two instruments

The #57 propulsion audition explores staged sequences with one fundamental-frequency control. Its [model](../../apps/web/src/lib/lab/propulsion-sound/model.ts) explicitly describes timers rather than simulated flight. That is useful for a first comparison, but a single pitch and scripted timer do not offer enough creative range to discover a sound.

**Sound Studio (#58)** is the workshop: shape a voice while looking at a real ship and flame, hold Space to burn, release, and play. Pitch, brightness, grit, pulse, attack and release invite experimentation without requiring the designer to understand synthesis. Presets, live edits, A/B comparison and locally saved recipes make an accidental discovery worth keeping and revisiting. The in-progress [Studio component](../../apps/web/src/components/lab/sound-studio/SoundStudio.svelte), [flight view](../../apps/web/src/components/lab/sound-studio/StudioFlight.svelte), [recipe](../../apps/web/src/lib/lab/sound-studio/recipe.ts) and [synth](../../apps/web/src/lib/lab/sound-studio/synth.ts) show the current exploration, not a finished production sound system.

**[Ship Sound Bench](../../apps/web/src/components/lab/ship-sound/ShipSoundBench.svelte)** (`/lab/ship-sound`) is the complementary listening prototype. It runs [fixed fittings](../../apps/web/src/components/lab/ship-sound/fittings.ts) in an [isolated Practice simulation](../../apps/web/src/components/lab/ship-sound/flight.ts) with replenished power. It does not test energy exhaustion. The [flight view](../../apps/web/src/components/lab/ship-sound/BenchFlight.svelte) and [audio](../../apps/web/src/lib/lab/ship-sound/audio.ts) use the same simulation steps. The bench does not yet load Studio recipes or carry sounds into gameplay.

For a first comparison, play B1 with the default Heavy ion. Listen at two seconds, when both inputs release. Select B and restart. Only settling changes, from 1.4 to 4 seconds. Switch between Machinery and Hull to hear which part of the sound outlasts the burn.

## What the pilot hears

The camera can pull back, but the listener remains in the pilot seat. With eyes closed, the pilot should hear the instant thrust cuts off, then hear how hard the ship has been working. Start with a recognizable physical cause and stylise it for weight and readability, as light effects do. The result need not be physically literal, but should not become weird, comic or musical for its own sake.

The useful analogy is [live light and accumulated effects](../specs/game/render/effects/spec.md): LFX describes what is happening now; FX carries world history. For sound, explore immediate machinery voices per installed unit alongside **one ship-carried structural response**, rather than a separate tail that follows each engine. Unlike painted world light, this history travels with the ship:

- Sustained load builds a bounded low rumble that settles after work stops.
- Impulses independently strike a metallic ring, which has its own decay.
- New loads and strikes add to what remains; switching engines does not reset the ship's history. Soloing a source must not remove its past contribution to that shared history.
- The same engines in different chassis can therefore retain their machinery identity while the ship's structural response gives each chassis its own character.

The listening question is whether the structural response conveys the previous load without concealing the instant of cutoff.

## Audition palette

These are deliberately broad starting points, not selected recipes:

| Source | Character to try |
| --- | --- |
| Ion family and stabilizers | Related, irregular electrical static: fine and nimble for stabilizers, increasingly dense and heavy for larger ions. Avoid synthesizer-like sweeps. |
| Plasma | Abrupt ignition into a forceful roar; compare its onset and sustained body with Ion. |
| Fission | A short, deep report for each **paid** pulse; each strike renews the metallic resonance of the frame. A request without a paid pulse should not imply a firing. |

Later, onboard devices and impacts could produce local consequences in the same shared structure. Start with distant events silent rather than assuming every visible event needs a sound. These examples are illustrative, not adopted cue decisions; the earlier report's weapon and encounter ideas remain separate proposals.

The workshop can explore synthesis through electrical textures, noise, transients and resonators, not just an oscillator. Verified CC0 samples are an optional exploration source only, with creator, original source, item and licence provenance retained. The [architecture](../ARCHITECTURE.md#agreed-boundaries) currently excludes external audio assets unless there is no other way; a sample audition does not waive that boundary or adopt an asset.

## Repeatable flight comparisons

Prefer the shared Motion and lighting B1–B3 graphs to recording individual performances: the same inputs and moment can be replayed for every candidate. The [burn definitions](../../apps/web/src/lib/instrument/burns.ts) are 14 seconds at 60 ticks per second. They prescribe controls, not guaranteed delivered thrust or silence: engine charge, recovery, power and automatic stabilization can change what actually happens.

| Burn | Input and idle opportunities |
| --- | --- |
| B1 Course | Both 0–2 s; neither 2–3; left 3–4; neither 4–5; both 5–6; neither 6–7; right 7–8; neither 8–9; right 9–10; neither 10–11; both 11–14. |
| B2 Turn | Both 0–6 s; left 6–8; neither 8–9; both 9–14. |
| B3 Weave | Both, left, right repeat; each round's step grows by 0.3 s, truncated at 14 s. There is no both-controls-idle interval. |

B1 offers several one-second input releases and B2 only one; neither proves a long tail has fully settled. B3 stresses switching and overlap, not a clean idle. Test longer silence or isolated events separately when needed, and listen to delivered output rather than treating released controls as proof that all devices are quiet.

For the proposed bench, keep simulation, flame, events, graphs and audio on a common clock and preserve their relative timing through pause, restart and loop. Make per-unit variation fixed and repeatable between comparisons, while still distinguishing installed units. Include mixed fittings and solo/all listening without changing accumulated structural contributions. Offer three level-matched choices so loudness does not choose the winner.

Save and edit engine startup, running, shutdown and pulse character separately from structural rumble and ring. Pin an engine while comparing settling alternatives, then pin the structure while comparing engines; replay the same moment each time. Recipes should eventually have a path to gameplay handoff, but this exploration does not adopt or integrate them into play.

## Listening exercises

1. **Cutoff and work:** On B1, compare a short burn with the longer opening burn at matched level. Close your eyes: can you locate release before the structure settles, and hear which burn worked longer?
2. **Shared memory:** Use a mixed fitting and switch active engines before the previous response has faded. Compare solo and all: does the ship retain the earlier contribution without confusing which machine is active?
3. **Pulse and identity:** Compare three level-matched Fission candidates on the same paid events, including closely spaced pulses. Does each strike read without restarting the whole tail? Repeat one engine on different chassis and listen for both engine family and chassis character.
4. **Creative contrast:** In Studio, start from a preset, hold Space and change one control; save the discovery locally and compare it with the original at the same listening level. Then audition it in the repeatable flight context before drawing conclusions.

These are proposed exercises, not completed listening evidence. Code and graphs can establish timing and repeatability; they cannot establish whether a sound conveys weight or whether two voices are distinguishable to a listener.
