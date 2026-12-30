<script lang="ts">
import type { Snippet } from "svelte";
import { activityVisibility } from "./activity-visibility";
import SideSheet from "./SideSheet.svelte";
import ToolButton from "./ToolButton.svelte";

let {
  mode = "workbench",
  activity,
  controls,
  zoom,
  readout,
  active = $bindable(false),
  sheet,
  sheetTitle,
  sheetLabel,
  sheetOpen = $bindable(true),
  snapshot,
}: {
  mode?: "workbench" | "study";
  activity: Snippet;
  controls?: Snippet;
  zoom?: Snippet;
  readout?: Snippet;
  active?: boolean;
  sheet: Snippet;
  sheetTitle: string;
  sheetLabel: string;
  sheetOpen?: boolean;
  snapshot?: () => string;
} = $props();

let confirmation = $state("");
let fallback = $state<string | undefined>();
let copyAttempt = 0;

async function copySnapshot() {
  if (!snapshot) return;
  const text = snapshot();
  const attempt = ++copyAttempt;
  confirmation = "";
  fallback = undefined;
  try {
    if (!navigator.clipboard?.writeText)
      throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
    if (attempt === copyAttempt) confirmation = "Copied";
  } catch {
    if (attempt === copyAttempt) {
      fallback = text;
      confirmation = "Copy failed. Select text below.";
    }
  }
}
</script>

<div
  class="instrument"
  data-mode={mode}
  use:activityVisibility={(visible) => (active = visible)}
>
  <div class="main">
    <div class="activity">{@render activity()}</div>
    {#if zoom}
      <div class="zoom">{@render zoom()}</div>
    {/if}
    {#if readout}
      <div class="readout">{@render readout()}</div>
    {/if}
    {#if controls}
      <div class="controls">{@render controls()}</div>
    {/if}
  </div>
  <SideSheet
    title={sheetTitle}
    label={sheetLabel}
    placement="overlay"
    bind:open={sheetOpen}
  >
    {#if snapshot}
      <div class="snapshot">
        <div class="snapshot-action">
          <ToolButton label="Copy snapshot" onActivate={copySnapshot} />
          <span class="confirmation" role="status">{confirmation}</span>
        </div>
        {#if fallback !== undefined}
          <label>
            Snapshot text
            <textarea readonly value={fallback} rows="6"></textarea>
          </label>
        {/if}
      </div>
    {/if}
    {@render sheet()}
  </SideSheet>
</div>

<style>
.instrument {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  container-type: size;
  background: var(--color-elev-1);
  color: var(--color-text);
  font: var(--font-size-body) / var(--line-height-ui) var(--font-family-ui);
}
.instrument[data-mode="study"] {
  width: 100vw;
  height: 100svh;
  margin-inline: calc(50% - 50vw);
  scroll-snap-align: center;
}
.main {
  position: relative;
  isolation: isolate;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}
.activity {
  width: 100%;
  height: 100%;
  isolation: isolate;
}
.zoom {
  position: absolute;
  top: var(--spacing-sm);
  left: var(--spacing-sm);
}
.readout {
  position: absolute;
  top: var(--spacing-sm);
  right: calc(var(--side-sheet-width, 296px) + var(--spacing-sm));
  box-sizing: border-box;
  width: 220px;
  max-width: calc(
    100% -
    var(--side-sheet-width, 296px) -
    2 *
    var(--spacing-sm)
  );
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
}
.controls {
  position: absolute;
  bottom: var(--spacing-sm);
  left: var(--spacing-sm);
  right: calc(var(--side-sheet-width, 296px) + var(--spacing-sm));
  min-width: 0;
  max-height: 50%;
  overflow: auto;
}

.snapshot {
  display: grid;
  justify-items: start;
  gap: var(--spacing-xs);
  padding: var(--spacing-sm) var(--spacing-md);
}
.snapshot-action {
  display: flex;
  flex-wrap: wrap;
  max-width: 100%;
  align-items: center;
  gap: var(--spacing-xs);
}
.confirmation {
  font-size: var(--font-size-caption);
  color: var(--color-text-muted);
}
.snapshot label {
  display: grid;
  gap: var(--spacing-xs);
  width: 100%;
}
.snapshot textarea {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  resize: vertical;
  background: var(--color-void);
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
  font-size: var(--font-size-caption);
}

@container (max-width: 800px) {
  .controls {
    max-height: 40%;
  }
}

@container (max-height: 480px) {
  .controls {
    max-height: 30%;
  }
}
</style>
