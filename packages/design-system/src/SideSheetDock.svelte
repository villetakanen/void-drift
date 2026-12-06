<script lang="ts">
import { type Snippet, tick } from "svelte";
import SideSheetPanel from "./SideSheetPanel.svelte";
import SideSheetRestore from "./SideSheetRestore.svelte";

type Sheet = {
  id: string;
  title: string;
  label: string;
  content: Snippet;
  initialOpen?: boolean;
};
let { sheets }: { sheets: Sheet[] } = $props();
class SheetState {
  open = $state(true);
  collapse = $state<HTMLButtonElement>();
  restore = $state<HTMLButtonElement>();
  constructor(open: boolean) {
    this.open = open;
  }
}
const states = new Map<string, SheetState>();
const uid = $props.id();
let entries = $derived(
  sheets.map((sheet) => {
    let state = states.get(sheet.id);
    if (!state) {
      state = new SheetState(sheet.initialOpen ?? true);
      states.set(sheet.id, state);
    }
    return { sheet, state, panelId: `${uid}-${encodeURIComponent(sheet.id)}` };
  }),
);
export function isRestoreFocused(id: string) {
  return states.get(id)?.restore === document.activeElement;
}
export function restore(id: string) {
  const state = states.get(id);
  if (state) state.open = true;
}
function setOpen(state: SheetState, open: boolean) {
  state.open = open;
  tick().then(() => {
    if (state.open === open) (open ? state.collapse : state.restore)?.focus();
  });
}
</script>
<div class="dock">
  {#each [...entries].reverse() as { sheet, state, panelId } (sheet.id)}
    <div
      class="dock-sheet"
      hidden={!state.open}
      data-side-sheet="right"
      data-collapsed={!state.open}
    >
      <SideSheetPanel
        id={panelId}
        title={sheet.title}
        label={sheet.label}
        open={state.open}
        onCollapse={() => setOpen(state, false)}
        bind:button={state.collapse}
      >
        {@render sheet.content()}
      </SideSheetPanel>
    </div>
  {/each}
  {#if entries.some(({ state }) => !state.open)}
    <div class="toolbar">
      {#each entries as { sheet, state, panelId } (sheet.id)}
        {#if !state.open}
          <SideSheetRestore
            id={panelId}
            title={sheet.title}
            onRestore={() => setOpen(state, true)}
            bind:button={state.restore}
          />
        {/if}
      {/each}
    </div>
  {/if}
</div>
<style>
.dock {
  display: flex;
  min-height: 0;
  flex: 0 0 auto;
}
.dock-sheet {
  width: var(--side-sheet-width, 296px);
  min-height: 0;
  box-sizing: border-box;
  border-inline-start: 1px solid var(--color-border-subtle);
}
.dock-sheet[hidden] {
  display: none;
}
.toolbar {
  width: 36px;
  min-height: 0;
  flex: 0 0 36px;
  box-sizing: border-box;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--color-elev-1);
  color: var(--color-text);
  border-inline-start: 1px solid var(--color-border-subtle);
  font-family: var(--font-family-ui);
}
</style>
