# Show the light source on its circular path

Refine the stage artwork delivered by [Task 0032](https://github.com/villetakanen/void-drift/blob/c9100788/plans/tasks/0032-shipcad-authored-light.md) on `feat/shipcad`. The [Light tool](https://github.com/villetakanen/void-drift/blob/c9100788/docs/specs/shipCAD/editor/light/spec.md#controls) already computes the handle’s bearing and sweep. Use the same centre and radius for the drawing and the drag path in [LightHandle.svelte](https://github.com/villetakanen/void-drift/blob/c9100788/packages/ship-cad/src/editor/LightHandle.svelte).

## Acceptance

- [ ] While Light is active, draw a dashed brand-yellow circle around the visible stage centre. Keep the whole path visible while the handle rests and while it moves. The guide passes behind the handle through its centre and lets pointer input reach the stage.
- [ ] Keep the existing sun glyph. Replace its round backing with a triangle centred on the guide, with the sun centred on the triangle. Rotate the triangle with the bearing. Its tip points away from the stage centre and its wide edge faces inward, so the cone opens toward the ship.
- [ ] Inspect the rendered control at 1280 CSS px or wider. At 12 o’clock the tip points up and the wide edge faces down. Drag to 3 o’clock: the tip now points right, the wide edge faces left, and the sun’s centre follows the dashed circle throughout the drag.
- [ ] Open Options and the four previews and check that guide and handle resize together, clear of the controls. Pan and zoom the ship, adjust direction by keyboard, and switch tools. The guide follows the same screen-space geometry and visibility as the handle. Preserve the existing pointer target, focus indication and drag behavior.
