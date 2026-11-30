---

generated:
  by: "openai-codex/gpt-6.2-sol"
  at: "2026-11-30T06:46:49Z"
verified: []

---

# Scores

## Blueprint

### Context

Players can save a Survival score to a shared board and see how they compare.
The competition is casual: scores are reported by the player's own browser and
nobody signs up. A client uses only the board of the [ruleset](../spec.md)
it carries.

A saved score also records what was flown, the ship, its fitting and its
stabilizer and linked-engines choices, so the
game's designers can see which ships and parts the scores come from. That is
for game design and is not shown to players.

### Architecture

- **Contract.** `HighScoreSubmissionSchema` and `HighScoreSchema` in
  `packages/mode-a/src/schemas/highscore.ts` define the saved score, and
  `CHALLENGE` there names the client's ruleset and so its board. A change to
  what is saved is made in these schemas first.
- **Store.** Scores live in Firestore at
  `artifacts/void-drift/scores/{challenge}_{userId}_{shipId}`. `firestore.rules`
  enforces the same shape as the schemas and who may write.
- **Client.** `packages/mode-a/src/lib/firebase.ts` signs the player in
  anonymously, saves a score and loads the board.
  It also reads the player's own best (`loadPersonalBest`) for the
  [ranked result action](../game-over/ranked-result/spec.md).
  `apps/web/src/components/Leaderboard.svelte` shows it.
- **Neighbours.** The [game contract](../spec.md) and
  [Playground](../experimental/spec.md) own which runs may be saved.
  The [ranked result action](../game-over/ranked-result/spec.md) owns the
  personal-best check, initials and submission experience at game over.
  [Survival](../survival/spec.md) owns the score and the time. The
  [active ship](../active-ship/spec.md) owns the ship and fitting that a run
  flew.
- **Presentation.** Top Scores uses the shared
  [game field backdrop](../../factory/design-system/game-field-backdrop/spec.md)
  unchanged from the Title Screen and Settings. The backdrop owns its
  decorative system and scrim; this page owns the score board.

### Constraints

- **What a saved score holds.** Exactly these, and nothing else:

  | Field           | Holds                                                       |
  | --------------- | ----------------------------------------------------------- |
  | `initials`      | Three letters, A to Z, typed by the player                  |
  | `score`         | The run's Survival score, a whole number with no ceiling    |
  | `seconds`       | The time survived, in seconds with milliseconds, no ceiling |
  | `deathCause`    | How the run ended                                           |
  | `shipId`        | The ship flown                                              |
  | `fitting`       | The parts fitted to that ship, as a list of part ids        |
  | `stabilizers`   | Whether the ship flew with stabilizers on                   |
  | `linkedEngines` | Whether the ship flew with linked engines on                |
  | `challenge`     | The name of the ruleset the run was flown under             |
  | `userId`        | The anonymous player who saved it                           |

- **Any ship.** `shipId` can hold any ship in the game. The store keeps no list
  of ships of its own.
- **One best per ship.** Each player keeps one saved score per ship on a
  board, whatever the fitting. A run replaces it only when its score is higher.
  A player can therefore hold several rows on the board, one for each ship.
- **Scores stay.** A saved score can be raised but not deleted, and only by the
  player who saved it.
- **Anonymous.** The player is signed in anonymously and automatically. Reading
  the board needs that sign-in, and a read is limited to the board's length.
- **The board.** Top Scores lists the 30 highest scores of the client's
  ruleset, highest first, with score and time, and says that scores are
  casual and reported by players. The player can re-sort the listed rows by
  time through the shared SegmentedControl. By score and By time are mutually
  exclusive values, not independent pressed buttons. The fitting and the two ship choices are not shown.
- **A ruleset is a board.** Scores of different rulesets use separate boards
  except for the correction below. A client saves to, raises and lists only
  the board named by its `CHALLENGE`. Every client with that name shares its board.
- **0.7.5 weapon reserve exception.** The [weapon funding correction](../parts/spec.md#weapon-operation)
  is a one-time change to ranked play on the existing `fires-in-the-sky` board.
  The 0.7.x line keeps that name; the correction leaves existing scores and
  `firestore.rules` unchanged. This exception covers only this correction.
- **Boards stay open.** `firestore.rules` holds one rule for each ruleset a
  released client carries, and a ruleset's rule is not removed when another
  ruleset is added. Rows of a ruleset the rules do not name stay stored and
  are not written.
- **Continuous play.** Without Firebase, or when saving fails, the game plays
  on and says why scores are unavailable.

## Contract

### Definition of Done

- C1: Saving writes `artifacts/void-drift/scores/{challenge}_{userId}_{shipId}`,
  and an equal or lower score leaves the stored one unchanged.
- C2: Firestore rules reject a write that is unauthenticated, owned by
  another player, malformed, under a mismatched document id, for a ruleset
  the rules do not name, lower than the stored score, carrying an extra field, or a
  deletion, and reject unbounded or unauthenticated list reads.
- C3: `seconds` is saved with milliseconds and has no ceiling, in the
  schema and the rules.
- C4: `score` has no ceiling in the schema or the rules.
- C5: `shipId` accepts any ship in the game, and the rules hold no list of
  ships.
- C6: `fitting` is saved as the list of the flown ship's part ids, with
  `stabilizers` and `linkedEngines` as flown, and each is
  required by the schema and the rules.
- C7: Top Scores lists the 30 highest scores of the client's ruleset with score
  and time, labelled as casual and reported by players.
- C8: The shared SegmentedControl selects By score or By time with native radio
  semantics, defaults to score, and reorders only the already loaded rows.
- C9: The board shows no fitting and neither ship choice.
- C10: Two anonymous players can each save a run and see both on the board.
- C11: If the board cannot load, including with Firebase unconfigured, it says
  “Couldn’t load Top Scores.” and offers Retry.
- C12: Firestore rules accept a write only for a ruleset they name, and a
  raised score keeps its ruleset; rows of a ruleset the rules do not name
  remain stored and readable.
- C13: Top Scores renders the same shared game field backdrop as the Title
  Screen and Settings.

### Regression guardrails

- The schemas and `firestore.rules` describe the same record; a field is never
  in one and not the other.
- Rules bound the data and its owner; they are never treated as proof of an
  honest run.
- A new `CHALLENGE` value adds a matching rule to `firestore.rules` and
  starts a separate board. The rules of rulesets that released clients carry
  stay in place.
- A client never reads or writes a board other than its own ruleset's.
- A stored row that fails the client's schema is skipped when the board loads,
  not shown and not an error.
- No score feature blocks starting, playing or finishing a run.

### Scenarios

```gherkin
Feature: Scores

  Scenario: Saving a score records what was flown
    Given I finished a ranked Survival run
    When I enter my initials and save
    Then my score, time, ship and fitting are saved to my client's board
    And whether I flew with stabilizers and with linked engines

  Scenario: An equal run keeps the best
    Given I hold a saved score of 42 with one ship
    When I save another run with that ship scoring 42
    Then the stored score is unchanged

  Scenario: One best per ship
    Given I hold a saved score with one ship
    When I save a run with another ship
    Then I hold a saved score for each ship

  Scenario Outline: Rules reject an invalid write
    Given an anonymous player session
    When the player writes a score that is <invalid>
    Then Firestore rejects the write

    Examples:
      | invalid                               |
      | sent without authentication           |
      | owned by another player               |
      | missing a field or of the wrong type  |
      | stored under a mismatched document id |
      | for a ruleset the rules do not name   |
      | lower than the stored score           |
      | carrying an extra field               |
      | a deletion                            |

  Scenario: Players share one board
    Given valid Firebase configuration
    When two anonymous players each save a ranked run
    Then Top Scores shows both scores and times
    And shows neither fitting

  Scenario: The weapon reserve correction keeps the existing board
    Given the 0.7.4 fires-in-the-sky board already has saved scores
    When the 0.7.5 weapon reserve correction is released
    Then 0.7.5 ranked Survival still reads and submits scores on fires-in-the-sky
    And the release neither resets nor migrates existing scores
    And the Firestore rules are unchanged

  Scenario: Re-sort the loaded board without changing its membership
    Given Top Scores has loaded its top 30 rows in score order
    When I select By time in the Score order segmented control
    Then those same rows are shown in descending survival time with score as tie breaker
    And By time is the selected radio value
    When I select By score
    Then the original score order returns

  Scenario: Top Scores cannot load
    Given shared scores are unavailable
    When I open Top Scores
    Then it says "Couldn’t load Top Scores." and offers Retry
```
