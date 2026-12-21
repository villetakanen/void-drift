---
name: interface-design
description: Design or build a screen, panel, menu, dialog or control flow from design-system components. Use when choosing, composing or placing shared controls, navigation, surfaces and typography. Not for ship art, effects or Lab instruments.
---

# Interface design

Design by choosing and composing design-system components. Each component has
three artefacts, and each one guides a different decision.

| Artefact | Holds | Lives in |
| --- | --- | --- |
| Spec | Intent: why the component exists and what it must do | `docs/specs/design-system/<name>/spec.md` |
| Contract | What a consumer may rely on: props, variants, classes and tokens | `packages/design-system/src/`, in Svelte, Astro and CSS |
| Usage | How to use it, shown running | An MDX page in `packages/design-system-docs/src/content/`, at `/lab/ds/<page>`, linked from the spec |

One usage page may cover several components.

## Start from the need

- State what the player or user needs to see, decide or do on this screen.
- Read the governing feature spec and [docs/DESIGN.md](../../../docs/DESIGN.md).
- From the checkout root, run `node scripts/ds-lookup.mjs "choose one zoom level" --consumer game`
  with your own task and audience (`game`, `sites` or `docs`). The command reads
  the validated MDX catalogue locally and prints JSON without an Astro server.
- Follow the match's `href` to try the example. Check `spec` for intent and
  `defines` for the public contract. Read `mdx` for usage. A gap lists related
  options to investigate. Browse `/lab/ds` to compare them.

For example, reuse SegmentedControl to choose one zoom level. If every zoom
selector needs a new shared interaction, propose an extension in its spec.
If the task becomes continuous two-finger camera control, check existing
gesture support before proposing a new definition with its own spec, contract
and example.

## Choose by intent

- Read the spec of each candidate. Choose the component whose intent matches
  the need, not the one that looks closest.
- When two components could serve, the specs and usage pages say which applies;
  follow them over preference.
- When no component's intent fits, that is a design finding. Report the need
  and the nearest components; do not build a local variant.

## Design within the contract

- Design only with what the contract offers: its props, variants, states and
  tokens.
- Express an intentional difference through a supported variant.
- Do not reach into a component's internals or restyle it from the screen.
- The screen owns arrangement, data, state and routing; the component owns its
  appearance and behaviour.
- A need the contract cannot express is also a finding. Changing a component is
  a separate decision, made in its spec first.

## Compose as the usage page shows

- Follow the usage page for when to use the component, when not to, and how it
  combines with others.
- Keep the component's keyboard, pointer and touch behaviour intact in the
  composition.
- Before replacing an existing part, list its information, states and
  interactions, and keep them.

## Verify

- Inspect the rendered screen, in the states its components define.
- Operate it with the inputs its surface supports.
- Report behavioural checks, visual inspection and the designer's acceptance
  separately. Passing tests do not establish visual fidelity.
