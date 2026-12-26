<script lang="ts">
import FieldShell from "./FieldShell.svelte";

let {
  label,
  options,
  value = $bindable(),
  hint,
  unit,
  feedback,
  disabled = false,
}: {
  label: string;
  options: { value: string; label: string; disabled?: boolean }[];
  value: string;
  hint?: string;
  unit?: string;
  feedback?: string;
  disabled?: boolean;
} = $props();
const id = $props.id();
const describedBy = $derived(
  [hint && `${id}-hint`, feedback && `${id}-feedback`]
    .filter(Boolean)
    .join(" ") || undefined,
);
</script>

<FieldShell {id} {label} {hint} {unit} {feedback} {disabled}>
  <select
    {id}
    bind:value
    {disabled}
    aria-describedby={describedBy}
    aria-invalid={feedback ? "true" : undefined}
  >
    {#each options as option (option.value)}
      <option value={option.value} disabled={option.disabled}>
        {option.label}
      </option>
    {/each}
  </select>
</FieldShell>

<style>
select {
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  min-height: var(--control-min-height);
  padding: 0 var(--spacing-sm);
  background: var(--color-elev-2);
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
  text-overflow: ellipsis;
}
select:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}
select:disabled {
  cursor: not-allowed;
}
</style>
