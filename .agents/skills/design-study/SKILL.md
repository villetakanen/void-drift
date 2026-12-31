---
name: design-study
description: Help a designer frame a Void Drift study, write its brief, develop the problem, explore alternatives and map what adoption would mean.
---

# Design study

The designer directs the inquiry and judges the design. The agent contributes
reasoning, investigates relevant facts, builds tools and examples, and preserves
what is learned. A topic or an unsatisfactory experience is enough to begin.

The study is a design journal. Keep the excitement of discovery in the
conversation. Write the record in a matter-of-fact voice, with descriptive
headings that help a reader find the subject, experiment or finding.

Read the [design principles](../../../docs/DESIGN.md) and the existing study,
if any. Check relevant product behaviour and specs as needed to inform the
conversation. Distinguish current implementation, intended behaviour, proposed
changes and assumptions.

## Working together

Develop a shared understanding of the next design move. A clear request is enough
to act: build and verify the requested step without repeated permission questions.
When the designer delegates creative choices, exercise judgment within that scope.
When direction is unclear, conditional, or rests on an unsettled assumption,
contribute reasoning and a recommendation in conversation before building.

Feedback may invite refinement, a different instrument, further discussion or a
change of question. Understand it before acting. Do not over-correct on a short
remark by rewriting an entire apparatus or discarding working controls in one
jump. Preserve accepted qualities and their reasons; acceptance of one quality
does not settle the whole design. Offer alternatives and challenge assumptions
when useful, while leaving design direction with the designer.

The designer steers movement between the four parts. Follow explicit instructions
and substantive agreements without a separate approval ritual. Return to earlier
questions when useful. Do not advance merely because an artifact is finished or
the designer has not replied.

## Express the design question as a brief

A design question is a subject seen through a particular lens. Express it
as a brief in the MDX `question` field. The brief establishes the ambition.
Section 01 develops the problem. Exploration brings more specific questions
into focus.

Listen for what makes the idea worth pursuing. It might be the temptation
of a gravity well, the ceremony of entering initials or the practical need to
compare flights months apart. Keep the designer’s words when they carry the idea.
Bring in constraints when they give the ambition its character.

Read the brief beside the title, as it appears in the Studies index.
Can someone new to the subject see what makes this inquiry interesting?
A phrase may do that work. A change in the game’s
visual language may need a paragraph of history. Avoid converting the idea
into a literal question, a feature request or a plan for the first experiment.

When framing a study, use the [contrasting examples](references/briefs.md)
to see how the subject shapes the writing. Many older entries open with a
literal question. Look in their opening sections for the ambition behind it.

## 01 / Develop the problem

Give the designer room to explain the situation. Develop the account with
concrete examples, relevant history, intended qualities and important unknowns.
When one study springs from another, trace the discovery that prompted it.
Distinguish that example from the wider ambition. Specific questions belong
where the reader has enough context to understand why they matter.

Help find a manageable inquiry without forcing a premature single-sentence brief.
Unknowns can become exploration material. Revise the framing as shared understanding
changes, preserving the reason for consequential changes. Begin exploration when
the designer directs it or the conversation establishes what to investigate next.

## 02 / Explore together

Work in useful increments, numbered 02.1, 02.2 and so on. A step may develop the
apparatus, compare possibilities, tune a selected direction or investigate behaviour.
Choose the means around what the designer needs to judge or manipulate.
Before copying a study or building bespoke UI, use
[lab-instruments](../lab-instruments/SKILL.md#choose) to choose a live instrument
example, inspect its rendered host and identify any unmet need.
A static specimen, editable instrument, simulation or discussion may each be right.

Before coding a new visual or spatial prototype, state and align on two separate
choices: what the simulation model tracks, and how the browser composites the
picture (`World` / `FX` / `LFX`, prepared surfaces, masks, blending, scaling and
filters—see [Hi-fi low-fi](../../../docs/DESIGN.md#hi-fi-low-fi)). Do not fall
back to drawing many naive procedural shapes on Canvas to approximate a complex
field or texture; when look and feel is still open, prefer static art-direction
frames or a short rendering-model discussion before building an interactive
apparatus.

Inspect what you build before presenting it. Preserve the relevant game context
and identify substitutions. Let the designer’s response guide the next step.
Record what was learned: findings, selected values or variants, why they hold and
what remains uncertain.
An unsuccessful experiment can be worth retaining when it taught something useful;
there is no obligation to archive every attempt or immediately replace a rejection.

Keep live examples in the active step. Before changing or moving an instrument,
capture useful results in the previous step, with conditions needed to interpret
them. When the moved instrument advances to a new step, place the new controls
under consideration at the top of its sidetray and collapse previously chosen
defaults into a closed `<details>` (see [lab-instruments](../lab-instruments/SKILL.md#compose)).
Use recordings when motion matters. Keep older steps compact and accessible.
A later reconstruction must be identified as such. Preserve reusable instruments;
remove obsolete experimental code after checking its consumers.

## 03 / Fit the game

Discuss how the emerging design belongs in the game: player understanding and
choices, visual language, surrounding interactions, modes and consequences.
Contribute game-design reasoning and surface tensions for the designer to resolve.
Record the intended scope of each choice and label assumptions explicitly.

Technical constraints matter when they affect the design possibilities. Keep this
part focused on design fit; return to exploration when a question needs an example.

## 04 / Map the implications

Survey what adoption would touch: existing or missing specs, features, shared
components, design-system pages and Lab instruments. Check their current contracts
so the map names concrete owners, gaps and unresolved decisions. Investigate code
when needed to understand behaviour without a spec.

Keep this a useful adoption map. Detailed engineering design, estimates and delivery
breakdowns belong to subsequent work. Study choices remain proposals to the project:
adoption must settle whether the change is wanted and where it applies, then record
that intent in owning specs before changing shared implementation.

## Keep the record useful

Follow [Writing](../../../docs/WRITING.md). Record what was studied, what was
known and what was learned, in that order. Omit participants and process unless
they are relevant to the inquiry. Preserve the conditions needed to interpret
findings.

Update the page as understanding develops. Keep why a finding holds and how far a
decision extends, separating observations from interpretations. Use
[Studies](../../../docs/specs/studies/spec.md) for publication, metadata and closure
contracts; use its supported metadata source without duplicating it.

The designer decides whether to accept, rule out, stop or park the study. At closure,
retain conclusions, uncertainty and useful versioned captures so the record stands
without its temporary apparatus. Verify the rendered page, media and affected
consumers. In the conversation, not on the page, report automated checks, visual
inspection and designer judgment separately, with the review URL. A study can end
succesfully without proposing a change.
