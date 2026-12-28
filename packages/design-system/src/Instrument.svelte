<script lang="ts">
import type { Snippet } from "svelte";

let {
  activity,
  controls,
  sheet,
}: {
  activity: Snippet;
  controls?: Snippet;
  sheet?: Snippet;
} = $props();
</script>

<div class="instrument">
  <div class="main">
    <div class="activity">{@render activity()}</div>
    {#if controls}
      <div class="controls">{@render controls()}</div>
    {/if}
  </div>
  {#if sheet}
    {@render sheet()}
  {/if}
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
