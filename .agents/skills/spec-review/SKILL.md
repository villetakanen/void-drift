---
name: spec-review
description: Review a living spec or draft for decisions outside its scope, unagreed requirements and claims that can drift as other features change.
---

# Review a living spec

Read the brief, the spec and the relevant neighbouring specs. Check consequential claims wherever they appear, including scenarios and tables.

1. **Which feature decides this?** Trace the decision to the governing rule or configuration. Preserve interface guarantees and examples that illustrate this feature’s behaviour.
2. **Has this decision been made?** Look for explicit agreement or an existing rule that requires it. Current implementation alone cannot establish intent.
3. **Could this statement become false without this feature changing?** Try a concrete change elsewhere. Look for duplicated rules, release settings and temporary migration details.

For example, flag “The Fighter is flyable in Mode A” in a chassis spec even if it is true today. Mode A can remove the Fighter from its roster without changing the chassis. A scenario that assumes a fitted Fighter to illustrate how its mounts work can stay.

Return **problems** and **open questions** in the conversation. Quote and locate each claim, cite the evidence and explain the consequence. Suggest the smallest correction for a demonstrated problem. If the evidence is inconclusive, ask what remains undecided. If nothing needs attention, say so.

Keep the review read-only. Leave product decisions to the designer.
