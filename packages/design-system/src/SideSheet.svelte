<script lang="ts">
import { type Snippet, tick } from "svelte";
import SideSheetPanel from "./SideSheetPanel.svelte";
import SideSheetRestore from "./SideSheetRestore.svelte";

let {
  title,
  label,
  side = "right",
  placement = "docked",
  open = $bindable(placement === "docked"),
  onToggle,
  children,
}: {
  title: string;
  label: string;
  side?: "left" | "right";
  placement?: "docked" | "overlay";
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: Snippet;
} = $props();
const id = $props.id();
let sheet: HTMLElement;
let restoreButton: HTMLButtonElement | undefined = $state();
let collapseButton: HTMLButtonElement | undefined = $state();
let previousOpen = open;
$effect.pre(() => {
  const next = open;
  if (previousOpen && !next && sheet?.contains(document.activeElement)) {
    tick().then(() => {
      if (!open) restoreButton?.focus();
    });
  }
  previousOpen = next;
});
function keydown(event: KeyboardEvent) {
  if (
    placement === "overlay" &&
    event.key === "Escape" &&
    open &&
    sheet?.contains(document.activeElement)
  ) {
    event.stopPropagation();
    setOpen(false);
  }
}
function setOpen(next: boolean) {
  open = next;
  onToggle?.(next);
  tick().then(() => {
    if (open === next) (next ? collapseButton : restoreButton)?.focus();
  });
}
</script>
{#if placement === "overlay"}
  <button
    bind:this={restoreButton}
    type="button"
    class="corner menu"
    class:left={side === "left"}
    aria-label={`Open ${title.toLowerCase()}`}
    aria-expanded={open}
    aria-controls={id}
    onclick={() => setOpen(true)}
  >
    ☰
  </button>
  <div class="scrim" hidden={!open}></div>
  <aside
    bind:this={sheet}
    {id}
    class="overlay"
    class:left={side === "left"}
    hidden={!open}
    aria-label={label}
    onkeydown={keydown}
  >
    <div class="head" class:left={side === "left"}>
      <h3>{title}</h3>
      <button
        bind:this={collapseButton}
        type="button"
        class="corner"
        aria-label={`Close ${title.toLowerCase()}`}
        onclick={() => setOpen(false)}
      >
        ×
      </button>
    </div>
    {@render children()}
  </aside>
{:else}
  <aside
    bind:this={sheet}
    aria-label={label}
    class="sheet"
    class:collapsed={!open}
    class:left={side === "left"}
    data-side-sheet={side}
    data-collapsed={!open}
  >
    {#if !open}
      <SideSheetRestore
        {id}
        {title}
        {side}
        onRestore={() => setOpen(true)}
        bind:button={restoreButton}
      />
    {/if}
    <SideSheetPanel
      {id}
      {title}
      {label}
      standalone={true}
      {side}
      {open}
      onCollapse={() => setOpen(false)}
      bind:button={collapseButton}
      >{@render children()}</SideSheetPanel
    >
  </aside>
{/if}
<style>
.corner {
  width: 48px;
  min-height: var(--control-min-height);
  padding: 0;
  background: transparent;
  color: var(--color-action);
  border: 1px solid var(--color-action);
  font: 20px var(--font-family-ui);
  cursor: pointer;
}
.corner:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}
.menu {
  position: absolute;
  top: var(--spacing-sm);
  right: var(--spacing-sm);
}
.menu.left {
  right: auto;
  left: var(--spacing-sm);
}
.scrim {
  position: absolute;
  inset: 0;
  background: var(--color-backdrop);
}
.overlay {
  position: absolute;
  inset-block: 0;
  right: 0;
  z-index: var(--layer-raised);
  width: 38.196601125%;
  box-sizing: border-box;
  overflow: auto;
  padding: 0 var(--spacing-md) var(--spacing-md);
  background: var(--color-elev-3);
  color: var(--color-text);
  font: 15px var(--font-family-ui);
}
.overlay.left {
  right: auto;
  left: 0;
}
.scrim[hidden],
.overlay[hidden] {
  display: none;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-right: calc(var(--spacing-sm) - var(--spacing-md));
  padding-top: var(--spacing-sm);
}
.head.left {
  flex-direction: row-reverse;
  margin-right: 0;
  margin-left: calc(var(--spacing-sm) - var(--spacing-md));
}
h3 {
  margin: 0;
  font-size: 19px;
  font-weight: normal;
}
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
</style>
