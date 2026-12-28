<script lang="ts">
import { tick, untrack } from "svelte";
import FieldShell from "./FieldShell.svelte";
import { parseNumberDraft } from "./number-field";

let {
  label,
  value,
  oncommit,
  oninput,
  onempty,
  digits = 2,
  format,
  hint,
  unit,
  disabled = false,
}: {
  label: string;
  value: number;
  /** Return a message to reject a proposal; update value in the host to accept it. */
  oncommit: ((value: number) => string | undefined) | ((value: number) => void);
  /** Called only for complete finite drafts, for hosts applying changes while typing. */
  oninput?: (value: number) => void;
  /** Handles an empty commit, including any host-owned default. */
  onempty?: () => void;
  digits?: number;
  format?: (value: number) => string;
  hint?: string;
  unit?: string;
  disabled?: boolean;
} = $props();
const id = $props.id();
const formatted = $derived(format ? format(value) : value.toFixed(digits));
let draft = $state(untrack(() => formatted));
let baseline = $state(untrack(() => formatted));
let feedback = $state("");
let observedValue = untrack(() => value);
let immediateValue: number | undefined;
let immediateRevision = 0;
let composing = false;
let input: HTMLInputElement;
const dirty = $derived(draft !== baseline || !!feedback);
const describedBy = $derived(
  [hint && `${id}-hint`, feedback && `${id}-feedback`]
    .filter(Boolean)
    .join(" ") || undefined,
);

$effect(() => {
  const next = value;
  const display = formatted;
  if (next !== observedValue) {
    observedValue = next;
    baseline = display;
    if (next === immediateValue) immediateValue = undefined;
    else {
      draft = display;
      feedback = "";
    }
  } else if (!dirty) {
    draft = display;
    baseline = display;
  }
});
function cancel() {
  draft = formatted;
  baseline = formatted;
  feedback = "";
  immediateValue = undefined;
}
function commit() {
  if (!dirty || feedback || composing) return;
  if (!draft.trim() && onempty) {
    onempty();
    feedback = "";
    draft = formatted;
    baseline = formatted;
    return;
  }
  const proposed = parseNumberDraft(draft);
  if (proposed === undefined) {
    feedback = "Enter a complete number.";
    return;
  }
  const rejection = oncommit(proposed);
  if (rejection) {
    feedback = rejection;
    return;
  }
  feedback = "";
  draft = formatted;
  baseline = formatted;
}
async function edit(event: Event) {
  draft = (event.currentTarget as HTMLInputElement).value;
  feedback = "";
  if (composing || (event instanceof InputEvent && event.isComposing)) return;
  const proposed = parseNumberDraft(draft);
  if (proposed !== undefined && oninput) {
    const revision = ++immediateRevision;
    immediateValue = proposed;
    oninput(proposed);
    await tick();
    if (revision === immediateRevision) immediateValue = undefined;
  }
}
</script>

<FieldShell {id} {label} {hint} {unit} {feedback} {disabled}>
  <input
    {id}
    bind:this={input}
    type="text"
    inputmode="decimal"
    value={draft}
    {disabled}
    aria-describedby={describedBy}
    aria-invalid={feedback ? "true" : undefined}
    oninput={edit}
    oncompositionstart={() => {
      composing = true;
    }}
    oncompositionend={(event) => {
      composing = false;
      void edit(event);
    }}
    onblur={commit}
    onkeydown={(event) => {
      if (event.isComposing || composing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Escape" && dirty) {
        event.preventDefault();
        event.stopPropagation();
        cancel();
      }
    }}
  >
  {#if dirty && !disabled}
    <button
      type="button"
      aria-label={`Cancel ${label} edit`}
      onpointerdown={(event) => event.preventDefault()}
      onclick={() => {
        cancel();
        input.focus();
      }}
    >
      Cancel
    </button>
  {/if}
</FieldShell>

<style>
input {
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  min-height: var(--control-min-height);
  padding: 0 var(--spacing-sm);
  background: var(--color-elev-2);
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
}
input:focus-visible,
button:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}
input:disabled {
  cursor: not-allowed;
}
button {
  flex: none;
  min-height: var(--control-min-height);
  padding: 0 var(--spacing-xs);
  color: var(--color-action);
  background: var(--color-elev-2);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
  cursor: pointer;
}
</style>
