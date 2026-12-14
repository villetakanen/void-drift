# Design study skill review

Working notes from the [LHI Bug study](../../apps/web/src/content/lab/studies/lhi-bug.mdx).
Review these suggestions together when the study ends, before editing the
[design-study skill](../../.agents/skills/design-study/SKILL.md).

## 13 December 2026 · Opening the study

- **Call the first chapter “01 / Starting point”.** Give readers the situation
  that prompted the work, the material in hand, what was already known or
  decided and what the designer wanted to find out. A study can begin with
  an idea or an opportunity as readily as a problem.
- **Keep the design question close to the original intent.** For the Bug,
  the aim was a minimal ship for integration testing that players could also
  fly. Asking what makes a nimble two-slot ship fun shifted the discussion
  towards justifying a particular design.
- **Preserve the chronology.** Record discoveries and decisions where they
  happened. If the question changes, keep a short account of what prompted
  the change so readers can follow the designer’s thinking.

### How to tell the opening story

- **Lead with the motivation.** Explain what someone wants to do and why
  the design would help. Ask why the designer chose a particular reference.
  LHI’s opposed stabilizers let the Bug steer with the test engine idle.
  Emphasising the family’s visual style was a second aim.
- **Show what the designer brought.** Give the original material room and
  caption it with its origin and purpose. Choose evidence to suit the subject.
  A sketch and a same-scale lineup work for a ship, a recording can show an
  interaction, and measurements can establish a balance issue.
- **Explain what each constraint buys.** Separate requirements from the
  first design’s way of meeting them. The Bug needs independent steering.
  Two opposed pairs of stabilizers are the proposed arrangement. A short
  table can pair each requirement with its reason when that helps the reader.
- **Let the opening lead into exploration.** State the important uncertainties
  in a few lines. Introduce detailed questions when they arise. Drop routine
  Lab disclaimers and avoid repeating the main question as a checklist.

For the Bug, the sequence is an introduction, an original drawing, a scale
comparison, a compact table and a short transition. Treat that as one example.
Let each study’s subject determine its headings, illustrations and tools.

## 13 December 2026 · Writing the exploration

- **Call the chapter “02 / Exploration”.** Give each numbered entry a title
  that tells readers what the designer was trying to achieve. “Finding the
  LHI family resemblance” gives the reader a reason to compare the drawings.
- **Follow the designer’s thinking.** Ask what drew their attention, what
  they tried, what they noticed and why they kept or changed something.
  Use these questions to guide the writing. Let the entry take its own shape.
- **Preserve revealing intermediate work.** The Bug’s colour trial makes
  the remaining difference in the cockpit panels easier to see. Put the
  drawings side by side and tell readers where to look. Label any later
  reconstruction so its place in the diary is clear.
- **Give measurements a purpose.** Keep dimensions that explain a judgement
  close to the artwork. Leave coordinate conversions with the implementation.
  Keep instructions for an instrument brief enough that the discovery stays
  in view.
- **Date the judgement in the designer’s voice.** Explain what was kept
  and why, including when the first attempt worked. Keep unresolved causes
  separate from observations. End where the next design question arises.

## 13 December 2026 · In the game

- **Call the chapter “03 / In the game”.** Step back from the design and
  ask what changes for the player when it joins the existing game.
- **Let the consequences set the length.** A replacement ship may change
  how players use their saved fittings or what they can fly. An addition
  may fit the existing conventions in a few sentences. Carry earlier
  decisions forward and raise only the questions that remain.
- **Show the change where players encounter it.** For the Playground-only
  Bug, compare the Hangar ship chooser before and after adding one tab.
  Use the existing component at its normal width so readers can judge
  what happens to the rest of the row. Leave the implementation work for 04.

## 13 December 2026 · Implementation map

- **Give future readers a map of the project as it stood.** Trace the design
  through current specifications and code. Link to evidence for surprising
  assumptions, such as the Hangar counting one engine only for the Wasp.
  Leave architecture, tasks and approval to any subsequent adoption work.
- **Distinguish design references from study shortcuts.** Point to the
  chosen artwork and settings, then explain which behaviours came from a
  borrowed ship, an estimate or a simplified experiment.
- **Keep independent findings visible.** Record what the study revealed,
  where the evidence lives and what remains uncertain. Preserve observations
  even if the design never enters the game.

## 13 December 2026 · Editorial boundary and closure

- **Keep the design process. Leave the conversation in chat.** Keep the
  observation, experiment, surprise, judgement and reason that a reader
  needs to follow the design. Omit prompts, conversational filler, who
  asked for an edit, agent handoffs, tool operation and progress reports.
  A natural “we” can describe the design work without identifying anyone.
- **Decide sentence by sentence.** “We tried the rear outlets at −8.5°
  and both Bugs finished on the centreline” explains a discovery. “We added
  the Wasp figures beside the sliders as requested” reports an edit. The
  useful fact in the latter is which Wasp figures informed the comparison.
- **Keep a light template.** Use the four chapter titles and one example
  exploration heading. Keep author prompts out of the published skeleton.
  The Studies index still describes readiness and delivery slices. Review
  that copy separately from the collection’s existing metadata values.
- **Keep the diary readable after closure.** Replace controls with captioned
  evidence and write down any result previously visible only in a panel.
  Distinguish the comparison settings from the game’s first-load rules.
