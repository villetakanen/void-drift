<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import type {
  FlightLayerCanvases,
  FlightLayerContexts,
} from "@void-drift/mode-a";
import { onMount, type Snippet, untrack } from "svelte";
import {
  type DeepReadonly,
  defaultTargets,
  type FlightExperiment,
  FlightScene,
  type FlightSceneDocument,
  FlightSceneDocumentSchema,
  type FlightView,
  type PartTuning,
  type PlanetAppearance,
  readOnlyCopy,
  type StarAppearance,
  type StudyLight,
  type TargetMode,
} from "../../../lib/flight-scene";
import {
  type FieldBackground,
  HISTORICAL_BACKGROUND,
  PENDING_BACKGROUND,
} from "../../../lib/game-field";
import {
  type BurnId,
  SECONDS,
  TICK_RATE,
  TOTAL_TICKS,
} from "../../../lib/instrument";
import { settings } from "../../../lib/stores/settings";
import GameField from "../../GameField.svelte";
import BurnRow from "../instrument/BurnRow.svelte";
import SideSheet from "../instrument/SideSheet.svelte";
import "@void-drift/design-system/styles/buttons.css";

// Flight scene instrument (study flight-scene-instrument-2026-11-10): one ship
// flying the Motion instrument's burns through the production simulation and
// the game's own layers. The scene is the whole 1440 × 900 screen; burn and
// time float over its lower edge, the view selector is top-left, the values menu
// top-right.
let {
  config,
  experiment,
  label = "Flight scene: a burn in the game’s layers",
  pane,
  summary,
  measurements,
  light,
  targets,
  layers = { world: true, fx: true, lfx: true },
  tuning,
  planet,
  planetAppearance,
  starAppearance,
  start,
  loadout,
  wreckSpin,
  backgroundMode = "production",
  onTargetHull,
  onFission,
  fixedBurn = false,
  screenReadout,
}: {
  /** The configuration document; parsed here, so it may come from anywhere. */
  config: unknown;
  experiment?: FlightExperiment;
  label?: string;
  summary?: string;
  measurements?: string;
  /**
   * The menu's content: the controls of the study or Lab page that mounts the
   * instrument. The instrument has none of its own; without a pane there is no
   * menu. It receives a read-only copy of the document.
   */
  pane?: Snippet<[DeepReadonly<FlightSceneDocument>]>;
  /**
   * A study's own light for some engines, painted in place of the game's plume
   * for them. Another light, or none, flies the burn again to the same instant.
   */
  light?: StudyLight;
  /** Which targets are staged; the document's default when absent. */
  targets?: TargetMode;
  /** Which layers are shown; hiding one keeps its history. */
  layers?: Record<"world" | "fx" | "lfx", boolean>;
  /**
   * Tuning of the delayed and pulsed engine parts for this flight; the game's
   * values when absent. Other values fly the burn again to the same instant.
   */
  tuning?: PartTuning;
  /** Validated replacement for the document's staged planet; undefined preserves it. */
  planet?: unknown;
  planetAppearance?: PlanetAppearance;
  starAppearance?: StarAppearance;
  /** Validated initial pose/velocity override; replays the selected burn/time. */
  start?: unknown;
  loadout?: unknown;
  /** Validated placed-wreck spin override in radians per second. */
  wreckSpin?: unknown;
  backgroundMode?: "production" | "historical";
  onTargetHull?: (hull: { current: number; maximum: number } | null) => void;
  onFission?: (events: FlightScene["fission"] | null) => void;
  fixedBurn?: boolean;
  screenReadout?: Snippet;
} = $props();

// The document is read once; the designer's changes are view state. The engine
// keeps this parsed document; a pane is given a frozen copy of its own.
const parsed = untrack(() => FlightSceneDocumentSchema.safeParse(config));
const doc = parsed.success ? parsed.data : null;
const paneDoc = doc ? readOnlyCopy(doc) : null;
const issues = parsed.success ? [] : parsed.error.issues;

const activeParsed = $derived(
  doc
    ? FlightSceneDocumentSchema.safeParse({
        ...doc,
        loadout: loadout ?? doc.loadout,
        planet: planet ?? doc.planet,
        start: start ?? doc.start,
        wreckSpin: wreckSpin === undefined ? doc.wreckSpin : wreckSpin,
      })
    : null,
);
const activeDoc = $derived(activeParsed?.success ? activeParsed.data : null);
$effect(() => {
  if (!activeDoc) {
    onTargetHull?.(null);
    onFission?.(null);
  }
});
const stagingKey = $derived(
  JSON.stringify({
    planet: activeDoc?.planet,
    start: activeDoc?.start,
    loadout: activeDoc?.loadout,
    wreckSpin: activeDoc?.wreckSpin,
  }),
);

const sceneSummary = $derived(
  summary?.trim() ||
    [
      activeDoc?.planet && planetAppearance?.label,
      light?.label,
      experiment?.label,
    ]
      .filter(Boolean)
      .join(" · "),
);

// 16:10 at the game's 1080 height; the game varies its render width the same way.
const RENDER_WIDTH = 1728;

const VIEW_LABELS: Record<FlightView, string> = {
  auto: "AUTO",
  "1x": "1×",
  "2x": "2×",
  "4x": "4×",
  "8x": "8×",
};
const viewOptions = Object.values(VIEW_LABELS);

let burn = $state<BurnId>(doc?.opening.burn ?? "course");
let tick = $state(doc?.opening.tick ?? 0);
let playing = $state(false);
let view = $state<FlightView>(doc?.opening.view ?? "auto");
const staged = $derived<TargetMode>(
  targets ?? (doc ? defaultTargets(doc) : "none"),
);
let rendered = $state(false);
let drawnTick = $state(-1);
let drawnView = $state("");
let drawnBurn = $state("");
let lost = $state<{ seconds: number; cause?: string | null } | null>(null);
let skyX = $state(960),
  skyY = $state(540),
  background = $state<FieldBackground>(
    untrack(() =>
      backgroundMode === "historical"
        ? HISTORICAL_BACKGROUND
        : PENDING_BACKGROUND,
    ),
  );
let canvases = $state<FlightLayerCanvases>({});
let screen = $state<HTMLDivElement>();

onMount(() => {
  const world = canvases.world?.getContext("2d");
  const fx = canvases.fx?.getContext("2d");
  const lfx = canvases.lfx?.getContext("2d");
  if (!doc || !world || !fx || !lfx || !screen) return;
  const scene = new FlightScene(
    { world, fx, lfx, fxGlow: canvases.fxGlow } satisfies FlightLayerContexts,
    untrack(() => activeDoc) ?? doc,
    RENDER_WIDTH,
    untrack(() => staged),
    untrack(() => light),
    untrack(() => tuning),
    untrack(() => planetAppearance),
    untrack(() => experiment),
  );
  let cssWidth = screen.getBoundingClientRect().width;
  const resize = new ResizeObserver(([entry]) => {
    cssWidth = entry.contentRect.width;
  });
  resize.observe(screen);
  scene.backgroundMode = backgroundMode;
  background = scene.background;
  // The constructor already flew the opening burn in the opening view and the
  // chosen targets, so the first frame only seeks.
  let drawn = {
    burn: burn as string,
    tick: -1,
    view: view as string,
    targets: untrack(() => staged) as string,
    light: untrack(() => light),
    tuning: untrack(() => JSON.stringify(tuning ?? {})),
    planet: untrack(() => stagingKey),
    appearance: untrack(() => planetAppearance),
    star: "",
    experiment: untrack(() => experiment),
  };
  const releaseMaterials = !doc.planet
    ? scene.loadPracticeMaterials(() => {
        drawn.tick = -1;
      })
    : undefined;
  let previous = performance.now(),
    accumulator = 0,
    raf = 0;
  function frame(now: number) {
    if (playing) {
      accumulator += Math.min((now - previous) / 1000, 0.1);
      const steps = Math.floor(accumulator * TICK_RATE);
      accumulator -= steps / TICK_RATE;
      tick = Math.min(TOTAL_TICKS, tick + steps);
      if (tick === TOTAL_TICKS) playing = false;
    } else accumulator = 0;
    previous = now;
    if (scene.configureViewport(cssWidth, $settings.speedCamera))
      drawn.tick = -1;
    const shownLight = light;
    const tuned = JSON.stringify(tuning ?? {});
    const targets = staged;
    // Force a fresh readout even if a corrected override matches the last valid scene.
    if (!activeDoc) drawn.tick = -1;
    if (
      activeDoc &&
      (drawn.experiment !== experiment ||
        drawn.burn !== burn ||
        drawn.tick !== tick ||
        drawn.view !== view ||
        drawn.targets !== targets ||
        drawn.light !== shownLight ||
        drawn.tuning !== tuned ||
        drawn.planet !== stagingKey ||
        drawn.appearance !== planetAppearance ||
        drawn.star !== JSON.stringify(starAppearance))
    ) {
      if (drawn.experiment !== experiment) scene.setExperiment(experiment);
      if (drawn.tuning !== tuned) scene.setTuning(tuning);
      if (drawn.light !== shownLight) scene.setLight(shownLight);
      if (drawn.targets !== targets || drawn.planet !== stagingKey)
        scene.configure(activeDoc, targets);
      if (drawn.star !== JSON.stringify(starAppearance))
        scene.setStarAppearance(starAppearance);
      if (drawn.appearance !== planetAppearance)
        scene.setPlanetAppearance(planetAppearance);
      if (drawn.view !== view) scene.restart(burn, view);
      scene.seek(burn, tick, Infinity);
      onTargetHull?.(scene.targetHull(0));
      onFission?.(scene.fission);
      const centre = scene.skyCamera;
      skyX = centre.x;
      skyY = centre.y;
      background = scene.background;
      rendered = true;
      drawnTick = tick;
      drawnView = view;
      drawnBurn = burn;
      drawn = {
        burn,
        tick,
        view,
        targets,
        light: shownLight,
        tuning: tuned,
        planet: stagingKey,
        appearance: planetAppearance,
        star: JSON.stringify(starAppearance),
        experiment,
      };
      lost = scene.lost;
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    resize.disconnect();
    releaseMaterials?.();
  };
});
/** Pause on a particular simulation tick for a study comparison. */
export function inspectTick(at: number) {
  playing = false;
  tick = Math.max(0, Math.min(TOTAL_TICKS, Math.round(at)));
}
</script>

{#if doc}
  <figure
    class="host"
    data-rendered={rendered}
    data-drawn-tick={drawnTick}
    data-drawn-view={drawnView}
    data-drawn-burn={drawnBurn}
    data-burn={burn}
    data-playing={playing}
    data-tick={tick}
    data-star-color={starAppearance?.color}
    data-planet={activeDoc?.planet?.reference}
    data-planet-appearance={planetAppearance?.label}
    data-study-light={light ? "true" : undefined}
    aria-label={label}
  >
    <div class="screen" bind:this={screen}>
      <div class="slot scene">
        <GameField
          {background}
          cameraX={skyX}
          cameraY={skyY}
          width={RENDER_WIDTH}
          bind:canvases
          label="The game’s layers at the current time"
          visibility={layers}
        />
        <div class="scene-header">
          <div class="view">
            <SegmentedControl
              label="View"
              options={viewOptions}
              bind:value={
                () => VIEW_LABELS[view],
                (v) => {
  view =
    (Object.keys(VIEW_LABELS) as FlightView[]).find(
      (id) => VIEW_LABELS[id] === v,
    ) ?? view;
}
              }
            />
          </div>
          {#if screenReadout}
            <div class="screen-readout">{@render screenReadout()}</div>
          {/if}
          {#if sceneSummary || measurements}
            <div class="study-light">
              {#if sceneSummary}
                <p>{sceneSummary}</p>
              {/if}
              {#if measurements}
                <p>{measurements}</p>
              {/if}
            </div>
          {/if}
        </div>
        {#if activeParsed && !activeParsed.success}
          <p class="lost" role="alert">
            Invalid scene staging:
            {activeParsed.error.issues.map((issue) => issue.message).join("; ")}
          </p>
        {/if}
        {#if lost}
          <p class="lost" role="status">
            Ship lost at {lost.seconds.toFixed(2)} s{lost.cause
              ? ` · ${lost.cause}`
              : ""}
          </p>
        {/if}
      </div>
      <div class="slot controls">
        {#if !fixedBurn}
          <div class="burns"><BurnRow bind:burn {tick} /></div>
        {/if}
        <div class="time">
          <button
            type="button"
            class="btn"
            onclick={() => {
              if (!playing && tick === TOTAL_TICKS) tick = 0;
              playing = !playing;
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <div class="slider">
            <RingSlider
              compact
              label="Time"
              unit="s"
              digits={2}
              min={0}
              max={SECONDS}
              step={1 / TICK_RATE}
              bind:value={
                () => tick / TICK_RATE,
                (v) => {
  playing = false;
  tick = Math.round(v * TICK_RATE);
}
              }
            />
          </div>
          <span class="readout">{(tick / TICK_RATE).toFixed(2)} s</span>
        </div>
      </div>
    </div>

    {#if pane && paneDoc}
      <SideSheet>
        <div class="value">{@render pane(paneDoc)}</div>
      </SideSheet>
    {/if}
  </figure>
{:else}
  <figure class="host failed" aria-label={label}>
    <div class="issues" role="alert">
      <p>The flight scene document is not valid.</p>
      <ul>
        {#each issues as issue}
          <li>
            <code>{issue.path.join(".") || "(document)"}</code> {issue.message}
          </li>
        {/each}
      </ul>
    </div>
  </figure>
{/if}

<style>
.host {
  position: relative;
  container-type: size;
  margin: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--color-elev-1);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}
.failed {
  display: grid;
  place-items: center;
}
.issues {
  max-width: 60ch;
  padding: var(--spacing-lg);
  color: var(--color-caution-tape);
  font-size: 13px;
}
.issues p {
  margin: 0 0 var(--spacing-sm);
}
.issues ul {
  margin: 0;
  padding-left: var(--spacing-lg);
}
.screen {
  position: absolute;
  inset: 0;
  width: min(100%, 160cqh);
  height: min(100%, 62.5cqw);
  margin: auto;
}
.slot {
  position: absolute;
  box-sizing: border-box;
}
.slot :global(.flight-layers) {
  width: 100%;
  height: 100%;
}
.slot :global(canvas) {
  width: 100%;
  height: 100%;
}
.scene-header {
  position: absolute;
  inset: 16px 80px auto 16px;
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  pointer-events: none;
}
.screen-readout {
  grid-column: 1;
  pointer-events: auto;
}
.view,
.study-light {
  pointer-events: auto;
}
.study-light p {
  margin: 0;
}
.study-light {
  grid-column: 2;
  grid-row: 1;
  justify-self: end;
  max-width: min(100%, 62ch);
  box-sizing: border-box;
  white-space: pre-line;
  overflow-wrap: anywhere;
  user-select: text;
  margin: 0;
  padding: 8px 12px;
  background: rgb(0 0 0 / 65%);
  color: var(--color-text-muted);
  font-size: 13px;
}
.lost {
  position: absolute;
  left: 32px;
  bottom: 124px;
  margin: 0;
  color: var(--color-caution-tape);
  font-size: 13px;
}
.scene {
  inset: 0;
}
/* Floats over the scene's lower edge. */
.controls {
  left: 32px;
  right: 32px;
  bottom: 32px;
  display: flex;
  align-items: center;
  gap: 32px;
  padding: 12px 16px;
  background: rgb(0 0 0 / 65%);
}
@container (max-height: 600px) {
  .controls {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
}
.burns,
.time {
  flex: 1;
  min-width: 0;
}
.time {
  display: flex;
  align-items: center;
  gap: 24px;
}
.slider {
  flex: 1;
}
.readout {
  width: 56px;
  text-align: right;
  color: var(--color-text-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.value {
  display: grid;
  gap: var(--spacing-md);
  padding: var(--spacing-lg);
}
.value :global(p) {
  margin: 0;
}
.value > :global(*) {
  min-width: 0;
}
</style>
