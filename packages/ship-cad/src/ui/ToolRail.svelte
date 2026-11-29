<script lang="ts" generics="T extends string">
import { type Snippet, tick } from "svelte";
import {
  isEditableShortcutTarget,
  resolveToolRailTabStop,
  stepToolRailValue,
  type ToolRailItem,
} from "./tool-rail";

let {
  items,
  value = $bindable(),
  label = "Selection mode",
  icon,
}: {
  items: readonly ToolRailItem<T>[];
  value: T;
  label?: string;
  icon: Snippet<[ToolRailItem<T>]>;
} = $props();
let hoveredId = $state<T | null>(null);
let focusedId = $state<T | null>(null);
let dismissed = $state(false);
let rail: HTMLDivElement;
const tabStopId = $derived(resolveToolRailTabStop(items, value));
export function containsFocus() {
  return rail?.contains(document.activeElement) ?? false;
}
export function focusSelected() {
  rail
    ?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')
    ?.focus();
}
function dismissTooltip(event: KeyboardEvent) {
  if (
    event.key === "Escape" &&
    (hoveredId !== null || focusedId !== null) &&
    !dismissed
  ) {
    dismissed = true;
    if (!isEditableShortcutTarget(event.target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
}
async function keydown(event: KeyboardEvent, id: T) {
  const next = stepToolRailValue(items, id, event.key);
  if (next === null) return;
  event.preventDefault();
  value = next;
  await tick();
  rail
    .querySelector<HTMLButtonElement>(
      `[data-tool-index="${items.findIndex((item) => item.id === next)}"]`,
    )
    ?.focus();
}
</script>
<svelte:window onkeydowncapture={dismissTooltip} />
<div
  class="rail"
  role="radiogroup"
  aria-orientation="vertical"
  aria-label={label}
  bind:this={rail}
>
  {#each items as item, i (item.id)}
    <!-- svelte-ignore a11y_no_static_element_interactions: hover controls the supplementary tooltip -->
    <div
      class="item"
      onpointerenter={() => {
        hoveredId = item.id;
        dismissed = false;
      }}
      onpointerleave={() => {
        hoveredId = null;
      }}
    >
      <!-- biome-ignore lint/a11y/useSemanticElements: roving radio buttons support the icon rail interaction. -->
      <button
        type="button"
        class="tool"
        role="radio"
        aria-checked={item.id === value}
        aria-label={item.label}
        aria-keyshortcuts={item.shortcut}
        disabled={item.disabled}
        tabindex={item.id === tabStopId ? 0 : -1}
        data-tool-index={i}
        onclick={() => {
          value = item.id;
        }}
        onfocus={() => {
          focusedId = item.id;
          dismissed = false;
        }}
        onblur={() => {
          focusedId = null;
        }}
        onkeydown={(event) => keydown(event, item.id)}
      >
        {@render icon(item)}
      </button>
      <span
        class="tooltip"
        class:visible={!dismissed &&
          (hoveredId === item.id || focusedId === item.id)}
        aria-hidden="true"
        >{item.label}
        {#if item.shortcut}
          <kbd>{item.shortcut}</kbd>
        {/if}</span
      >
    </div>
  {/each}
</div>
<style>
.rail {
  width: 36px;
  padding: var(--spacing-xs);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-xs);
  background: var(--color-elev-1);
  border-right: 1px solid var(--color-border-subtle);
  position: relative;
  z-index: var(--layer-hud);
  flex-shrink: 0;
  box-sizing: border-box;
}
.item {
  position: relative;
}
.tool {
  width: var(--control-dense-height, 28px);
  height: var(--control-dense-height, 28px);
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
  z-index: -1;
  clip-path: polygon(
    var(--cut-size-sm) 0,
    100% 0,
    100% calc(100% - var(--cut-size-sm)),
    calc(100% - var(--cut-size-sm)) 100%,
    0 100%,
    0 var(--cut-size-sm)
  );
}
.tool:hover:enabled:not([aria-checked="true"]) {
  color: var(--color-text);
}
.tool:hover:enabled:not([aria-checked="true"])::before {
  background: var(--color-surface-hover);
}
.tool[aria-checked="true"] {
  color: var(--color-on-brand);
}
.tool[aria-checked="true"]::before {
  background: var(--color-selected);
}
.tool:disabled {
  opacity: var(--state-disabled-opacity);
}
.tool:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: 1px;
}
.tooltip {
  display: none;
  position: absolute;
  left: calc(100% + var(--spacing-sm));
  top: 0;
  padding: var(--spacing-xs) var(--spacing-sm);
  white-space: nowrap;
  background: var(--color-elev-3);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  font: var(--font-size-caption) var(--font-family-ui);
}
.tooltip::before {
  content: "";
  position: absolute;
  left: calc(-1 * var(--spacing-sm));
  width: var(--spacing-sm);
  top: 0;
  bottom: 0;
}
.tooltip.visible {
  display: flex;
  gap: var(--spacing-sm);
}
kbd {
  font: inherit;
  color: var(--color-text-muted);
}
@media (forced-colors: active) {
  .tool[aria-checked="true"] {
    forced-color-adjust: none;
    color: HighlightText;
    border-color: HighlightText;
  }
  .tool[aria-checked="true"]::before {
    forced-color-adjust: none;
    background: Highlight;
  }
  .tool:focus-visible {
    outline: var(--focus-ring-width) solid CanvasText;
    outline-offset: 1px;
  }
  .tooltip {
    background: Canvas;
    color: CanvasText;
    border-color: CanvasText;
  }
}
</style>
