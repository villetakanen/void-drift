<script lang="ts">
import type { Snippet } from "svelte";

let { children }: { children: Snippet } = $props();
</script>

<div class="workbench">{@render children()}</div>

<style>
.workbench {
  width: 100%;
  height: 480px;
  min-width: 500px;
  min-height: 260px;
  max-width: 100%;
  resize: both;
  overflow: auto;
  border: 1px solid var(--color-border-subtle);
}
</style>
