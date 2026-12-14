<script lang="ts">
import ViewportNotice from "@void-drift/design-system/ViewportNotice.svelte";
import {
  assessPlaySpace,
  type PlayEnvironment,
  welcomeNotice,
} from "@void-drift/mode-a";
import { onMount, type Snippet } from "svelte";

let { children }: { children: Snippet<[PlayEnvironment]> } = $props();
let probe: HTMLElement;
let current = $state(assessPlaySpace(0, 0));
let entered = $state(false);
let measured = $state(false);

function refresh() {
  const box = probe.getBoundingClientRect();
  if (
    !measured ||
    current.width !== box.width ||
    current.height !== box.height
  ) {
    current = assessPlaySpace(box.width, box.height);
  }
  measured = true;
  if (current.suitable) entered = true;
  return current.suitable;
}
const environment: PlayEnvironment = {
  get current() {
    return current;
  },
  refresh,
  returnToEntry() {
    if (!refresh()) entered = false;
  },
};

onMount(() => {
  refresh();
  const observer = new ResizeObserver(refresh);
  observer.observe(probe);
  window.addEventListener("resize", refresh);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", refresh);
  };
});
</script>

<div class="probe" aria-hidden="true">
  <div class="safe-area-content" bind:this={probe}></div>
</div>
{#if entered}
  {@render children(environment)}
{:else if measured}
  <main class="welcome">
    <ViewportNotice presentation="welcome" {...welcomeNotice} />
  </main>
{/if}

<style>
.probe {
  position: fixed;
  inset: 0;
  height: 100dvh;
  box-sizing: border-box;
  padding: env(safe-area-inset-top) env(safe-area-inset-right)
    env(safe-area-inset-bottom) env(safe-area-inset-left);
  visibility: hidden;
  pointer-events: none;
}
.safe-area-content {
  width: 100%;
  height: 100%;
}
.welcome {
  box-sizing: border-box;
  height: 100dvh;
  overflow: auto;
  display: grid;
  place-items: safe center;
  padding: max(var(--spacing-lg), env(safe-area-inset-top))
    max(var(--spacing-lg), env(safe-area-inset-right))
    max(var(--spacing-lg), env(safe-area-inset-bottom))
    max(var(--spacing-lg), env(safe-area-inset-left));
  background: var(--color-void);
}
</style>
