<script lang="ts">
import Dialog from "@void-drift/design-system/Dialog.svelte";
import ViewportNotice from "@void-drift/design-system/ViewportNotice.svelte";

let { guidance, paused }: { guidance: string; paused: boolean } = $props();
</script>

<Dialog label="More room needed" class="play-interruption">
  <ViewportNotice presentation="interruption" {guidance} {paused} />
</Dialog>

<style>
:global(.dialog-layer:has(> .play-interruption)) {
  box-sizing: border-box;
  grid-template-rows: minmax(0, 1fr);
  place-items: safe center;
  padding: max(var(--spacing-md), env(safe-area-inset-top))
    max(var(--spacing-md), env(safe-area-inset-right))
    max(var(--spacing-md), env(safe-area-inset-bottom))
    max(var(--spacing-md), env(safe-area-inset-left));
}
:global(.dialog-layer > .play-interruption) {
  box-sizing: border-box;
  width: min(100%, var(--flight-card-width));
  max-height: 100%;
  overflow: auto;
}
</style>
