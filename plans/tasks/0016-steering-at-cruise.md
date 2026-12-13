# Keep steering authority at cruise

Deliver for 0.8.0. Use `dev` for pre-production work under the
[release branch flow](../2026-12-09-0-8-0-release.md#agreed).

At the powered cruise ceiling, a steering command should still turn the ship.
The [Fission review](../../docs/reports/2026-11-27-gemini-carbon-fission-review.md#steering-at-cruise)
shows the failure with a side-mounted Fission drive and stabilizers off.
[`buyFissionIgnition`](../../packages/mode-a/src/lib/build-flight.ts) scales
mount torque by the same fraction as the velocity kick. A forward component
can reduce that fraction to zero even when the mount can turn the hull.

## Work

1. Reproduce the failure on the Fighter Mk.2 with side Fission and stabilizers
   off. Compare straight and angled mounts for Fission and continuous engines
   to establish where the same loss of steering occurs.
2. Settle how translation and hull rotation respond at and above cruise,
   including when a steering-only Fission command counts as a paid ignition.
   Resolve the [Ships](../../docs/specs/core/ships/spec.md#scenarios) and
   [Fission Engine](../../docs/specs/game/fission-engine/spec.md#scenarios)
   contracts and obtain human verification before implementing a change that
   requires a spec amendment.
3. Implement the agreed behavior in shared flight logic as part of 0.8.0
   release prep. Keep equipment values and exhaust timing fixed.

## Acceptance

- [ ] With stabilizers off, a ready and powered side Fission drive turns the
  Mk.2 in the commanded direction at cruise, within its turn limit.
- [ ] Engine thrust cannot increase speed past the powered ceiling. If gravity
  or coasting has already carried the ship faster, steering does not clamp its
  existing speed down to the ceiling.
- [ ] Focused flight tests cover straight and angled commands at the ceiling,
  steering above it, and Fission payment and recovery for both an accepted
  steering ignition and a withheld forward-only command.
- [ ] The same steering rule applies to live flight and replay. The published
  0.7.7 client keeps its `fires-in-the-sky` ranked behavior.
