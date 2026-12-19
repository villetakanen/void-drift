<script lang="ts">
// Explicit Astro hydration attributes avoid the empty-props integration mismatch.
let _props: { slot?: string; "client:only"?: string; "client:load"?: boolean } =
  $props();

import FlightDeck from "./FlightDeck.svelte";
import PlayEntry from "./PlayEntry.svelte";
</script>
<PlayEntry>
  {#snippet children(environment)}
    <FlightDeck {environment} />
  {/snippet}
</PlayEntry>
