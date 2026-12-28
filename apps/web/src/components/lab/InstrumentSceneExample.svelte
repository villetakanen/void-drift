<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { STARTER_FLIGHT_SCENE } from "../../lib/flight-scene/starter";
import FlightSceneInstrument from "./flight-scene/FlightSceneInstrument.svelte";

let layers = $state({ world: true, fx: true, lfx: true });
let fixedBurn = $state(false);
const id = $props.id();
</script>

<p>
  Choose a burn, then fix it to hide the selector while keeping zoom, playback
  and seeking available. Open settings to change the scene layers.
</p>
<div class="stage">
  <Instrument>
    {#snippet activity()}
      <FlightSceneInstrument
        config={STARTER_FLIGHT_SCENE}
        label="Flight scene"
        {fixedBurn}
        {layers}
      />
    {/snippet}
    {#snippet sheet()}
      <SideSheet
        title="Settings"
        label="Flight scene settings"
        placement="overlay"
        open={false}
      >
        <div class="rows">
          <label for={`${id}-fixed`}>Fix selected burn</label>
          <Switch id={`${id}-fixed`} bind:checked={fixedBurn} />
          <label for={`${id}-world`}>World</label>
          <Switch id={`${id}-world`} bind:checked={layers.world} />
          <label for={`${id}-fx`}>FX</label>
          <Switch id={`${id}-fx`} bind:checked={layers.fx} />
          <label for={`${id}-lfx`}>LFX</label>
          <Switch id={`${id}-lfx`} bind:checked={layers.lfx} />
        </div>
      </SideSheet>
    {/snippet}
  </Instrument>
</div>

<style>
p {
  margin: 0 0 var(--spacing-sm);
}
.stage {
  width: 100%;
  height: 640px;
}
.rows {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: var(--spacing-sm);
}
</style>
