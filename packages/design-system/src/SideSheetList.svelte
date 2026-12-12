<script lang="ts" module>
export type SideSheetListEntry = {
  id: string;
  label: string;
  trailing?: string;
  disabled?: boolean;
};
</script>

<script lang="ts">
import { tick } from "svelte";

let {
  entries,
  selectedIds,
  entryId,
  labelledby,
  onactivate,
}: {
  entries: readonly SideSheetListEntry[];
  selectedIds: readonly string[];
  entryId?: string;
  labelledby: string;
  onactivate: (id: string) => void;
} = $props();

const uid = $props.id();
let list: HTMLDivElement;
let lastFocused = $state<string>();
let inside = $state(false);
const available = $derived(entries.filter((entry) => !entry.disabled));
const fallback = $derived(
  available.find((entry) => selectedIds.includes(entry.id)) ?? available[0],
);
const remembered = $derived(
  available.find((entry) => entry.id === lastFocused),
);
const tabStop = $derived(
  (inside ? remembered : available.find((entry) => entry.id === entryId)) ??
    remembered ??
    fallback,
);

function focusRow(id: string) {
  const index = entries.findIndex((entry) => entry.id === id);
  const row = list.children[index] as HTMLButtonElement | undefined;
  row?.focus();
}

function navigate(event: KeyboardEvent, id: string) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  const index = available.findIndex((entry) => entry.id === id);
  const next = available[index + (event.key === "ArrowUp" ? -1 : 1)];
  if (next) focusRow(next.id);
}

// Capture focus before the keyed rows move, disappear, or become disabled.
// Browsers can drop focus to the document during any of these updates.
$effect.pre(() => {
  void available;
  const active = document.activeElement;
  if (!(active instanceof HTMLButtonElement) || active.parentElement !== list)
    return;
  const focusedId = active.dataset.rowId;
  tick().then(() => {
    if (
      !list?.isConnected ||
      lastFocused !== focusedId ||
      (document.activeElement !== active &&
        document.activeElement !== document.body)
    )
      return;
    const target = remembered ?? fallback;
    if (target) focusRow(target.id);
    else inside = false;
  });
});
</script>

<div
  role="listbox"
  aria-labelledby={labelledby}
  aria-multiselectable="true"
  bind:this={list}
  onfocusout={(event) => {
    if (!list.contains(event.relatedTarget as Node | null)) inside = false;
  }}
>
  {#each entries as entry, index (entry.id)}
    <button
      type="button"
      role="option"
      data-row-id={entry.id}
      aria-label={entry.label}
      aria-describedby={entry.trailing ? `${uid}-detail-${index}` : undefined}
      aria-selected={selectedIds.includes(entry.id)}
      aria-disabled={entry.disabled || undefined}
      disabled={entry.disabled}
      tabindex={tabStop?.id === entry.id ? 0 : -1}
      onfocus={() => {
        lastFocused = entry.id;
        inside = true;
      }}
      onkeydown={(event) => navigate(event, entry.id)}
      onclick={() => {
        if (!entry.disabled) onactivate(entry.id);
      }}
    >
      <span>{entry.label}</span>
      {#if entry.trailing}
        <small id={`${uid}-detail-${index}`}>{entry.trailing}</small>
      {/if}
    </button>
  {/each}
</div>

<style>
button {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--spacing-sm);
  padding: var(--spacing-xs) var(--spacing-sm);
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: var(--font-size-label);
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}
small {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  text-align: end;
}
button[aria-selected="true"] {
  background-color: color-mix(in lch, var(--color-selected) 12%, transparent);
  box-shadow: inset var(--state-selected-indicator-width) 0
    var(--color-selected);
}
button:enabled:hover {
  background-image: linear-gradient(
    var(--color-surface-hover),
    var(--color-surface-hover)
  );
}
button:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}
button:disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
