<script lang="ts">
import type { Snippet } from "svelte";

// The docked workbench: left tool rail, stage, and right side sheets. Each side
// sheet owns its width; the stage takes the rest, including width a collapsed
// sheet releases.
let {
  stage,
  toolrail,
  sidesheets,
}: {
  stage: Snippet;
  toolrail?: Snippet;
  sidesheets?: Snippet;
} = $props();
</script>
<main class="workbench">
  {#if toolrail}
    {@render toolrail()}
  {/if}
  <div class="stage">{@render stage()}</div>
  {#if sidesheets}
    {@render sidesheets()}
  {/if}
</main>
<style>
.workbench {
  height: 100%;
  min-height: 0;
  display: flex;
  background: var(--color-void);
}
.stage {
  flex: 1;
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
}
</style>
