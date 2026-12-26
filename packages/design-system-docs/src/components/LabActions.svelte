<script lang="ts">
import "./catalog.css";
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";

let { label = "Actions design system" }: { label?: string } = $props();

// The actions reference: the normal button, the call to action and the link
// from the shared button styles, every state on the void and on a panel.
// Pointer, held and focus are forced with `data-lab-state`, which the shared
// rules read; unavailable is the real attribute. Live examples only update copy.
type State = {
  name: string;
  force?: "pointer" | "held" | "focus";
  unavailable?: boolean;
  blocked?: boolean;
};
const buttonStates: State[] = [
  { name: "rest" },
  { name: "pointer", force: "pointer" },
  { name: "held", force: "held" },
  { name: "focus", force: "focus" },
  { name: "unavailable", unavailable: true },
  { name: "error-blocked", unavailable: true, blocked: true },
];
const linkStates: State[] = [
  { name: "rest" },
  { name: "pointer and focus", force: "pointer" },
  { name: "held", force: "held" },
  { name: "unavailable", unavailable: true },
];
const grounds = [
  { name: "On the void", id: "void", panel: false },
  { name: "On a panel", id: "panel", panel: true },
];

let message = $state("Interactive examples only; nothing is changed.");
let pressed = $state(true);
</script>

<section class="catalog" aria-label={label}>
  <p>
    One lit call among normal buttons, and links for words inside a sentence.
    For compact developer tool modes and pressed tools, see
    <a href="/lab/ds/tools-and-publications/toolbar">Toolbar</a>.
    <a class="text-link" href="/lab/studies/buttons-2026-11-11#whole"
      >Accepted study and its reference sheet</a
    >.
  </p>

  <section>
    <h2>Every state</h2>
    <p>
      A normal button is a pane one step above what it stands on, with a bracket
      around each end. The call to action is the one lime fill. A link is lime
      words on a faint lime line. States are forced so they can be compared; the
      examples below them are live.
    </p>
    {#each grounds as ground}
      <div
        class={ground.panel ? "ground panel" : "ground on-void"}
        data-testid={`actions-${ground.id}`}
        aria-hidden="true"
        inert
      >
        <span class="caption">{ground.name}</span>
        <div class="line">
          <span class="kind">Normal button</span>
          {#each buttonStates as state}
            <div class="state">
              <button
                type="button"
                class="btn specimen"
                class:btn-blocked={state.blocked}
                data-lab-state={state.force}
                disabled={state.unavailable}
              >
                Settings
              </button>
              <span class="caption">{state.name}</span>
            </div>
          {/each}
        </div>
        <div class="line">
          <span class="kind">Call to action</span>
          {#each buttonStates as state}
            <div class="state">
              <span
                class="btn btn-filled specimen"
                class:btn-blocked={state.blocked}
                data-lab-state={state.force}
                aria-disabled={state.unavailable ? "true" : undefined}
                >Survival</span
              >
              <span class="caption">{state.name}</span>
            </div>
          {/each}
        </div>
        <div class="line">
          <span class="kind">Link</span>
          {#each linkStates as state}
            <div class="state">
              <span
                class="text-link"
                data-lab-state={state.force}
                aria-disabled={state.unavailable ? "true" : undefined}
                >How scoring works</span
              >
              <span class="caption">{state.name}</span>
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </section>

  <section>
    <h2>Live</h2>
    <p>
      Point at, press and tab through these. Focus on a normal button looks as a
      pointer does; on the call to action it is dark brackets inside the fill.
      An unavailable button does not answer a pointer. Error-blocked actions add
      a subtle alert ground for a correctable prerequisite, not a destructive
      command. Ordinary unavailable actions stay untinted.
    </p>
    <div class="live">
      <div class="ground on-void" data-testid="actions-live-void">
        <span class="caption">On the void</span>
        <div class="row">
          <button
            type="button"
            class="btn"
            onclick={() => (message = "Practice selected.")}
          >
            Practice
          </button>
          <button type="button" class="btn" disabled>Gauntlet</button>
          <button
            type="button"
            class="btn btn-filled"
            onclick={() => (message = "Survival selected.")}
          >
            Survival
          </button>
          <button type="button" class="btn btn-filled" disabled>Launch</button>
          <button
            type="button"
            class="btn btn-blocked"
            disabled
            aria-describedby="blocked-action-example"
          >
            Blocked practice
          </button>
          <button
            type="button"
            class="btn btn-filled btn-blocked"
            disabled
            aria-describedby="blocked-action-example"
          >
            Blocked launch
          </button>
        </div>
        <p id="blocked-action-example">PLAYGROUND OFF / UNSANCTIONED BUILD</p>
        <p class="sentence">
          Casual, client-reported scores.
          <a class="text-link" href="#scoring">How scoring works</a>.
          Unavailable:
          <span class="text-link" aria-disabled="true">Past seasons</span>.
        </p>
      </div>
      <div class="ground panel" data-testid="actions-live-panel">
        <span class="caption">On a panel</span>
        <ActionGroup navigation="directional" label="Vertical game navigation">
          <button
            type="button"
            class="btn btn-filled"
            onclick={() => (message = "Press start selected.")}
          >
            PRESS START
          </button>
          <button
            type="button"
            class="btn"
            onclick={() => (message = "Hangar selected.")}
          >
            HANGAR
          </button>
          <button
            type="button"
            class="btn"
            onclick={() => (message = "Settings selected.")}
          >
            SETTINGS
          </button>
          <a href="/field-guide/credits" class="text-link action-link"
            >CREDITS</a
          >
        </ActionGroup>
      </div>
    </div>
    <p role="status" id="scoring">{message}</p>
  </section>

  <section>
    <h2>Explicit variants</h2>
    <p>
      Tab to each action and use the pointer to inspect its feedback.
      Unavailable examples use native disabled controls.
    </p>
    <div class="row variants">
      <button
        type="button"
        class="btn btn-ghost"
        onclick={() => (message = "Ghost activated.")}
      >
        Ghost
      </button>
      <button type="button" class="btn btn-ghost" disabled>
        Unavailable ghost
      </button>
      <button
        type="button"
        class="btn btn-danger"
        onclick={() => (message = "Danger activated.")}
      >
        Danger
      </button>
      <button type="button" class="btn btn-danger" disabled>
        Unavailable danger
      </button>
      <button
        type="button"
        class="btn btn-link"
        onclick={() => (message = "Link button activated.")}
      >
        Link button
      </button>
      <button type="button" class="btn btn-link" disabled>
        Unavailable link button
      </button>
      <button
        type="button"
        class="btn text-link"
        onclick={() => (message = "Text link button activated.")}
      >
        Text link button
      </button>
      <button
        type="button"
        class="btn"
        aria-pressed={pressed}
        onclick={() => (pressed = !pressed)}
      >
        Pressed
      </button>
    </div>
  </section>

  <section aria-labelledby="group-navigation">
    <h2 id="group-navigation">Action groups and keyboard navigation</h2>
    <p>
      ActionGroup owns arrangement and optional focus movement, not selection.
      Its children remain native buttons and links. Standalone links use
      <code>.text-link.action-link</code>
      and occupy the same space as buttons. Tab and Shift+Tab always follow DOM
      order and can leave the group. Enter activates a focused button or link;
      Space retains native button behavior. Clicking or touching activates
      directly. There is no separate game cursor and no menu or application ARIA
      role.
    </p>
    <ul>
      <li><code>navigation="native"</code> (default): arrangement only.</li>
      <li>
        <code>navigation="directional"</code>: Up/Down in a vertical group,
        Left/Right in a horizontal group; Home/End focus the first/last action.
        The live vertical example above uses this mode.
      </li>
      <li>
        <code>layout="vertical"</code>
        (default), <code>"horizontal"</code> or
        <code>"strip"</code>. Strips stack below 580px of host width and then
        use Up/Down instead of Left/Right. Horizontal layouts stay in one row.
      </li>
      <li>
        <code>wrap=true</code>
        (default) cycles at the ends;
        <code>wrap=false</code>
        stops there. Arrow movement skips disabled, aria-disabled, hidden and
        inert actions. An aria-disabled action can remain in the native Tab
        order for discovery; its owner suppresses activation.
      </li>
      <li>
        <code>label</code>
        optionally names the group. Screens own initial focus and restoration.
        Nested controls keep their keys; modified keys are untouched. Screen
        readers may use arrows for reading: Tab remains sufficient.
      </li>
    </ul>
    <h3>Native group</h3>
    <ActionGroup layout="horizontal" label="Native navigation">
      <button type="button" class="btn" onclick={() => (message = "Saved.")}>
        Save
      </button>
      <button
        type="button"
        class="btn"
        onclick={() => (message = "Cancelled.")}
      >
        Cancel
      </button>
    </ActionGroup>
    <h3>Horizontal directional group, no wrapping</h3>
    <ActionGroup
      layout="horizontal"
      navigation="directional"
      wrap={false}
      label="Horizontal game navigation"
    >
      <button
        type="button"
        class="btn"
        onclick={() => (message = "Previous activated.")}
      >
        Previous
      </button>
      <button type="button" class="btn" disabled>Unavailable</button>
      <a class="btn" href="#group-navigation">Navigation documentation</a>
      <button
        type="button"
        class="btn"
        onclick={() => (message = "Next activated.")}
      >
        Next
      </button>
    </ActionGroup>
    <h3>Responsive strip</h3>
    <p>
      Resize this host to observe orientation changing without changing DOM
      order.
    </p>
    <div class="resizable-group">
      <ActionGroup
        layout="strip"
        navigation="directional"
        label="Responsive game navigation"
      >
        <button
          type="button"
          class="btn"
          onclick={() => (message = "Back activated.")}
        >
          Back
        </button>
        <button
          type="button"
          class="btn btn-filled"
          onclick={() => (message = "Launch activated.")}
        >
          Launch
        </button>
      </ActionGroup>
    </div>
    <button
      type="button"
      class="btn"
      onclick={() => (message = "Outside the groups.")}
    >
      After the groups
    </button>
  </section>

  <section>
    <h2>Classes and properties</h2>
    <ul>
      <li>
        <code>.btn</code>: the normal action.
        <code>.btn.btn-normal</code>
        remains a compatible alias. Its pane is
        <code>--button-ground</code>, elevation 2 by default and elevation 3
        inside a <code>.panel</code>; its brackets are
        <code>--color-bracket</code>
        at rest and
        <code>--color-action</code>
        under a pointer, held and on focus.
      </li>
      <li>
        <code>.btn.btn-filled</code>: the call to action. Held dims the fill to
        <code>--state-held-brightness</code>; focus draws 2px brackets in
        <code>--color-on-brand</code>, 3px inside the fill. Unavailable, it is
        an empty lime frame: the one place lime marks something that cannot be
        acted on.
      </li>
      <li>
        <code>.btn.btn-ghost</code>, <code>.btn.btn-danger</code> and
        <code>.btn.btn-link</code>
        are independent variants with the shared focus ring and disabled fade.
      </li>
      <li>
        <code>.btn-blocked</code>
        marks an unavailable normal or filled action blocked by a correctable
        prerequisite. Associate a visible explanation with the action.
      </li>
      <li>
        <code>.btn.btn-card</code>
        supplies a transparent part-choice frame;
        <code>.unsanctioned-band</code>
        follows its edge.
      </li>
      <li>
        <code>.text-link</code>, on an anchor or a <code>.btn</code>: lime words
        on a 1px line at 20%, full lime under a pointer and on focus; muted
        words and no line when unavailable.
      </li>
      <li>
        Unavailable is native <code>disabled</code> or
        <code>aria-disabled="true"</code>; a disabled link must also suppress
        its activation. Bracket colour eases over
        <code>--duration-fast</code>; reduced motion removes the easing.
      </li>
    </ul>
  </section>
</section>

<section aria-label="Part card brackets and sanction band">
  <h2>Part card frame</h2>
  <p>
    Cards use the action frame without a raised fill or pressed bar. The band
    follows the edge.
  </p>
  <button type="button" class="btn btn-card" aria-pressed="true">
    Unsanctioned<span class="unsanctioned-band" aria-hidden="true"></span>
  </button>
  <button type="button" class="btn btn-card" data-lab-state="pointer">
    Lit edge<span class="unsanctioned-band" aria-hidden="true"></span>
  </button>
  <button
    type="button"
    class="btn btn-card"
    style="--btn-edge: var(--color-red)"
  >
    Must come off<span class="unsanctioned-band" aria-hidden="true"></span>
  </button>
</section>
<style>
.resizable-group {
  width: 100%;
  max-width: 100%;
  min-width: 240px;
  resize: horizontal;
  overflow: auto;
}
.ground {
  min-width: 0;
  display: grid;
  gap: var(--spacing-md);
  margin-block-end: var(--spacing-lg);
  font-family: var(--font-family-ui);
}
.ground.on-void {
  padding: var(--spacing-md) 0;
  background: var(--color-void);
}
.ground.panel {
  padding: var(--spacing-md);
}
.line {
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  gap: var(--spacing-md);
}
.kind {
  /* Specimens wrap when the available width cannot hold every state. */
  flex: 0 0 6rem;
  align-self: center;
  font: var(--font-weight-bold) var(--font-size-label) var(--font-family-ui);
}
.state {
  display: grid;
  gap: var(--spacing-xs);
  justify-items: start;
}
.specimen {
  min-width: 8.5rem;
  cursor: default;
}
.text-link:not(.action-link) {
  font-size: var(--font-size-label);
  line-height: var(--line-height-ui);
}
.live {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: var(--spacing-lg);
  align-items: start;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}
.sentence {
  margin: 0;
  color: var(--color-text);
  font: var(--font-size-label) / var(--line-height-ui) var(--font-family-ui);
}
</style>
