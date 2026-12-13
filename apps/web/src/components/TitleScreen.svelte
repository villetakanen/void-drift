<script lang="ts">
import {
  COLOR,
  FIGHTER_MK1_DRAWING,
  FIGHTER_MK2_DRAWING,
  LHI_BUG_DRAWING,
  paintBeam,
} from "@void-drift/core";
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";
import Logo from "@void-drift/design-system/Logo.svelte";
import {
  BUILD_FLIGHT_SCALE,
  buildMounts,
  buildPlumeEmitters,
  CHASSIS,
  CRUISER,
  drawBuild,
  type ExperimentalSetting,
  FIDDLER,
  type Loadout,
  PARTS,
  SCOUT,
  SHIP_IDENTITY,
  WASP,
} from "@void-drift/mode-a";
import { onMount } from "svelte";
import { version } from "../../package.json";
import {
  LANDING_HINT_GROUPS,
  LANDING_HINT_OPENER,
  type LandingHint,
} from "../data/landing-hints";
import { isNarrowerThanMinRatio } from "../lib/game-screen";
import PlaygroundStatus from "./PlaygroundStatus.svelte";

let {
  onStart,
  loadout,
  experimental,
  disabled = false,
  blockedReason = "",
}: {
  onStart: () => void;
  loadout: Loadout;
  experimental: ExperimentalSetting;
  disabled?: boolean;
  blockedReason?: string;
} = $props();
let startButton: HTMLButtonElement;
let hangarLink: HTMLAnchorElement;
let arrivalCanvas = $state<HTMLCanvasElement>();

function drawArrival() {
  if (!arrivalCanvas) return;
  const ctx = arrivalCanvas.getContext("2d");
  if (!ctx) return;
  const hullPoints =
    loadout.chassis === "fighter"
      ? FIGHTER_MK1_DRAWING.hull
      : (loadout.chassis === "fighter-mk2"
          ? FIGHTER_MK2_DRAWING.facets
          : loadout.chassis === "bug"
            ? LHI_BUG_DRAWING.facets
            : loadout.chassis === "fiddler"
              ? FIDDLER.facets
              : loadout.chassis === "wasp"
                ? WASP.facets
                : loadout.chassis === "scout"
                  ? SCOUT.facets
                  : CRUISER.facets
        ).flatMap((facet) => facet.points);
  const points: number[][] = hullPoints.map((point) => [point[0], point[1]]);
  for (const mount of buildMounts(loadout)) {
    const radius = Math.max(mount.width, mount.height);
    for (const x of [-radius, radius])
      for (const y of [-radius, radius])
        points.push([
          mount.x + x * Math.cos(mount.angle) - y * Math.sin(mount.angle),
          mount.y + x * Math.sin(mount.angle) + y * Math.cos(mount.angle),
        ]);
  }
  const xCoordinates = points.map(([x]) => x);
  const span =
    loadout.chassis === "wasp"
      ? WASP.fullLength
      : Math.max(...xCoordinates) - Math.min(...xCoordinates);
  const scale = 156 / span;
  ctx.resetTransform();
  ctx.clearRect(0, 0, arrivalCanvas.width, arrivalCanvas.height);
  ctx.scale(2, 2);
  ctx.translate(520, 90);
  ctx.rotate(-Math.PI / 6);
  // Static menu artwork: reuse the arrival ink and the fitted engine's real nozzle.
  const wingTipX = -6.5 * scale;
  const tailLength = 450;
  const tail = ctx.createLinearGradient(wingTipX - tailLength, 0, wingTipX, 0);
  tail.addColorStop(0, "transparent");
  tail.addColorStop(1, COLOR.countdown);
  ctx.fillStyle = tail;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(
    wingTipX - tailLength,
    (-CHASSIS[loadout.chassis].width * scale) / 2,
    tailLength,
    CHASSIS[loadout.chassis].width * scale,
  );
  ctx.globalAlpha = 1;
  const engineCount = buildMounts(loadout).filter((mount) =>
    mount.part ? PARTS[mount.part].category === "E" : false,
  ).length;
  for (const engine of buildPlumeEmitters(loadout).slice(0, engineCount)) {
    ctx.save();
    ctx.translate(
      (engine.x * scale) / BUILD_FLIGHT_SCALE,
      (engine.y * scale) / BUILD_FLIGHT_SCALE,
    );
    ctx.rotate(engine.angle);
    paintBeam(ctx, 2.21, engine.style === "plasma" ? undefined : engine.beam);
    ctx.restore();
  }
  drawBuild(ctx, loadout, 0, 0, 0, scale);
}
const MENU_CONTROLS = "button, a[href], input, select, textarea";
let hint = $state<LandingHint>(LANDING_HINT_OPENER);
let hintSlot = 0;
let narrow = $state(false);

$effect(() => {
  if (arrivalCanvas) drawArrival();
});

onMount(() => {
  const resize = () => {
    // The title fills the window (fixed, inset 0), so it gates on the window.
    narrow = isNarrowerThanMinRatio(window.innerWidth, window.innerHeight);
  };
  resize();
  window.addEventListener("resize", resize);
  // Only menu controls take the pointer; elsewhere a press keeps focus and
  // starts no selection, drag or context menu.
  const ignoreStray = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element && target.closest(MENU_CONTROLS)))
      event.preventDefault();
  };
  const ignore = (event: Event) => event.preventDefault();
  window.addEventListener("mousedown", ignoreStray);
  window.addEventListener("contextmenu", ignoreStray);
  window.addEventListener("dragstart", ignore);
  if (disabled && blockedReason) hangarLink.focus();
  else startButton.focus();
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const resetMotion = () => {
    if (motion.matches) {
      hintSlot = 0;
      hint = LANDING_HINT_OPENER;
    }
  };
  motion.addEventListener("change", resetMotion);
  const timer = window.setInterval(() => {
    if (motion.matches || narrow) return;
    hintSlot = (hintSlot + 1) % 4;
    if (hintSlot === 0) {
      hint = LANDING_HINT_OPENER;
    } else {
      const group = LANDING_HINT_GROUPS[hintSlot - 1];
      hint = group[Math.floor(Math.random() * group.length)];
    }
  }, 8000);
  return () => {
    window.removeEventListener("resize", resize);
    window.removeEventListener("mousedown", ignoreStray);
    window.removeEventListener("contextmenu", ignoreStray);
    window.removeEventListener("dragstart", ignore);
    motion.removeEventListener("change", resetMotion);
    window.clearInterval(timer);
  };
});
</script>

<div class="title-screen">
  <div class="title-slot">
    <div class="title-menu">
      <section class="title-panel panel" aria-label="Game menu">
        <div class="identity">
          <Logo size="sm" />
          <h1>VOID DRIFT</h1>
        </div>
        <nav aria-label="Title screen">
          <ActionGroup navigation="directional">
            <div class="start-action">
              <button
                bind:this={startButton}
                type="button"
                class="btn btn-filled"
                class:btn-blocked={Boolean(blockedReason)}
                aria-describedby={blockedReason
                  ? "title-playground-status"
                  : undefined}
                {disabled}
                onclick={onStart}
              >
                PRESS START
              </button>
            </div>
            <a
              bind:this={hangarLink}
              href="/hangar"
              class={blockedReason ? "btn btn-filled" : "btn btn-normal"}
              aria-describedby={blockedReason
                ? "title-playground-status"
                : undefined}
              >HANGAR</a
            >
            <a href="/leaderboard" class="btn btn-normal">TOP SCORES</a>
            <a href="/settings" class="btn btn-normal">SETTINGS</a>
            <a href="/field-guide/credits" class="text-link action-link"
              >CREDITS</a
            >
          </ActionGroup>
        </nav>
        <p class="version">
          <span class="active-ship">
            ACTIVE SHIP · {SHIP_IDENTITY[loadout.chassis].shortName}
          </span>
          <span>{version}</span>
        </p>
        <canvas
          class="arrival-wasp"
          bind:this={arrivalCanvas}
          width="1200"
          height="800"
          aria-hidden="true"
        ></canvas>
      </section>
      {#if blockedReason || experimental === "On"}
        <div class="playground-status">
          <PlaygroundStatus
            id="title-playground-status"
            active={experimental === "On"}
            blocked={Boolean(blockedReason)}
          />
        </div>
      {/if}
    </div>
    <aside class="hint" aria-label="Title-screen hints">
      {#if narrow}
        <p role="status" class="orientation-warning">
          Rotate your screen to landscape.
        </p>
      {/if}
      {#if !narrow}
        {#key hint}
          <p>{hint.text}</p>
        {/key}
      {/if}
    </aside>
  </div>
</div>

<style>
.title-screen {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
.title-slot {
  position: relative;
  width: min(100%, calc(100dvh * 16 / 9));
  aspect-ratio: 16 / 9;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: var(--spacing-xl);
  padding: var(--spacing-md);
  box-sizing: border-box;
}
.title-menu {
  position: relative;
  justify-self: center;
  width: min(100%, 26rem);
}
.title-panel {
  width: 100%;
  padding: var(--spacing-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-sm);
  pointer-events: auto;
}
.arrival-wasp {
  position: absolute;
  width: 600px;
  height: 400px;
  max-width: none;
  left: calc(100% - 520px);
  top: calc(100% - 90px);
  pointer-events: none;
}
.playground-status {
  position: absolute;
  top: calc(100% + var(--spacing-sm));
  left: 50%;
  z-index: var(--layer-hud);
  width: max-content;
  max-width: calc(100vw - var(--spacing-xl));
  margin: 0;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
}
.identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-sm);
  color: var(--color-brand);
}
.identity h1 {
  margin: 0;
  color: var(--color-text);
  font-size: var(--font-size-heading);
}
.version .active-ship {
  margin: 0;
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
  letter-spacing: var(--tracking-eyebrow);
}
.title-panel nav {
  width: 100%;
}
.start-action {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}
.start-action .btn {
  width: 100%;
  white-space: nowrap;
}
.hint {
  max-width: 32rem;
  color: var(--color-android-green);
  line-height: var(--line-height-ui);
  pointer-events: auto;
}
.hint p {
  animation: appear 600ms ease both;
}
.hint .orientation-warning {
  animation: none;
}
.version {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  text-align: center;
  display: flex;
  justify-content: center;
  gap: var(--spacing-sm);
  flex-wrap: wrap;
}
@keyframes appear {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@media (max-width: 800px) {
  .title-panel {
    padding: var(--spacing-sm);
    gap: var(--spacing-xs);
  }
  .identity,
  .start-action {
    gap: var(--spacing-xs);
  }
}
@media (prefers-reduced-motion: reduce) {
  .hint p {
    animation: none;
  }
}
</style>
