<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import Playback from "@void-drift/design-system/Playback.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Zoom from "@void-drift/design-system/Zoom.svelte";

const tickRate = 20;
const duration = 100;
let active = $state(false);
let playing = $state(true);
let tick = $state(0);
let magnification = $state("Fit");
const scale = $derived(
  magnification === "Fit" ? 1 : Number.parseInt(magnification, 10),
);

$effect(() => {
  if (!active || !playing) return;
  const timer = setInterval(() => {
    tick = (tick + 1) % (duration + 1);
  }, 1000 / tickRate);
  return () => clearInterval(timer);
});
</script>

<div class="example">
  <Instrument sheetTitle="Activity" sheetLabel="Activity settings" bind:active>
    {#snippet activity()}
      <div class="activity" role="img" aria-label={`Marker at tick ${tick}`}>
        <div
          class="track"
          style:transform={`translateX(${scale === 1 ? 0 : (50 - tick) * scale}px) scale(${scale})`}
        >
          <span class="marker" style:left={`${tick}%`}></span>
        </div>
      </div>
    {/snippet}
    {#snippet zoom()}
      <Zoom framing="Fit" bind:value={magnification} />
    {/snippet}
    {#snippet readout()}
      <span class="readout">Tick {tick} / {duration}</span>
    {/snippet}
    {#snippet controls()}
      <Playback
        {tick}
        {duration}
        {tickRate}
        {playing}
        onseek={(value) => (tick = value)}
        onplayingchange={(value) => (playing = value)}
      />
    {/snippet}
    {#snippet sheet()}
      <SideSheetSection title="Readout">
        <dl>
          <dt>Tick</dt>
          <dd>{tick} / {duration}</dd>
          <dt>Elapsed</dt>
          <dd>{(tick / tickRate).toFixed(2)} s</dd>
          <dt>Zoom</dt>
          <dd>{magnification}</dd>
        </dl>
      </SideSheetSection>
    {/snippet}
  </Instrument>
</div>

<style>
.example {
  height: 360px;
}
.activity {
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  padding-right: var(--side-sheet-width, 296px);
  overflow: hidden;
  background: var(--color-void);
}
.readout {
  display: block;
  padding: var(--spacing-xs) var(--spacing-sm);
  background: var(--color-void);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}
.track {
  position: relative;
  width: 100px;
  height: 2px;
  background: var(--color-border-subtle);
}
.marker {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--color-action);
  transform: translate(-50%, -50%);
}
dl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: var(--spacing-xs) var(--spacing-sm);
  margin: 0;
}
dt {
  color: var(--color-text-muted);
}
dd {
  margin: 0;
}
</style>
