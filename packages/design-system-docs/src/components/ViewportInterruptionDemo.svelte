<script lang="ts">
import Dialog from "@void-drift/design-system/Dialog.svelte";
import ViewportNotice from "@void-drift/design-system/ViewportNotice.svelte";

let open = $state(false);
</script>

<button type="button" class="btn btn-filled" onclick={() => (open = true)}>
  Show interruption
</button>
{#if open}
  <Dialog label="More room needed" onclose={() => (open = false)}>
    <ViewportNotice
      presentation="interruption"
      paused={false}
      guidance="Widen the window or use a larger screen."
    />
    <div class="button-group button-group--vertical">
      <button
        type="button"
        class="btn btn-filled"
        data-autofocus
        onclick={() => (open = false)}
      >
        Close example
      </button>
    </div>
  </Dialog>
{/if}
