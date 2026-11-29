<script lang="ts">
import { type Snippet, tick } from "svelte";

let {
  title,
  label,
  side = "right",
  open = $bindable(true),
  onToggle,
  children,
}: {
  title: string;
  label: string;
  side?: "left" | "right";
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: Snippet;
} = $props();

const id = $props.id();
let content: HTMLElement;
let restoreButton: HTMLButtonElement;
let collapseButton: HTMLButtonElement;
let previousOpen = open;

// Read focus before hidden is applied, including host-initiated changes.
$effect.pre(() => {
  const next = open;
  if (previousOpen && !next && content?.contains(document.activeElement)) {
    tick().then(() => {
      if (!open) restoreButton?.focus();
    });
  }
  previousOpen = next;
});

function setOpen(next: boolean) {
  open = next;
  onToggle?.(next);
  tick().then(() => {
    if (open === next) (next ? collapseButton : restoreButton)?.focus();
  });
}
</script>

<aside
  class="sheet"
  class:collapsed={!open}
  class:left={side === "left"}
  aria-label={label}
>
  <button
    bind:this={restoreButton}
    class="toggle restore"
    type="button"
    hidden={open}
    aria-label={`Restore ${title}`}
    aria-expanded="false"
    aria-controls={id}
    onclick={() => setOpen(true)}
  >
    {side === "left" ? "›" : "‹"}
  </button>
  <div bind:this={content} class="content" {id} hidden={!open}>
    <header>
      <h2>{title}</h2>
      <button
        bind:this={collapseButton}
        class="toggle"
        type="button"
        aria-label={`Collapse ${title}`}
        aria-expanded="true"
        aria-controls={id}
        onclick={() => setOpen(false)}
      >
        {side === "left" ? "‹" : "›"}
      </button>
    </header>
    <div class="body">{@render children()}</div>
  </div>
</aside>

<style>
.sheet {
  width: var(--side-sheet-width, 296px);
  max-width: 100%;
  flex: 0 0 auto;
  min-height: 0;
  box-sizing: border-box;
  background: var(--color-elev-1);
  color: var(--color-text);
  border-inline-start: 1px solid var(--color-border-subtle);
  font-family: var(--font-family-ui);
}
.sheet.left {
  border-inline-start: 0;
  border-inline-end: 1px solid var(--color-border-subtle);
}
.sheet.collapsed {
  width: 36px;
}
.content {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.content[hidden],
.restore[hidden] {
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
/* The body fills the sheet below its header, so host content can size to it. */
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
