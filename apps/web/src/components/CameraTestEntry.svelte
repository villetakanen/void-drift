<script lang="ts">
import type { ComponentProps } from "svelte";
import FlightDeck from "./FlightDeck.svelte";
import PlayEntry from "./PlayEntry.svelte";

let props: Omit<ComponentProps<typeof FlightDeck>, "environment"> = $props();
let returned = $state(false);
</script>

<PlayEntry>
  {#snippet children(environment)}
    {#if returned}
      <div>Hangar fixture</div>
    {:else}
      <FlightDeck
        {...props}
        {environment}
        onReturn={() => {
          returned = true;
          props.onReturn?.();
        }}
      />
    {/if}
  {/snippet}
</PlayEntry>
