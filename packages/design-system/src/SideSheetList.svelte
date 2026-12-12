<script lang="ts" module>
export type SideSheetListEntry = {
  id: string;
  label: string;
  trailing?: string;
  disabled?: boolean;
  editable?: boolean;
  editableName?: string;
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
  onrename,
  renameMaxLength,
}: {
  entries: readonly SideSheetListEntry[];
  selectedIds: readonly string[];
  entryId?: string;
  labelledby: string;
  onactivate: (id: string) => void;
  onrename?: (id: string, text: string) => void;
  renameMaxLength?: number;
} = $props();

const uid = $props.id();
let list: HTMLDivElement;
let lastFocused = $state<string>();
let editingId = $state<string>();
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
  const row =
    list.children[index]?.querySelector<HTMLButtonElement>('[role="option"]');
  row?.focus();
}

function beginRename(entry: SideSheetListEntry) {
  editingId = entry.id;
  lastFocused = entry.id;
  inside = true;
}

function focusField(field: HTMLInputElement) {
  field.focus();
  field.select();
}

function submitRename(id: string, text: string) {
  if (editingId !== id) return;
  editingId = undefined;
  onrename?.(id, text);
}

function editKey(
  event: KeyboardEvent & { currentTarget: HTMLInputElement },
  id: string,
) {
  event.stopPropagation();
  if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape"))
    return;
  event.preventDefault();
  if (event.key === "Enter") submitRename(id, event.currentTarget.value);
  else editingId = undefined;
  focusRow(id);
}

function navigate(event: KeyboardEvent, entry: SideSheetListEntry) {
  if (event.key === "F2" && entry.editable) {
    event.preventDefault();
    beginRename(entry);
    return;
  }
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  const index = available.findIndex((candidate) => candidate.id === entry.id);
  const next = available[index + (event.key === "ArrowUp" ? -1 : 1)];
  if (next) focusRow(next.id);
}

// Capture focus before the keyed rows move, disappear, or become disabled.
// Browsers can drop focus to the document during any of these updates.
$effect.pre(() => {
  void available;
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    active.parentElement?.parentElement !== list
  )
    return;
  if (active instanceof HTMLInputElement) {
    if (available.some((entry) => entry.id === editingId && entry.editable))
      return;
    editingId = undefined;
  } else if (active.getAttribute("role") !== "option") return;
  const focusedId = active.dataset.rowId;
  tick().then(() => {
    if (
      !list?.isConnected ||
      editingId !== undefined ||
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
    {@const editing =
      editingId === entry.id && entry.editable && !entry.disabled}
    <div class="row">
      <button
        class="option"
        type="button"
        role="option"
        data-row-id={entry.id}
        aria-label={entry.label}
        aria-describedby={entry.trailing ? `${uid}-detail-${index}` : undefined}
        aria-selected={selectedIds.includes(entry.id)}
        aria-disabled={entry.disabled || undefined}
        disabled={entry.disabled}
        tabindex={editingId === undefined && tabStop?.id === entry.id ? 0 : -1}
        onfocus={() => {
          lastFocused = entry.id;
          inside = true;
        }}
        onkeydown={(event) => navigate(event, entry)}
        onclick={() => {
          if (!entry.disabled) onactivate(entry.id);
        }}
      >
        <span class:concealed={editing}>{entry.label}</span>
        {#if entry.trailing}
          <small id={`${uid}-detail-${index}`}>{entry.trailing}</small>
        {/if}
      </button>
      {#if editing}
        <input
          type="text"
          data-row-id={entry.id}
          aria-label={`Rename ${entry.label}`}
          maxlength={renameMaxLength}
          value={entry.editableName ?? entry.label}
          {@attach focusField}
          onkeydown={(event) => editKey(event, entry.id)}
          onblur={(event) => submitRename(entry.id, event.currentTarget.value)}
        >
      {:else if entry.editable && !entry.disabled}
        <button
          type="button"
          class="rename"
          tabindex="-1"
          aria-label={`Rename ${entry.label}`}
          onclick={() => beginRename(entry)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
          >
            <path d="m3 10 8-8 3 3-8 8-4 1z M9 4l3 3" />
          </svg>
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
}
.option {
  grid-area: 1 / 1 / 2 / -1;
  display: grid;
  grid-template-columns: subgrid;
  box-sizing: border-box;
  width: 100%;
  align-items: baseline;
  column-gap: 0;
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
  margin-inline-start: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  text-align: end;
}
.option[aria-selected="true"] {
  background-color: color-mix(in lch, var(--color-selected) 12%, transparent);
  box-shadow: inset var(--state-selected-indicator-width) 0
    var(--color-selected);
}
.row:hover .option:enabled {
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
.concealed {
  visibility: hidden;
}
.rename {
  grid-area: 1 / 3;
  align-self: stretch;
  display: grid;
  place-items: center;
  visibility: hidden;
  padding: 0 var(--spacing-sm);
  border: 0;
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}
.row:hover .rename,
.row:focus-within .rename {
  visibility: visible;
}
input {
  grid-area: 1 / 1;
  align-self: center;
  min-width: 0;
  margin-inline: var(--spacing-sm);
  color: var(--color-text);
  background: var(--color-void);
  border: 1px solid var(--color-text-muted);
  font: inherit;
  font-size: var(--font-size-label);
}
</style>
