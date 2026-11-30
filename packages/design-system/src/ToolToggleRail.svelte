<script lang="ts" generics="T extends string">
import { getContext, onMount, type Snippet } from "svelte";

import { stepToolRailValue, type ToolRailItem } from "./tool-rail";

const grouped = getContext<boolean>("design-system-toolbar") ?? false;

let {
  items,
  pressed,
  label,
  icon,
  onToggle,
}: {
  items: readonly ToolRailItem<T>[];
  /** Host-owned ids that are on; any combination may be on at once. */
  pressed: readonly T[];
  label: string;
  icon: Snippet<[ToolRailItem<T>]>;
  /** A deliberate request to switch one item; the host owns the state. */
  onToggle: (id: T, nextPressed: boolean) => void;
} = $props();

let rail = $state<HTMLDivElement>();
let hoveredId = $state<T | null>(null);
let focusedId = $state<T | null>(null);
let dismissed = $state(false);
const hintId = $derived(dismissed ? null : (focusedId ?? hoveredId));

$effect(() => {
  if (
    focusedId !== null &&
    !items.some((item) => item.id === focusedId && !item.disabled)
  )
    focusedId = null;
  if (hoveredId !== null && !items.some((item) => item.id === hoveredId))
    hoveredId = null;
});

export function containsFocus(): boolean {
  return rail?.contains(rail.ownerDocument.activeElement) ?? false;
}

onMount(() => {
  function dismissHoveredHint(event: KeyboardEvent) {
    if (event.key === "Escape" && hintId !== null && focusedId === null)
      dismissed = true;
  }
  const options = { capture: true, passive: true };
  window.addEventListener("keydown", dismissHoveredHint, options);
  return () =>
    window.removeEventListener("keydown", dismissHoveredHint, options);
});

function keydown(
  event: KeyboardEvent & { currentTarget: HTMLButtonElement },
  id: T,
) {
  if (!event.currentTarget.matches(":focus:enabled")) return;
  if (event.key === "Escape" && hintId === id && focusedId === id) {
    dismissed = true;
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.isComposing
  )
    return;

  // Arrows, Home and End move focus only; Space and Enter toggle natively.
  const next = stepToolRailValue(items, id, event.key);
  if (next === null) return;
  const index = items.findIndex((item) => item.id === next);
  const button = rail?.querySelector<HTMLButtonElement>(
    `[data-tool-index="${index}"]`,
  );
  if (!button) return;
  event.preventDefault();
  button.focus();
}
</script>

{#if items.length > 0}
  <!-- biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics and default styling to a toolbar rail. -->
  <div
    class="rail"
    class:grouped
    role="group"
    aria-label={label}
    bind:this={rail}
  >
    {#each items as item, i (item.id)}
      {@const on = pressed.includes(item.id)}
      <!-- svelte-ignore a11y_no_static_element_interactions: hover controls the supplementary hint -->
      <div
        class="item"
        onpointerenter={(event) => {
          if (event.pointerType === "touch") return;
          hoveredId = item.id;
          dismissed = false;
        }}
        onpointerleave={(event) => {
          if (event.pointerType !== "touch" && hoveredId === item.id)
            hoveredId = null;
        }}
      >
        <button
          type="button"
          class="tool"
          aria-pressed={on}
          aria-label={item.label}
          aria-keyshortcuts={item.shortcut}
          disabled={item.disabled}
          data-tool-index={i}
          onclick={() => {
            if (!item.disabled) onToggle(item.id, !on);
          }}
          onfocus={() => {
            focusedId = item.id;
            dismissed = false;
          }}
          onblur={() => {
            if (focusedId === item.id) focusedId = null;
          }}
          onkeydowncapture={(event) => keydown(event, item.id)}
        >
          {@render icon(item)}
        </button>
        <span
          class="hint"
          class:visible={hintId === item.id}
          aria-hidden="true"
        >
          {item.label}
          {#if item.shortcut}
            <kbd>{item.shortcut}</kbd>
          {/if}
        </span>
      </div>
    {/each}
  </div>
{/if}

<style>
.rail {
  inline-size: calc(28px + 2 * var(--spacing-xs));
  padding: var(--spacing-xs);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-xs);
  background: var(--color-elev-1);
  border-inline-end: 1px solid var(--color-border-subtle);
  position: relative;
  z-index: var(--layer-hud);
  flex-shrink: 0;
  box-sizing: border-box;
}
.rail.grouped {
  background: transparent;
  border-inline-end: 0;
}
.item {
  position: relative;
}
.tool {
  box-sizing: border-box;
  inline-size: 28px;
  block-size: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  position: relative;
  isolation: isolate;
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}
.tool::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: var(--layer-under);
  clip-path: polygon(
    var(--cut-size-sm) 0,
    100% 0,
    100% calc(100% - var(--cut-size-sm)),
    calc(100% - var(--cut-size-sm)) 100%,
    0 100%,
    0 var(--cut-size-sm)
  );
}
.tool:hover:enabled:not([aria-pressed="true"]) {
  color: var(--color-text);
}
.tool:hover:enabled:not([aria-pressed="true"])::before {
  background: var(--color-surface-hover);
}
/* On is a UI-hue plate, never brand lime: lime marks the one selection. */
.tool[aria-pressed="true"] {
  color: var(--color-text);
}
.tool[aria-pressed="true"]::before {
  background: var(--color-elev-3);
}
.tool[aria-pressed="true"]:hover:enabled::before {
  background:
    linear-gradient(var(--color-surface-hover), var(--color-surface-hover)),
    var(--color-elev-3);
}
/* A second cue besides the plate: bracket marks on the two square corners. */
.tool[aria-pressed="true"]::after {
  --mark: var(--color-text-muted);
  content: "";
  position: absolute;
  inset: 0;
  z-index: var(--layer-under);
  pointer-events: none;
  background:
    linear-gradient(var(--mark), var(--mark)) top right / var(--cut-size-sm)
    var(--bracket-width),
    linear-gradient(var(--mark), var(--mark)) top right / var(--bracket-width)
    var(--cut-size-sm),
    linear-gradient(var(--mark), var(--mark)) bottom left / var(--cut-size-sm)
    var(--bracket-width),
    linear-gradient(var(--mark), var(--mark)) bottom left / var(--bracket-width)
    var(--cut-size-sm);
  background-repeat: no-repeat;
}
.tool:disabled {
  opacity: var(--state-disabled-opacity);
  cursor: default;
}
.tool:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: 1px;
}
.hint {
  display: none;
  position: absolute;
  inset-inline-start: calc(100% + var(--spacing-sm));
  inset-block-start: 0;
  padding: var(--spacing-xs) var(--spacing-sm);
  white-space: nowrap;
  background: var(--color-elev-3);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  font: var(--font-size-caption) var(--font-family-ui);
}
.hint::before {
  content: "";
  position: absolute;
  inset-inline-end: 100%;
  inline-size: calc(var(--spacing-sm) + 1px);
  inset-block-start: 0;
  block-size: max(100%, 28px);
}
.hint.visible {
  display: flex;
  gap: var(--spacing-sm);
}
kbd {
  font: inherit;
  color: var(--color-text-muted);
}
</style>
