# Rotate the 0.8 title-screen hints by group

Have the spec-writer amend the [title-screen hints spec](../../docs/specs/game/landing-page/hints.md) to define the four-slot cycle. Update the [authored hints](../../apps/web/src/data/landing-hints.ts) with the copy below and implement the cycle in the [title screen](../../apps/web/src/components/TitleScreen.svelte).

## Acceptance criteria

- Each title-screen visit starts with the opener. The first nine displays follow this sequence: opener → list 1 → list 2 → list 3 → opener → list 1 → list 2 → list 3 → opener.
- At each list slot, randomly draw one line from that list. Every line in the list is eligible on each visit to its slot.
- The authored content contains the opener and the ten lines below, grouped as shown.
- The rotation retains the existing eight-second cadence and fade. Reduced motion keeps the opener static. The narrow-screen orientation status still takes precedence.
- The amended spec covers the group order, random selection and opener recurrence, and passes `pnpm check:specs`.

## Opener

0.8.0 — Ranked Challenge: The Nuclear Family. That next Scout on a ranked run could be a carrier.

## List 1

- Take the Advance XF-1 Interceptor Mk.2 for a ranked run
- Slot in a drone launcher for that little extra punch
- The phased fission engines will make you a lot faster

## List 2

- Hold A and D together to thrust
- Turn on Playground to fly more ships and parts
- Activate the Speed camera for a more precise steering

## List 3

- Remnants of the Oberon Monolith still drift from the Battle of Terra.
- Luna Heavy Industries’ WASP was the workhorse of the Sol Allied Fleet.
- The Samurai of Sirius favour oversized plasma rifles and have little regard for orbital mechanics.
- Many of the Advance Hunter-Killers still linger between the stars, looking out for easy prey
