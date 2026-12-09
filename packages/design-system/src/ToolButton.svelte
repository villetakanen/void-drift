<script lang="ts">
import type { Snippet } from "svelte";

let {
  label,
  disabled = false,
  onActivate,
  children,
}: {
  label: string;
  disabled?: boolean;
  onActivate: () => void;
  children?: Snippet;
} = $props();
</script>

<button
  class="tool-button"
  type="button"
  aria-label={label}
  aria-disabled={disabled}
  tabindex={disabled ? -1 : undefined}
  onclick={() => {
    if (!disabled) onActivate();
  }}
>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</button>

<style>
.tool-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-inline-size: 24px;
  min-block-size: 24px;
  padding: 0 var(--spacing-sm);
  border: 1px solid var(--color-border-subtle);
  background: var(--color-void);
  color: var(--color-text-muted);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.tool-button:hover:not([aria-disabled="true"]) {
  background: var(--color-surface-hover);
  color: var(--color-text);
}
.tool-button:active:not([aria-disabled="true"]) {
  background: var(--color-elev-3);
  color: var(--color-text);
}
.tool-button[aria-disabled="true"] {
  opacity: var(--state-disabled-opacity);
  cursor: default;
}
.tool-button:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -4px;
}
</style>
