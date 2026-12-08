# Verify Wasp and Fiddler stabilizer forces and exhaust

[Task 0006](0006-stabilizer-pairs-as-chassis-data.md) preserved a legacy mismatch: the Wasp’s simulated sideways impulse does not follow the force direction implied by its lit outlets. The Wasp should fire opposing-side outlets. Verify the Fiddler’s intended behavior separately; shared code does not establish shared intent.

## Acceptance

- For each ship, trace turns and spin braking in both directions. Record the selected outlets, ship-local impulse, torque, and visible exhaust direction. Start with the [Core declarations](../../packages/core/src/ships/stabilizers.ts), [flight calculation](../../packages/mode-a/src/lib/build-flight.ts), and [plume emitters](../../packages/mode-a/src/lib/build-renderer.ts). Separate the Fiddler’s main-engine response from its stabilizer impulse.
- Compare each trace with the [Ships spec](../../docs/specs/core/ships/spec.md) and [Effects spec](../../docs/specs/game/render/effects/spec.md). Identify which discrepancies are bugs, intentional behavior, or unresolved design questions. Preserve the Wasp’s opposing-side firing pattern in any recommendation.
- Deliver findings and a recommendation. Leave gameplay, tests, and specs unchanged in this investigation.
