<script lang="ts">
import type { Snippet } from "svelte";

let {
  label,
  pressed,
  disabled = false,
  onToggle,
  children,
}: {
  label: string;
  pressed: boolean;
  disabled?: boolean;
  onToggle: (pressed: boolean) => void;
  /** Optional button content; the accessible name still comes from label. */
  children?: Snippet;
} = $props();
</script>

<button
  class="tool-toggle"
  type="button"
  aria-label={label}
  aria-pressed={pressed}
  {disabled}
  onclick={() => {
    if (!disabled) onToggle(!pressed);
  }}
>
  {#if children}
    {@render children()}
  {:else}
    {label}
  {/if}
</button>

<style>
.tool-toggle {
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
.tool-toggle:hover:enabled {
  background: var(--color-surface-hover);
}
.tool-toggle[aria-pressed="true"] {
  color: var(--color-selected);
  border-color: var(--color-selected);
}
.tool-toggle:disabled {
  opacity: var(--state-disabled-opacity);
  cursor: default;
}
.tool-toggle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -4px;
}
</style>
