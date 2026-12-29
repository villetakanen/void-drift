<script lang="ts">
import { activityVisibility } from "@void-drift/design-system/activity-visibility";
import Playback from "@void-drift/design-system/Playback.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import { untrack } from "svelte";
import { type BurnId, TICK_RATE, TOTAL_TICKS } from "../../lib/instrument";
import BurnRow from "./instrument/BurnRow.svelte";

const duration = TOTAL_TICKS;
const tickRate = TICK_RATE;
let tick = $state(0);
let playing = $state(false);
let active = $state(false);
let mode = $state("Seek only");
let burnDisplay = $state("Without BurnRow");
let burn = $state<BurnId>("course");

$effect(() => {
  if (!playing || !active || mode !== "Play/Pause") return;
  let frame: number;
  let last: number | undefined;
  let progress = untrack(() => tick);
  function advance(now: number) {
    if (last !== undefined) progress += ((now - last) * tickRate) / 1000;
    last = now;
    tick = Math.min(duration, Math.floor(progress));
    if (tick >= duration) playing = false;
    else frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
  return () => cancelAnimationFrame(frame);
});

function setPlaying(next: boolean) {
  if (next && tick >= duration) tick = 0;
  playing = next;
}
function seek(next: number) {
  tick = next;
}
</script>

<div class="example" use:activityVisibility={(visible) => (active = visible)}>
  <div class="choices">
    <SegmentedControl
      label="Playback mode"
      options={["Seek only", "Play/Pause"]}
      bind:value={
        () => mode,
        (value) => {
  mode = value;
  playing = false;
}
      }
    />
    <SegmentedControl
      label="Burn row"
      options={["Without BurnRow", "With BurnRow"]}
      bind:value={burnDisplay}
    />
  </div>
  <div
    class="graph"
    role="img"
    aria-label={`Graph at tick ${tick} of ${duration}`}
  >
    <svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 65 C40 65 45 12 95 35 S155 75 200 40 S270 10 310 45 S365 60 400 15"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      />
      <line
        x1={(tick / duration) * 400}
        x2={(tick / duration) * 400}
        y1="0"
        y2="80"
        stroke="currentColor"
        stroke-width="1"
      />
    </svg>
  </div>
  {#snippet extension()}
    <BurnRow bind:burn {tick} />
  {/snippet}
  <Playback
    {tick}
    {duration}
    {tickRate}
    onseek={seek}
    {playing}
    onplayingchange={mode === "Play/Pause" ? setPlaying : undefined}
    extension={burnDisplay === "With BurnRow" ? extension : undefined}
  />
</div>

<style>
.example {
  display: grid;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  background: var(--color-elev-1);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
}
.graph {
  height: 80px;
  color: var(--color-selected);
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
}
.graph svg {
  width: 100%;
  height: 100%;
}
</style>
