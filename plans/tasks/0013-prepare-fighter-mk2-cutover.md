# Prepare the Fighter Mk.2 roster cutover

Prepare the one-Fighter player roster on `dev`. Exercise the 0.8.0 roster in tests without activating it for the `fires-in-the-sky` client. Activate it during the [production release](../../docs/development.md#release).

## Work

1. Trace `fighter` and `fighter-mk2` through the [loadout schema](../../packages/mode-a/src/lib/schemas/loadout.ts), [ship setup store](../../apps/web/src/lib/stores/ship-setup.ts), and [flight defaults](../../packages/mode-a/src/lib/config.ts). Separate player selection and saved setups from [hostile builds](../../packages/mode-a/src/lib/salvage.ts), Lab tooling, and historical scores.
2. Update the Zod schemas first so the release roster governs player selection and saved-setup validation. For the 0.8.0 roster, remove the Playground-driven Fighter swap and use ordinary setup recovery for the retired Mk.1. Reuse the shipped [Mk.2 preview](0009-mk2-hull-drawing-in-core.md); do not change chassis or equipment tuning.

## Acceptance

- [ ] With the 0.8.0 roster, the Hangar offers exactly one Fighter (`fighter-mk2`) with Playground On or Off. Toggling Playground preserves the active ship, parts, and system options. An eligible Mk.2 fitting launches unchanged from PRESS START and Hangar Survival in either setting.
- [ ] With the 0.8.0 roster and no saved setup, PRESS START flies the Wasp with a Light Ion Cannon, Ion Point Defence, and Light ion engine.
- [ ] In either Playground setting, loading a setup whose active ID is `fighter` selects the Wasp, preserves valid current-roster fittings and options (including the saved Wasp and Mk.2 builds), and transfers nothing from Mk.1 to Mk.2.
- [ ] Mk.1 is not selectable or launchable as a player ship under the 0.8.0 roster. Its art and drawing code, Lab use, hostile A/H-K chassis aliases, and `fighter` on historical scores remain intact.
- [ ] The default `dev` client still uses the current ranked roster and encounters. `CHALLENGE` and `firestore.rules` are unchanged. Board activation, part sanctioning, ranked encounter changes, and player-facing copy are outside this task.

Contracts: [0.8.0 release decisions](../2026-12-09-0-8-0-release.md#agreed), [Active Ship](../../docs/specs/game/active-ship/spec.md#constraints), [Playground](../../docs/specs/game/experimental/spec.md#constraints), and [Hangar](../../docs/specs/game/hangar/spec.md).
