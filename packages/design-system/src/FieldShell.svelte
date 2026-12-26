<script lang="ts">
import type { Snippet } from "svelte";

let {
  id,
  label,
  hint,
  unit,
  feedback,
  disabled = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  unit?: string;
  feedback?: string;
  disabled?: boolean;
  children: Snippet;
} = $props();
</script>

<div class="field" class:disabled>
  <label for={id}>{label}</label>
  <div class="control-row">
    {@render children()}
    {#if unit}
      <span class="unit">{unit}</span>
    {/if}
  </div>
  {#if hint}
    <div class="hint" id={`${id}-hint`}>{hint}</div>
  {/if}
  {#if feedback}
    <div class="feedback" id={`${id}-feedback`} role="alert">{feedback}</div>
  {/if}
</div>

<style>
.field {
  display: grid;
  gap: var(--spacing-xs);
  min-width: 0;
  font-family: var(--font-family-ui);
}
label {
  color: var(--color-text);
  font-size: var(--font-size-caption);
}
.control-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  min-width: 0;
}
.unit,
.hint {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.unit {
  flex: none;
}
.feedback {
  color: var(--color-alert);
  font-size: var(--font-size-caption);
}
.disabled {
  opacity: var(--state-disabled-opacity);
}
</style>
