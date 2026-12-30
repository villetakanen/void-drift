<script lang="ts">
import Zoom from "@void-drift/design-system/Zoom.svelte";

let zoom = $state("Fit");
const scale = $derived(zoom === "Fit" ? 1 : Number.parseInt(zoom, 10));
</script>

<div class="example">
  <Zoom framing="Fit" levels={[1, 2, 4, 8]} bind:value={zoom} />
  <div class="viewport" role="img" aria-label={`Subject at ${zoom}`}>
    <div class="subject" style:transform={`scale(${scale})`}>
      <span></span><span></span><span></span>
    </div>
  </div>
</div>

<style>
.example {
  display: grid;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
}
.viewport {
  display: grid;
  place-items: center;
  height: 180px;
  overflow: hidden;
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
}
.subject {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 120px;
  height: 64px;
  border: 1px solid var(--color-text);
  padding: 8px;
}
.subject span {
  flex: 1;
  height: 100%;
  background: var(--color-selected);
}
.subject span:nth-child(2) {
  height: 50%;
}
</style>
