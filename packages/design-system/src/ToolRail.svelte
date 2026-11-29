<script lang="ts" generics="T extends string">
import { getContext, onMount, type Snippet } from "svelte";

import {
  resolveToolRailTabStop,
  stepToolRailValue,
  type ToolRailItem,
} from "./tool-rail";

const grouped = getContext<boolean>("design-system-toolbar") ?? false;

let {
  items,
  value,
  label,
  icon,
  onActivate,
}: {
  items: readonly ToolRailItem<T>[];
  value: T;
  label: string;
  icon: Snippet<[ToolRailItem<T>]>;
  /** A deliberate request, including reactivation of the checked tool. */
  onActivate: (id: T) => void;
} = $props();

let rail = $state<HTMLDivElement>();
let hoveredId = $state<T | null>(null);
let focusedId = $state<T | null>(null);
let dismissed = $state(false);
// Keep Tab moving out of the rail if the host changes selection under focus.
const tabStopId = $derived(
  items.some((item) => item.id === focusedId && !item.disabled)
    ? focusedId
    : resolveToolRailTabStop(items, value),
);
const hintId = $derived(dismissed ? null : (focusedId ?? hoveredId));

// Removing a tool (or disabling the focused tool) may not dispatch blur/leave.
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

/** Host-requested focus handoff; never changes or requests the mode. */
export function focusSelected(): void {
  rail
    ?.querySelector<HTMLButtonElement>(
      '[role="radio"][aria-checked="true"]:enabled',
    )
    ?.focus();
}

onMount(() => {
  function dismissHoveredHint(event: KeyboardEvent) {
    if (event.key === "Escape" && hintId !== null && focusedId === null)
      dismissed = true;
  }
  // Each rail observes Escape without claiming it. Capture lets a hovered rail
  // close even when another rail or the focused editor consumes the key locally.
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
  // Handle this on the button itself, before bubbling to host listeners.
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

  const next = stepToolRailValue(items, id, event.key);
  if (next === null) return;
  const index = items.findIndex((item) => item.id === next);
  const button = rail?.querySelector<HTMLButtonElement>(
    `[data-tool-index="${index}"]`,
  );
  if (!button) return;
  event.preventDefault();
  button.focus();
  onActivate(next);
}
</script>

{#if items.length > 0}
  <div
    class="rail"
    class:grouped
    role="radiogroup"
    aria-orientation="vertical"
    aria-label={label}
    bind:this={rail}
  >
    {#each items as item, i (item.id)}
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
        <!-- biome-ignore lint/a11y/useSemanticElements: roving radio buttons support repeat activation and icon content. -->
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
            if (!item.disabled) onActivate(item.id);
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
@media (forced-colors: active) {
  .tool {
    border-color: ButtonText;
  }
  .tool[aria-checked="true"] {
    forced-color-adjust: none;
    color: HighlightText;
    border-color: Highlight;
  }
  .tool[aria-checked="true"]::before {
    background: Highlight;
  }
  .tool:disabled {
    opacity: 1;
    border-color: GrayText;
    border-style: dashed;
  }
  .tool:disabled:not([aria-checked="true"]) {
    color: GrayText;
  }
  .tool:focus-visible {
    outline-color: CanvasText;
  }
  .hint {
    background: Canvas;
    color: CanvasText;
    border-color: CanvasText;
  }
}
</style>
