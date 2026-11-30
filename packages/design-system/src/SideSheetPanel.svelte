<script lang="ts">
import type { Snippet } from "svelte";

let {
  id,
  title,
  label,
  standalone = false,
  side = "right",
  open,
  onCollapse,
  button = $bindable(),
  children,
}: {
  id: string;
  title: string;
  label: string;
  standalone?: boolean;
  side?: "left" | "right";
  open: boolean;
  onCollapse: () => void;
  button?: HTMLButtonElement;
  children: Snippet;
} = $props();
</script>
<svelte:element
  this={standalone ? "div" : "aside"}
  {id}
  aria-label={standalone ? undefined : label}
  class="content"
  hidden={!open}
>
  <header>
    <h2>{title}</h2>
    <button
      bind:this={button}
      class="toggle"
      type="button"
      aria-label={`Collapse ${title}`}
      aria-expanded="true"
      aria-controls={id}
      onclick={onCollapse}
    >
      {side === "left" ? "‹" : "›"}
    </button>
  </header>
  <div class="body">{@render children()}</div>
</svelte:element>
<style>
.content {
  width: var(--side-sheet-width, 296px);
  max-width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  background: var(--color-elev-1);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}
.content[hidden] {
  display: none;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border-subtle);
  padding-inline-start: var(--spacing-md);
}
h2 {
  margin: 0;
  font-size: var(--font-size-label);
  font-weight: var(--font-weight-medium);
}
.body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
.toggle {
  width: 35px;
  height: 36px;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--font-size-heading);
  cursor: pointer;
}
.toggle:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}
.toggle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}
</style>
