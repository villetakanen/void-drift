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
  settings,
  active = $bindable(false),
  sheet,
  sheetTitle,
  sheetLabel,
  sheetOpen = $bindable(true),
}: {
  mode?: "workbench" | "study";
  activity: Snippet;
  controls?: Snippet;
  zoom?: Snippet;
  settings?: string;
  active?: boolean;
  sheet: Snippet;
  sheetTitle: string;
  sheetLabel: string;
  sheetOpen?: boolean;
} = $props();

let confirmation = $state("");
let fallback = $state<string | undefined>();
let copyAttempt = 0;

async function copySettings() {
  if (!settings?.trim()) return;
  const text = settings;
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
    {#if settings?.trim()}
      <div class="info-pane" class:sheet-closed={!sheetOpen}>
        <code>{settings}</code>
        <div class="info-action">
          <ToolButton label="Copy settings" onActivate={copySettings}>
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <rect x="5" y="5" width="9" height="9" rx="1" />
              <path
                d="M11 5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2"
              />
            </svg>
          </ToolButton>
        </div>
        <span class="confirmation" role="status">{confirmation}</span>
        {#if fallback !== undefined}
          <label>
            Settings text
            <textarea readonly value={fallback} rows="6"></textarea>
          </label>
        {/if}
      </div>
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
.info-pane {
  position: absolute;
  top: var(--spacing-sm);
  right: calc(var(--side-sheet-width, 296px) + var(--spacing-sm));
  max-width: min(62ch, calc(100% - var(--side-sheet-width, 296px) - 252px));
  max-height: 45%;
  overflow: auto;
  box-sizing: border-box;
  padding: 8px 12px;
  background: rgb(0 0 0 / 65%);
  color: var(--color-text-muted);
  font-size: 13px;
  overflow-wrap: anywhere;
  user-select: text;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  column-gap: var(--spacing-xs);
}
.info-pane.sheet-closed {
  right: calc(36px + var(--spacing-sm));
  max-width: min(62ch, calc(100% - 36px - 252px));
}
.info-pane code {
  display: block;
  font: inherit;
  white-space: pre-wrap;
}
.info-action {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}
.info-pane label {
  display: grid;
  gap: var(--spacing-xs);
  grid-column: 1 / -1;
}
.info-pane textarea {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  resize: vertical;
  background: var(--color-void);
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
}
.confirmation {
  grid-column: 1 / -1;
  font-size: var(--font-size-caption);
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
