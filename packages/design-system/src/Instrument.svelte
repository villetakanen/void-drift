<script lang="ts">
import type { Snippet } from "svelte";
import SideSheet from "./SideSheet.svelte";

let {
  mode = "workbench",
  activity,
  controls,
  sheet,
  sheetTitle,
  sheetLabel,
  sheetOpen = $bindable(true),
}: {
  mode?: "workbench" | "study";
  activity: Snippet;
  controls?: Snippet;
  sheet: Snippet;
  sheetTitle: string;
  sheetLabel: string;
  sheetOpen?: boolean;
} = $props();
</script>

<div class="instrument" data-mode={mode}>
  <div class="main">
    <div class="activity">{@render activity()}</div>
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
.controls {
  position: absolute;
  bottom: var(--spacing-sm);
  left: var(--spacing-sm);
  max-width: calc(100% - 2 * var(--spacing-sm));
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
