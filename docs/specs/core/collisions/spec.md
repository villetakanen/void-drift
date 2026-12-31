---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-31T20:40:55Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-31T20:43:40Z"
---

# Collisions

## Context

The flight simulation resolves collisions between all physical bodies. Each
body defines its collision geometry once. Physical contact and weapon queries
use that geometry at the body's current position and orientation. When two dynamic
bodies would clear each other after a shallow clip, the contact should barely
disturb either body's flight.

## Blueprint

Core uses one deterministic solver for every pair of physical bodies. It
resolves sustained contacts together.
The shapes determine the intersection maths. A [ship](../ships/spec.md)
supplies its chassis shape, a [derelict](../derelict/spec.md) its remaining
material, and a [planet](../world/planets/spec.md) or [star](../world/star/spec.md)
its surface.

As bodies move and turn, resolve fresh contacts at first touch in time order.
If both bodies survive and their normal closing speed at first touch is below
the rebound threshold, the solver may delay only the cancellation of inward
normal motion until the end of the same 240 Hz physics substep. This requires
that no event competes with the contact and the delay preserves every gameplay outcome.
Use continuous detection wherever a substep boundary could miss a strike
or event order could change the outcome.
A warp starts a new path at the arrival point. Resolve simultaneous contacts
in a stable order independent of body enumeration, respecting event precedence
where the governing rules define it. Expiry precedes an impulse due at the same
instant. After an event changes motion, geometry
or body membership, recompute affected contacts for the rest of the step.

| Body class | Physical bodies | Exerts collision force | Receives collision force |
| --- | --- | --- | --- |
| Kinematic | Stars and planets, indestructible and following prescribed paths | Yes | No |
| Dynamic | Ships and wrecks, including partly shed wrecks | Yes | Yes |
| Transient | Drones, detached fragments and energy cells | No | Yes |

At each fresh contact, resolve eligible gameplay consequences, including
damage, destruction, breakup and collection. On retouch, resolve any gameplay trigger rearmed by its own separation
rule even if physical contact counts as sustained. This includes [collective separation after a ram](../derelict/spec.md#scenarios).
Core sets collision damage. A damaging ship-to-ship
impact deals 5 hull damage to each damageable ship.
[Practice](../../game/test-flight/spec.md#scenarios) protects the player from
hull loss. Each mode governs its run endings.
[Survival](../../game/survival/spec.md#constraints) owns ranked seasonal physics.

Resolve the physical response only if both bodies survive. A body receives an
impulse only if its class receives force, its partner exerts force and their
surfaces are closing. Apply the impulse along the contact normal. Measure relative
normal closing speed at the contact point, including the rotation of both
surfaces. When an impact receives the full rebound response, restitution
sets the rebound speed as a fraction of that closing speed. The body exerting force
sets the coefficient to 0.8 if kinematic or 0.25 if dynamic.
Mass, turning inertia and the offset from the flight pivot determine the
change in velocity and spin.
Two bodies that exert and receive force exchange equal and opposite impulses.
A ship’s spin stays within its turn limit. Correct overlap only on a body that
can receive force from its partner. At the end of each physics substep, surface
penetration is at most 1 u per surviving pair in which either body can receive
force from the other. Position correction alone causes no impact
or damage.

A weapon can query the same material with a ray at discharge, a projectile
or wave moving through a step, or an area at eruption. Each weapon governs
eligibility, timing, blockers and damage. See
[mounted targeting](../../game/targeting/spec.md),
[plasma](../../game/plasma-rifle/spec.md) and [drones](../../game/drone-launcher/spec.md).

## Scenarios

```gherkin
Feature: Collisions

  Scenario: Two fragments strike between flight steps
    Given two drifting fragments on intersecting courses
    When their material meets between flight steps and both survive
    Then the simulation registers one contact episode
    And each fragment continues on its course through the other

  Scenario: A fragment strikes a passing wreck
    Given a detached fragment is drifting towards a partly shed wreck
    When it strikes the remaining wreck material at a normal closing speed of 8 u/s and both survive
    Then the fragment deflects from the wreck
    And the contact leaves the wreck’s course and spin unchanged

  Scenario: A ram destroys a wreck
    Given a ship and a wreck on a collision course
    When the ram destroys the wreck and the ship survives
    Then the wreck breaks up and the ship takes the configured ram damage
    And the destroyed wreck imparts no impulse to the ship

  Scenario: A planet moves into a drifting wreck
    Given a wreck lies in the path of an orbiting planet
    When the planet's surface reaches the wreck
    Then the wreck breaks up at that contact
    And the planet continues on its orbit

  Scenario: Simultaneous impacts in a replay
    Given the same bodies, identities and motion with two impacts due at the same instant
    When the simulation advances with the bodies listed in a different order
    Then it resolves the impacts in the same order with the same resulting motion and surviving bodies

  Scenario: A gentle strike destroys a ship before a harder strike
    Given ship B has 5 hull and its first contact with ship C can deal damage
    And ship A is on course to strike B at 8 u/s normal closing speed three quarters through the substep
    When B first touches C at 2 u/s normal closing speed one quarter through the substep
    Then the collision with C destroys B at first touch
    And A receives no damage or impulse from B

  Scenario: Two ships pass with overlapping collision bounds
    Given two ships have overlapping bounds as they fly past one another
    When their collision shapes clear each other throughout the pass
    Then neither receives an impulse or hull damage from the pass

  Scenario: A wreck has an opening
    Given a ship crosses a wreck’s bounds
    When its chassis clears the remaining material
    Then the pass causes no ram damage or breakup
    When a wing strikes a remaining plate on a later pass
    Then the wreck and ship resolve the ram at that plate

  Scenario: A wing strikes another ship between flight steps
    Given a pilot is turning across the path of another ship
    When the wing makes a substantial off-centre strike between flight steps at a normal closing speed of 8 u/s and both survive
    Then both ships deflect and their contact surfaces separate
    And an off-centre impulse changes spin within each ship's turn limit

  Scenario: A head-on impact between ships of different mass
    Given two ships of different fitted mass approach one another
    When both survive a collision whose contact normal passes through both flight pivots
    Then the lighter ship has the larger change in velocity
    And the impact adds no spin to either ship

  Rule: During sustained contact, a body that can receive force from its partner resists penetration while remaining free to slide, rotate and separate

    Scenario: Equal ships thrust against each other
      Given two identical ships meet nose to nose with equal and opposite thrust
      And their surfaces first meet at a normal closing speed of 2 u/s
      When both keep thrusting along the line through their flight pivots
      Then they settle against each other without repeatedly rebounding
      And their surfaces overlap by at most 1 u at the end of each physics substep

  Rule: When two dynamic bodies would naturally clear each other after a brief shallow clip, the impulse and its turning effect decrease progressively as the clip becomes more glancing

    Scenario: A wingtip brushes a passing ship
      Given two damageable ships whose paths would carry their surfaces clear after a brief shallow clip
      And their next strike is eligible for collision damage
      When their wingtips touch and both ships survive
      Then both take the configured collision damage at first touch
      And both emerge close to their incoming courses and spin rates

  Rule: Every other fresh strike eligible for an impulse receives the full response determined by closing speed. Below 5 u/s the impulse cancels inward normal motion. At 5 u/s or faster, restitution applies. This threshold affects rebound only.

    Scenario Outline: First contact between damageable ships
      Given two ships approach nose to nose along the line through their flight pivots
      When their surfaces first meet at a relative normal closing speed of <closing> and both survive
      Then both ships take the configured collision damage at first touch
      And their relative normal separation speed is <outgoing> after the impulse

      Examples:
        | closing  | outgoing |
        | 4.99 u/s | 0 u/s    |
        | 5 u/s    | 1.25 u/s |
        | 8 u/s    | 2 u/s    |

  Rule: A pair resumes sustained contact across gaps below 0.1 u unless a separate event redirects a body into a renewed strike. At or beyond 0.1 u their next touch is a fresh strike.

    Scenario Outline: Two ships touch again during a scrape
      Given two ships have struck and their closest surfaces then reach a maximum gap of <gap>
      When their surfaces meet again without redirection by a separate event
      Then the solver treats the touch as <response>

      Examples:
        | gap     | response          |
        | 0.099 u | sustained contact |
        | 0.1 u   | a fresh strike    |
        | 0.11 u  | a fresh strike    |

    Scenario: A redirected ship strikes again within the same step
      Given two ships rebound and their closest surfaces clear by only 0.01 u
      When another collision redirects one into the other at a normal closing speed of 8 u/s within the same flight step
      Then the ships rebound from the new strike
      And their earlier damaging impact and small clearance prevent further hull damage between them

  Rule: After each damaging impact between two dynamic bodies, their closest surfaces must reach at least 5 u apart before another strike between them can deal collision damage

    Scenario: A scrape and a second damaging impact
      Given two damageable ships approach each other for the first time and each strike closes at 8 u/s along the normal
      When their collision shapes strike
      Then each ship takes hull damage once
      When they remain in contact
      Then neither takes further hull damage from the scrape
      When their closest surfaces clear by only 4.9 u and they strike again
      Then both ships deflect and neither takes further hull damage
      When their closest surfaces reach exactly 5 u apart and they strike again
      Then both ships take contact damage again
```
