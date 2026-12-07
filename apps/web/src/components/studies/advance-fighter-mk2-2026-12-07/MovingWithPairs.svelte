<script lang="ts">
import Switch from "@void-drift/design-system/Switch.svelte";
import { type BurnId, FLIGHT_MEASURES } from "../../../lib/instrument";
import MotionInstrumentScreen from "../../lab/instrument/MotionInstrumentScreen.svelte";
import { tracksFor } from "./mk2-tracks";

let burn = $state<BurnId>("turn");
let withFighter = $state(false);
const switchId = $props.id();
const tracks = $derived(tracksFor(burn, withFighter));
</script>

<MotionInstrumentScreen
  {tracks}
  bind:burn
  measures={FLIGHT_MEASURES}
  label="Advance Fighter Mk.2: one pair and two"
  note="Rest, no gravity, no power limits · Fighter chassis values assumed · Fixed pair alone, or with the forward pair"
>
  <h3>Advance Fighter Mk.2</h3>
  <div class="reference">
    <label for={switchId}>Fighter today, for reference</label>
    <Switch id={switchId} bind:checked={withFighter} />
  </div>
  <p>
    Side engines: two Light ions at the Fighter's mounts. Aft: both mounts
    empty, or two Light ions. One pair is the fixed pair at x 29, y 5.5. Two
    pairs add the forward pair at x 35.5, y 3.5. Both at 73°, mirrored.
  </p>
  <p>
    The Fighter reference flies the game's own Fighter with the same engines and
    its one optional pair at x 34, y 2.5.
  </p>
</MotionInstrumentScreen>

<style>
.reference {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
}
p {
  margin-block: var(--spacing-md);
}
</style>
