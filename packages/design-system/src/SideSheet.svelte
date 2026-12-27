<script lang="ts">
import { type Snippet, tick } from "svelte";
import SideSheetPanel from "./SideSheetPanel.svelte";
import SideSheetRestore from "./SideSheetRestore.svelte";

let {
  title,
  label,
  side = "right",
  placement = "docked",
  open = $bindable(true),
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
function setOpen(next: boolean) {
  open = next;
  onToggle?.(next);
  tick().then(() => {
    if (open === next) (next ? collapseButton : restoreButton)?.focus();
  });
}
</script>
<aside
  bind:this={sheet}
  aria-label={label}
  class="sheet"
  class:overlay={placement === "overlay"}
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
<style>
.sheet.overlay {
  position: absolute;
  inset-block: 0;
  right: 0;
  z-index: var(--layer-raised);
}
.sheet.overlay.left {
  right: auto;
  left: 0;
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
