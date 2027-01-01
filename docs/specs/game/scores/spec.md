---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2027-01-01T19:01:17Z"
verified:
  - by: "human:ville-takanen"
    at: "2027-01-01T19:31:40Z"
---

# Scores

## Context

Players compare ranked Survival results on a shared board without signing up.
The competition is casual: the player's browser reports the score, and the
store validates the record and its owner, not whether the run was honest.
Saved fittings and flight options let designers see which builds produced
scores without exposing those details on the board.

## Blueprint

### Architecture

- [`HighScoreSubmissionSchema` and `HighScoreSchema`](../../../../packages/mode-a/src/schemas/highscore.ts)
  define the submission and saved record. Change the schemas first when the
  record changes. [`firestore.rules`](../../../../firestore.rules) enforces the
  same record shape and authorizes access to `artifacts/void-drift/scores/{challenge}_{userId}_{shipId}`.
- The [Firebase client](../../../../packages/mode-a/src/lib/firebase.ts) signs
  players in anonymously and automatically, saves and loads scores, and reads
  the player's own best for the [ranked result action](../game-over/ranked-result/spec.md).
  That action owns the best check, initials entry and submission feedback.
- The [Game contract](../spec.md#constraints) defines ruleset boundaries and
  which runs can submit, including the [Playground](../playground/spec.md)
  gate. [Survival](../survival/spec.md) owns the score, time and ending;
  [Active ship](../active-ship/spec.md) owns the ship and fitting flown.
- [Top Scores](../../../../apps/web/src/components/Leaderboard.svelte) owns
  board presentation and uses the shared [game field backdrop](../../design-system/game-field-backdrop/spec.md)
  unchanged from the Title Screen and Settings.

### Constraints

- **Record.** A saved record requires every field in `HighScoreSchema` and no
  others, in both the schema and Firestore rules. Initials are three letters
  A–Z entered by the player. Save the run's whole-number score and survival
  time in seconds to millisecond precision, with no ceiling on either. Save
  the ending cause, ruleset and anonymous player ID with the flown roster ID,
  fitted part IDs, and `stabilizers` and `linkedEngines` values as flown. Any
  ship in the game fits the record shape; the store keeps no ship allowlist.
  That does not determine ranked eligibility.
- **Writes.** Firestore rejects unauthenticated writes, writes by anyone other
  than the owner, malformed records and document IDs that do not match the
  record's challenge, anonymous user ID and ship roster ID. Each player keeps
  one best per ship per board, regardless of fitting. On every ranked board, a
  valid score of zero can be saved as the first personal best for that ship.
  Only a strictly higher score can replace a saved best, without changing its
  ruleset. Firestore rejects deletions.
- **Board lifetime.** The client reads and writes only the board named by its
  `CHALLENGE`; clients with the same name share that board. A new ruleset adds
  a separate board and a matching write rule without removing the rules for
  previously released clients. Firestore permits writes only for named
  rulesets. Unnamed rows remain stored and readable through Firestore, not
  writable or included on another ruleset's client board. Reads require
  authentication; list reads need a limit of 30 or fewer.
- **One-time 0.7.5 exception.** Only the [weapon reserve correction](../parts/spec.md#weapon-operation)
  may change ranked play on the existing 0.7.x board. The 0.7.x line keeps
  the same board name.
- **Board presentation.** Top Scores loads the 30 highest scores for the
  client's ruleset in descending score order and skips rows that fail the
  client's schema without treating them as a load error. It shows score and
  time, labels scores as casual and player-reported, and hides the fitting,
  stabilizers and linked-engines choices. The shared
  [SegmentedControl](../../design-system/segmented-control/spec.md#architecture) offers
  **By score** (default) and **By time** as a single radio choice.
- **Availability.** No score feature blocks starting, playing or finishing a
  run. Missing Firebase configuration or a failed save leaves play available
  and explains the score failure; see [Ranked result](../game-over/ranked-result/spec.md#constraints)
  for submission feedback.

## Scenarios

```gherkin
Feature: Scores

  Scenario: Read a historical Frigate score
    Given a valid score on the current board records the Mark II Escort Frigate as "corvette"
    When Top Scores loads that row
    Then it retains the score with ship ID "corvette" distinct from "corvette-mk1"

  Scenario: Reject a new Frigate submission
    Given a new score submission names "corvette" as its ship ID
    When the client validates the submission
    Then it rejects the submission before writing the score

  Scenario: A first personal best can be zero
    Given my ranked Survival run ends after 0.500 seconds
    And I earn no points beyond time alive
    And I have no saved best for this ship on that board
    When I enter valid initials and save
    Then the score is saved as 0 with the run's time, ship, fitting and flight options

  Scenario: An equal score with a different fitting keeps the best
    Given I hold a saved score of 42 with one ship
    When I submit another result of 42 for the same ship in a different fitting
    Then the existing record, including its fitting, stays unchanged

  Scenario: One best per ship
    Given I hold a saved score with one ship
    When I save a run with another ship
    Then I hold a saved score for each ship on the same board

  Scenario: Players share one board
    Given two anonymous players use clients with the same ruleset and valid Firebase configuration
    When they each save a ranked run that places in the top 30
    Then Top Scores shows both scores and times

  Scenario: The weapon reserve correction keeps existing scores
    Given the existing 0.7.x board has scores saved by 0.7.4
    When the 0.7.5 weapon reserve correction is released
    Then 0.7.5 ranked Survival still reads and submits scores on that same board
    And existing scores stay unchanged, with no reset or migration
    And the Firestore rules are unchanged

  Scenario: Re-sort the loaded board without changing its membership
    Given Top Scores has loaded rows in score order
    When I select By time in the Score order control
    Then the same rows appear in descending survival time, with higher scores first when times tie
    When I select By score
    Then the original score order returns

  Scenario Outline: Top Scores cannot load
    Given <condition>
    When I open Top Scores
    Then it says "Couldn’t load Top Scores." and offers Retry

    Examples:
      | condition                |
      | Firebase is unconfigured |
      | the board request fails  |
```
