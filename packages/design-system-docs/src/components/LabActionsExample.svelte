<script lang="ts">
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";

let result = $state("No command selected.");
</script>

<ActionGroup navigation="directional" label="Example actions">
  <button
    type="button"
    class="btn btn-filled"
    onclick={() => (result = "Practice selected.")}
  >
    Practice
  </button>
  <button type="button" class="btn btn-normal" disabled>Unavailable</button>
  <a class="text-link action-link" href="#group-navigation"
    >Read group navigation</a
  >
</ActionGroup>
<p role="status">{result}</p>
