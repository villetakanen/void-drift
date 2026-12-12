<script lang="ts">
import { onMount, type Snippet } from "svelte";
import ToolButton from "./ToolButton.svelte";

let {
  label,
  commands,
  icon,
}: {
  label: string;
  commands: readonly {
    id: string;
    label: string;
    available: boolean;
    onActivate: () => void;
  }[];
  icon: Snippet<[string]>;
} = $props();

let focused = $state<string | null>(null);
let hovered = $state<string | null>(null);
let dismissed = $state(false);
const hint = $derived(dismissed ? null : (focused ?? hovered));

$effect(() => {
  if (focused !== null && !commands.some(({ id }) => id === focused))
    focused = null;
  if (hovered !== null && !commands.some(({ id }) => id === hovered))
    hovered = null;
});

onMount(() => {
  // Observe hover-only dismissal before the focused control handles Escape.
  function dismissHoveredHint(event: KeyboardEvent) {
    if (event.key === "Escape" && focused === null && hint !== null)
      dismissed = true;
  }
  const options = { capture: true, passive: true };
  window.addEventListener("keydown", dismissHoveredHint, options);
  return () =>
    window.removeEventListener("keydown", dismissHoveredHint, options);
});
</script>

<!-- biome-ignore lint/a11y/useSemanticElements: this named group contains commands outside a form. -->
<div class="command-bar" role="group" aria-label={label}>
  {#each commands as command (command.id)}
    <!-- svelte-ignore a11y_no_static_element_interactions: the wrapper keeps the button and its hint in one pointer region. -->
    <div
      class="item"
      onpointerenter={(event) => {
        if (event.pointerType === "touch") return;
        hovered = command.id;
        dismissed = false;
      }}
      onpointerleave={(event) => {
        if (event.pointerType !== "touch" && hovered === command.id)
          hovered = null;
      }}
      onfocusin={() => {
        focused = command.id;
        dismissed = false;
      }}
      onfocusout={() => {
        if (focused === command.id) focused = null;
      }}
      onkeydowncapture={(event) => {
        if (
          event.key === "Escape" &&
          focused === command.id &&
          hint === command.id
        ) {
          dismissed = true;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <ToolButton
        label={command.label}
        disabled={!command.available}
        onActivate={command.onActivate}
      >
        <span class="icon" aria-hidden="true">{@render icon(command.id)}</span>
      </ToolButton>
      {#if hint === command.id}
        <span class="hint" aria-hidden="true">{command.label}</span>
      {/if}
    </div>
  {/each}
</div>

<style>
.command-bar {
  display: flex;
  background: var(--color-elev-1);
}
.item {
  position: relative;
  flex: none;
  display: flex;
}
.item > :global(button) {
  inline-size: 24px;
  block-size: 24px;
  border: 0;
  padding: 0;
  background: transparent;
}
.icon,
.icon > :global(*) {
  display: block;
  inline-size: 16px;
  block-size: 16px;
}
.hint {
  position: absolute;
  inset-block-start: 100%;
  inset-inline-start: 0;
  z-index: var(--layer-hud);
  padding: var(--spacing-xs) var(--spacing-sm);
  white-space: nowrap;
  border: 1px solid var(--color-border);
  background: var(--color-elev-3);
  color: var(--color-text);
  font: var(--font-size-caption) var(--font-family-ui);
}
</style>
