<script lang="ts">
import type { Snippet } from "svelte";
import RingSlider from "./RingSlider.svelte";

let {
  tick,
  duration,
  tickRate,
  onseek,
  playing = false,
  onplayingchange,
  extension,
}: {
  tick: number;
  duration: number;
  tickRate: number;
  onseek: (tick: number) => void;
  playing?: boolean;
  onplayingchange?: (playing: boolean) => void;
  extension?: Snippet;
} = $props();

function seek(value: number) {
  onplayingchange?.(false);
  onseek(value);
}
const elapsed = $derived(tickRate > 0 ? tick / tickRate : 0);
const elapsedWidth = $derived(
  `${Math.max(elapsed.toFixed(2).length, (tickRate > 0 ? duration / tickRate : 0).toFixed(2).length) + 2}ch`,
);
</script>

<div class="playback">
  {#if onplayingchange}
    <button
      class="btn transport"
      type="button"
      aria-label={playing ? "Pause" : "Play"}
      onclick={() => onplayingchange?.(!playing)}
    >
      <span class="transport-measure" aria-hidden="true">Pause</span>
      <span>{playing ? "Pause" : "Play"}</span>
    </button>
  {/if}
  {#if extension}
    <div class="extension">{@render extension()}</div>
  {/if}
  <div class="timeline">
    <RingSlider
      label="Timeline"
      min={0}
      max={Math.max(1, duration)}
      step={1}
      compact
      valueText={`${elapsed.toFixed(2)} s`}
      disabled={duration <= 0}
      bind:value={() => tick, seek}
    />
  </div>
  <span class="elapsed" style:min-width={elapsedWidth}
    >{elapsed.toFixed(2)}
    s</span
  >
</div>

<style>
.playback {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  min-width: 0;
  width: 100%;
}
.transport {
  display: grid;
  flex: none;
}
.transport span {
  grid-area: 1 / 1;
}
.transport-measure {
  visibility: hidden;
}
.extension,
.timeline {
  flex: 1 1 0;
  min-width: 0;
}
.elapsed {
  color: var(--color-text);
  font-size: var(--font-size-caption);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
