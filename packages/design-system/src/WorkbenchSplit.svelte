<script lang="ts">
import type { Snippet } from "svelte";

let {
  children,
  direction = "horizontal",
  sizes = "minmax(0, 1fr) minmax(0, 1fr)",
}: {
  children: Snippet;
  direction?: "horizontal" | "vertical";
  sizes?: string;
} = $props();
</script>

<div
  class="split"
  class:vertical={direction === "vertical"}
  style:--tracks={sizes}
>
  {@render children()}
</div>

<style>
.split {
  display: grid;
  gap: 1px;
  background: var(--color-border-subtle);
  grid-template-columns: var(--tracks);
  grid-template-rows: minmax(0, 1fr);
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.split.vertical {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: var(--tracks);
}
</style>
