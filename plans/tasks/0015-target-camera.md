# Target Camera

Build [Target Camera](../../docs/specs/game/camera/target-camera/spec.md) and use it for Mode A flight by default, as [Options](../../docs/specs/game/options/spec.md) states. Do this after the [Speed camera refresh](0014-speed-camera-refresh.md), which edits the same files.

Target Camera and Speed camera are separate features. Code they share today is an implementation choice.

## Work

1. Add Target Camera to [`Camera.ts`](../../packages/core/src/lib/physics/Camera.ts), per its spec. It is given an optional target point and a radius, and knows nothing about what either is in the game.
2. Add the interim target choice from the spec's [Architecture](../../docs/specs/game/camera/target-camera/spec.md#architecture) in Mode A, beside [`targeting.ts`](../../packages/mode-a/src/lib/targeting.ts).
3. In [`FlightDeck.svelte`](../../apps/web/src/components/FlightDeck.svelte), use Target Camera for flight when Speed camera is Off. Hand it the chosen target and the radius that [Game screen](../../docs/specs/game/game-screen/spec.md) states. FlightDeck does not choose the target.
4. Show the ZOOM readout in flight with Target Camera, per Game screen.

## Out of scope

The follow camera stays in Core. The landing view and the Lab tools keep using the cameras they use today. The `speedCamera` setting, its default and its schema do not change.

## Acceptance

- [ ] Every item of the spec's [Definition of Done](../../docs/specs/game/camera/target-camera/spec.md#definition-of-done) holds.
- [ ] The scenarios under the spec's [Target and zoom](../../docs/specs/game/camera/target-camera/spec.md#target-and-zoom) rules pass as unit tests, including the ten-second hold and the target beyond `1×`.
- [ ] The Options scenario “The Speed camera switch selects the camera” passes: a fresh device flies with Target Camera, and Speed camera On flies with Speed camera.
- [ ] The landing view and the Lab tools look as they did before this task.
- [ ] Replay outcome and score submission are the same with either camera.
- [ ] `pnpm lint`, unit tests and the Vitest Browser tests that name Speed camera pass.
