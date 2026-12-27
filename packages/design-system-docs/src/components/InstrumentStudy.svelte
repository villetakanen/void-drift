<script lang="ts">
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import InstrumentExample from "./InstrumentExample.svelte";

let dialog: HTMLDialogElement;
</script>

<ToolButton
  label="Open full-window study"
  onActivate={() => dialog.showModal()}
/>

<dialog bind:this={dialog} aria-labelledby="study-title">
  <div class="close">
    <ToolButton label="Close study" onActivate={() => dialog.close()} />
  </div>
  <div class="passage">
    <h2 id="study-title">Orbit study</h2>
    <p>
      Scroll to the instrument. Change Position or Spread, toggle the companion
      paths, and collapse and restore Orbit.
    </p>
  </div>
  <InstrumentExample band />
  <div class="passage">
    <h2>Continue reading</h2>
    <p>
      The marker and settings remain in place while the activity gains or loses
      space. Close the study to return to the guide.
    </p>
  </div>
</dialog>

<style>
dialog {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: auto;
  overflow-x: clip;
  scroll-snap-type: y proximity;
  background: var(--color-void);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}
dialog::backdrop {
  background: var(--color-void);
}
.close {
  position: fixed;
  top: var(--spacing-md);
  left: 50%;
  z-index: 1;
  transform: translateX(-50%);
}
.passage {
  box-sizing: border-box;
  max-width: 48rem;
  min-height: 60vh;
  margin-inline: auto;
  padding: 6rem var(--spacing-lg);
}
</style>
