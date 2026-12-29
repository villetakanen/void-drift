<script lang="ts">
import type { Snippet } from "svelte";
import RingSlider from "./RingSlider.svelte";
import ToolButton from "./ToolButton.svelte";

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
</script>

<div class="playback">
  {#if onplayingchange}
    <ToolButton
      label={playing ? "Pause" : "Play"}
      onActivate={() => onplayingchange?.(!playing)}
    />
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
  <span class="elapsed">{elapsed.toFixed(2)} s</span>
</div>

<style>
.playback {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  min-width: 0;
  width: 100%;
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
}
</style>
