---
generated:
  by: "openai-codex/gpt-6.2-astra"
  at: "2026-12-11T14:52:43Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-09T14:10:56Z"
  - by: "human:ville.takanen"
    at: "2026-12-11T14:54:28Z"
---

# Title-screen hints

## Context

During alpha, the title screen is both a home for the game and a small bulletin
for its evolving world. Its rotating lines lead with what is new, then mix
current news, atmospheric lore teasers and practical guidance. This gives
returning players a reason to notice changes while helping any player find
their bearings and get a sense of the setting.

## Blueprint

Each title-screen visit starts with the current alpha news opener. The cycle
continues through list 1, list 2 and list 3, then repeats from the opener.
At each list slot, draw one line at random from the full list. A line drawn
on a previous cycle remains eligible. The slot order and eligible lines are
independent of player setup, history and actions.

### Architecture

- The [authored hints](../../../../apps/web/src/data/landing-hints.ts) ship
  with the game as static TypeScript data. Each entry has text and an editorial
  kind (`news`, `lore` or `hint`).
- The [title screen](../../../../apps/web/src/components/TitleScreen.svelte)
  presents one line at a time and owns rotation and reduced-motion behavior.
- The [title-screen spec](spec.md) owns placement, including the separate
  status slot for [Playground](../experimental/spec.md). A launch-blocked
  Playground status leaves the hint area and its rotation undisturbed.

### Constraints

- Keep entries concise. News covers current alpha content. Replace the opener
  when a new highlight supersedes it and discard stale news.
- Lore entries tease the setting and may leave mysteries unexplained. Hints
  give accurate guidance on controls, play or where to find a feature.
- Advance approximately every eight seconds with a subtle fade.
- Hint rotation leaves player setup, navigation, launch availability and game
  state unchanged. Hints and orientation status never take focus or block menu
  navigation.

## Scenarios

```gherkin
Feature: Title-screen hints

  Scenario: The news opener recurs during a visit
    Given the title screen opens at 4:3 or wider with normal motion
    When the player stays for nine displays
    Then displays 1, 5 and 9 show the opener
    And displays 2 through 4 and 6 through 8 each show one draw from lists 1, 2 and 3 in order

  Scenario: Reduced motion
    Given the player prefers reduced motion and the viewport is 4:3 or wider
    When the title screen opens
    Then the opener remains visible without rotation or animation

  Scenario: Narrow viewport
    Given the title screen is visible
    When the viewport becomes narrower than 4:3
    Then the orientation status replaces the hint
    When the viewport returns to 4:3 or wider
    Then the status clears and the hint area shows a line again
```
