<script lang="ts">
import type { Snippet } from "svelte";

let { children }: { children: Snippet } = $props();
</script>

<div class="instrument-band">{@render children()}</div>

<style>
:global(html:has(.instrument-band)) {
  scroll-snap-type: y proximity;
  overflow-x: clip;
}
.instrument-band {
  width: 100vw;
  height: 100svh;
  margin-inline: calc(50% - 50vw);
  scroll-snap-align: center;
}
</style>
