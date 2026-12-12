# Speed camera refresh

Bring the Speed camera in line with its [spec](../../docs/specs/game/camera/speed-camera/spec.md). Two behaviours change: where the ship sits on screen, and what a wrap does. Zoom does not change.

## Work

1. In [`Camera.ts`](../../packages/core/src/lib/physics/Camera.ts), make the ship rest behind the view centre, per [Ship placement and motion](../../docs/specs/game/camera/speed-camera/spec.md#ship-placement-and-motion). The camera is given the radius the offset is measured against.
2. Apply the wrap and reset rules in [Transitions and lifecycle](../../docs/specs/game/camera/speed-camera/spec.md#transitions-and-lifecycle).
3. In [`FlightDeck.svelte`](../../apps/web/src/components/FlightDeck.svelte), hand the camera that radius as [Game screen](../../docs/specs/game/game-screen/spec.md) states.
4. Set the hint in [`Settings.svelte`](../../apps/web/src/components/Settings.svelte) to the text in the spec.
5. Update [`Camera.test.ts`](../../packages/core/src/lib/physics/Camera.test.ts) to the spec's scenarios.

## Out of scope

The follow camera, flight with Speed camera Off, and the Lab tools. They keep working as they do today.

## Acceptance

- [ ] With Speed camera On, every item of the spec's [Definition of Done](../../docs/specs/game/camera/speed-camera/spec.md#definition-of-done) holds.
- [ ] The spec's scenarios for ship placement, wrap and reset pass as unit tests.
- [ ] The existing unit tests for zoom levels, speed demand, outward zoom, inward cuts and the entrance view pass without edits.
- [ ] With Speed camera Off, flight looks as it did before this task. The landing view and the Lab tools look as they did.
- [ ] `pnpm lint` and unit tests pass.
