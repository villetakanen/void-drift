<script lang="ts">
import { drawStar, drawSunFields, type Star, Vec2 } from "@void-drift/core";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import {
  BUILD_FLIGHT_SCALE,
  drawBuild,
  type FlightLayerCanvases,
  type FlightLayerId,
  presentFlightFx,
  starterLoadout,
} from "@void-drift/mode-a";
import GameField from "../../GameField.svelte";
import {
  drawDebrisLfx,
  drawDebrisWorld,
  drawWhiteDwarfFx,
  drawWhiteDwarfLfx,
  drawWhiteDwarfWorld,
  WHITE_DWARF_CONCEPTS,
  type WhiteDwarfConcept,
} from "./white-dwarf-painter";
import {
  createDebrisBelt,
  type DebrisDensity,
  G7_REFERENCE,
  SIRIUS_B_T,
  WHITE_DWARF_PRESETS,
  whiteDwarfProfile,
} from "./white-dwarf-profile";
import "@void-drift/design-system/styles/buttons.css";

let _props: { "client:load"?: boolean } = $props();

const instanceId = $props.id();
const wasp = starterLoadout("wasp");

const LAYOUT_OPTIONS = ["vs G7", "All three"] as const;
const CONCEPT_OPTIONS = WHITE_DWARF_CONCEPTS.map((entry) => entry.label);
const ZOOM_OPTIONS = ["1×", "2×", "4×"] as const;
const DEBRIS_OPTIONS = ["Off", "Sparse", "Dense"] as const;

const ZOOM_SCALE: Record<(typeof ZOOM_OPTIONS)[number], number> = {
  "1×": 0.5,
  "2×": 1.0,
  "4×": 2.0,
};

let layout = $state<(typeof LAYOUT_OPTIONS)[number]>("vs G7");
let conceptLabel = $state<string>(CONCEPT_OPTIONS[0]);
let zoomLabel = $state<(typeof ZOOM_OPTIONS)[number]>("2×");
let debrisLabel = $state<(typeof DEBRIS_OPTIONS)[number]>("Sparse");
let rangeT = $state<number>(SIRIUS_B_T);
let showHud = $state(false);
let playing = $state(true);
let visibility = $state<Record<FlightLayerId, boolean>>({
  world: true,
  fx: true,
  lfx: true,
});

let stageWidth = $state(1056);
let stageHeight = $state(480);
let canvases = $state<FlightLayerCanvases>({});

let timeSec = 0;

const concept = $derived<WhiteDwarfConcept>(
  WHITE_DWARF_CONCEPTS.find((entry) => entry.label === conceptLabel)?.id ??
    "glare",
);
const pixelsPerUnit = $derived(ZOOM_SCALE[zoomLabel]);
const debrisDensity = $derived<DebrisDensity>(
  debrisLabel.toLowerCase() as DebrisDensity,
);
const profile = $derived(whiteDwarfProfile(rangeT));
const shards = $derived(createDebrisBelt(debrisDensity, profile.radius));

const stageBodies = $derived(
  layout === "vs G7"
    ? [
        {
          kind: "g7" as const,
          centerPct: 25,
          label: `G7 Sun · ${G7_REFERENCE.radius} u`,
        },
        {
          kind: "wd" as const,
          concept,
          centerPct: 75,
          label: `${conceptLabel} · ${profile.label} · ${profile.radius.toFixed(1)} u`,
        },
      ]
    : WHITE_DWARF_CONCEPTS.map((entry, index) => ({
        kind: "wd" as const,
        concept: entry.id,
        centerPct: ((index + 0.5) / WHITE_DWARF_CONCEPTS.length) * 100,
        label: entry.label,
      })),
);

function makeHudStar(
  x: number,
  radius: number,
  mass: number,
  influenceRadius: number,
  designation: string,
): Star {
  return {
    pos: new Vec2(x, 0),
    radius,
    influenceRadius,
    mass,
    color: "#ffffff",
    glowColor: "#ffffff",
    type: "G",
    powerMultiplier: 1,
    burnMultiplier: 1,
    pulseSpeed: 1,
    designation,
  };
}

function resizeCanvas(
  canvas: HTMLCanvasElement,
  pixelWidth: number,
  pixelHeight: number,
): void {
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
}

function drawFrame(): void {
  const worldCanvas = canvases.world;
  const fxCanvas = canvases.fx;
  const lfxCanvas = canvases.lfx;
  if (!worldCanvas || !fxCanvas || !lfxCanvas) return;

  const worldCtx = worldCanvas.getContext("2d");
  const fxCtx = fxCanvas.getContext("2d");
  const lfxCtx = lfxCanvas.getContext("2d");
  if (!worldCtx || !fxCtx || !lfxCtx) return;

  const width = Math.max(1, stageWidth);
  const height = Math.max(1, stageHeight);
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const pixelWidth = Math.max(1, Math.round(width * dpr));
  const pixelHeight = Math.max(1, Math.round(height * dpr));

  resizeCanvas(worldCanvas, pixelWidth, pixelHeight);
  resizeCanvas(fxCanvas, pixelWidth, pixelHeight);
  resizeCanvas(lfxCanvas, pixelWidth, pixelHeight);

  // Clear all layers to transparent so Distant sky remains visible beneath World.
  for (const ctx of [worldCtx, fxCtx, lfxCtx]) {
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    ctx.restore();
  }

  const timeMs = timeSec * 1000;
  const userUnitsPerCssPixel = 1 / pixelsPerUnit;

  const drawInPanel = (
    ctx: CanvasRenderingContext2D,
    panelLeft: number,
    panelWidth: number,
    paint: () => void,
  ) => {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(panelLeft, 0, panelWidth, height);
    ctx.clip();
    ctx.translate(panelLeft + panelWidth / 2, height / 2);
    ctx.scale(pixelsPerUnit, pixelsPerUnit);
    paint();
    ctx.restore();
  };

  const panelCount = layout === "vs G7" ? 2 : WHITE_DWARF_CONCEPTS.length;
  const panelWidth = width / panelCount;

  if (layout === "vs G7") {
    // Left panel: G7 Sun (production yellow-family artwork) + Wasp (~110 u from star centre).
    drawInPanel(worldCtx, 0, panelWidth, () => {
      drawStar(worldCtx, {
        x: 0,
        y: 0,
        radius: G7_REFERENCE.radius,
        color: "#ffaa00",
        glowColor: "#ffaa00",
        time: timeMs,
        appearance: "yellow-family",
      });
      drawBuild(worldCtx, wasp, -88, 66, -0.75, BUILD_FLIGHT_SCALE);
      if (showHud) {
        drawSunFields(
          worldCtx,
          makeHudStar(
            0,
            G7_REFERENCE.radius,
            G7_REFERENCE.mass,
            G7_REFERENCE.gravityReach,
            G7_REFERENCE.denomination,
          ),
          { collecting: false, damaging: false },
          width,
          {
            hazard: G7_REFERENCE.hazardReach,
            gravity: G7_REFERENCE.gravityReach,
            collection: G7_REFERENCE.collectionReach,
          },
          userUnitsPerCssPixel,
        );
      }
    });

    // Right panel: selected white dwarf + Keplerian debris + Wasp (~110 u from star centre).
    drawInPanel(worldCtx, panelWidth, panelWidth, () => {
      drawDebrisWorld(worldCtx, shards, 0, 0, timeSec, profile.palette);
      drawWhiteDwarfWorld(worldCtx, {
        x: 0,
        y: 0,
        radius: profile.radius,
        palette: profile.palette,
        concept,
        timeSec,
      });
      drawBuild(worldCtx, wasp, 88, 66, -2.4, BUILD_FLIGHT_SCALE);
      if (showHud) {
        drawSunFields(
          worldCtx,
          makeHudStar(
            0,
            profile.radius,
            profile.mass,
            profile.gravityReach,
            `${profile.denomination} (prov.)`,
          ),
          { collecting: false, damaging: false },
          width,
          {
            hazard: profile.hazardReach,
            gravity: profile.gravityReach,
            collection: profile.collectionReach,
          },
          userUnitsPerCssPixel,
        );
      }
    });

    drawInPanel(fxCtx, panelWidth, panelWidth, () => {
      drawWhiteDwarfFx(fxCtx, {
        x: 0,
        y: 0,
        radius: profile.radius,
        palette: profile.palette,
        concept,
        timeSec,
      });
    });

    drawInPanel(lfxCtx, panelWidth, panelWidth, () => {
      drawDebrisLfx(lfxCtx, shards, 0, 0, timeSec, profile.palette);
      drawWhiteDwarfLfx(lfxCtx, {
        x: 0,
        y: 0,
        radius: profile.radius,
        palette: profile.palette,
        concept,
        timeSec,
      });
    });
  } else {
    WHITE_DWARF_CONCEPTS.forEach((entry, index) => {
      const panelLeft = index * panelWidth;

      drawInPanel(worldCtx, panelLeft, panelWidth, () => {
        drawDebrisWorld(worldCtx, shards, 0, 0, timeSec, profile.palette);
        drawWhiteDwarfWorld(worldCtx, {
          x: 0,
          y: 0,
          radius: profile.radius,
          palette: profile.palette,
          concept: entry.id,
          timeSec,
        });
        drawBuild(worldCtx, wasp, 66, 88, -2.55, BUILD_FLIGHT_SCALE);
        if (showHud) {
          drawSunFields(
            worldCtx,
            makeHudStar(
              0,
              profile.radius,
              profile.mass,
              profile.gravityReach,
              `${profile.denomination} (prov.)`,
            ),
            { collecting: false, damaging: false },
            width,
            {
              hazard: profile.hazardReach,
              gravity: profile.gravityReach,
              collection: profile.collectionReach,
            },
            userUnitsPerCssPixel,
          );
        }
      });

      drawInPanel(fxCtx, panelLeft, panelWidth, () => {
        drawWhiteDwarfFx(fxCtx, {
          x: 0,
          y: 0,
          radius: profile.radius,
          palette: profile.palette,
          concept: entry.id,
          timeSec,
        });
      });

      drawInPanel(lfxCtx, panelLeft, panelWidth, () => {
        drawDebrisLfx(lfxCtx, shards, 0, 0, timeSec, profile.palette);
        drawWhiteDwarfLfx(lfxCtx, {
          x: 0,
          y: 0,
          radius: profile.radius,
          palette: profile.palette,
          concept: entry.id,
          timeSec,
        });
      });
    });
  }

  // Subtle vertical dividers between equal-scale viewport panels.
  worldCtx.save();
  worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  worldCtx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  worldCtx.lineWidth = 1;
  for (let i = 1; i < panelCount; i++) {
    const x = Math.round(i * panelWidth) + 0.5;
    worldCtx.beginPath();
    worldCtx.moveTo(x, 0);
    worldCtx.lineTo(x, height);
    worldCtx.stroke();
  }
  worldCtx.restore();

  // Always update derived CSS glow canvas from the FX layer.
  presentFlightFx(fxCanvas, canvases.fxGlow);
}

$effect(() => {
  // Track reactive parameters so paused views still redraw immediately.
  void layout;
  void concept;
  void pixelsPerUnit;
  void shards;
  void profile;
  void showHud;
  void visibility.world;
  void visibility.fx;
  void visibility.lfx;
  void stageWidth;
  void stageHeight;
  void canvases.world;
  void canvases.fx;
  void canvases.lfx;
  void canvases.fxGlow;

  drawFrame();

  if (!playing) return;

  let rafId = 0;
  let lastTimestamp = 0;
  let active = true;

  const tick = (now: number) => {
    if (!active) return;
    if (lastTimestamp > 0) {
      timeSec += Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
    }
    lastTimestamp = now;
    drawFrame();
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    active = false;
    cancelAnimationFrame(rafId);
  };
});

function isPresetActive(presetT: number): boolean {
  return Math.abs(rangeT - presetT) < 0.005;
}
</script>

<figure class="study-instrument" data-specimen>
  <div class="controls-bar">
    <div class="control-group">
      <span class="control-label">Layout</span>
      <SegmentedControl
        label="Layout"
        options={[...LAYOUT_OPTIONS]}
        bind:value={layout}
      />
    </div>

    <div class="control-group">
      <span class="control-label">Concept</span>
      <SegmentedControl
        label="White dwarf concept"
        options={CONCEPT_OPTIONS}
        disabledOptions={layout === "All three" ? CONCEPT_OPTIONS : []}
        bind:value={conceptLabel}
      />
    </div>

    <div class="control-group">
      <span class="control-label">Zoom</span>
      <SegmentedControl
        label="Zoom"
        options={[...ZOOM_OPTIONS]}
        bind:value={zoomLabel}
      />
    </div>

    <div class="control-group">
      <span class="control-label">Debris</span>
      <SegmentedControl
        label="Debris belt"
        options={[...DEBRIS_OPTIONS]}
        bind:value={debrisLabel}
      />
    </div>
  </div>

  <div class="controls-bar secondary">
    <div class="slider-group">
      <RingSlider
        label="D / DA range"
        min={0}
        max={1}
        step={0.05}
        digits={2}
        valueText={`${profile.label} (${profile.temperatureK.toLocaleString("en-US")} K)`}
        bind:value={rangeT}
      />
      <fieldset class="presets" aria-label="D/DA presets">
        {#each WHITE_DWARF_PRESETS as preset (preset.id)}
          <button
            type="button"
            class="btn preset-btn"
            class:btn-filled={isPresetActive(preset.t)}
            class:btn-ghost={!isPresetActive(preset.t)}
            onclick={() => {
              rangeT = preset.t;
            }}
          >
            {preset.label}
          </button>
        {/each}
      </fieldset>
    </div>

    <div class="toggle-group">
      <button
        type="button"
        class="btn btn-ghost play-btn"
        onclick={() => {
          playing = !playing;
        }}
      >
        {playing ? "Pause" : "Play"}
      </button>

      <label class="switch-row" for={`${instanceId}-hud`}>
        <span>Field HUD</span>
        <Switch id={`${instanceId}-hud`} bind:checked={showHud} />
      </label>

      {#each ["world", "fx", "lfx"] as layer (layer)}
        <label class="switch-row compact-switch" for={`${instanceId}-${layer}`}>
          <span>{layer.toUpperCase()}</span>
          <Switch
            id={`${instanceId}-${layer}`}
            bind:checked={visibility[layer as FlightLayerId]}
          />
        </label>
      {/each}
    </div>
  </div>

  <div
    class="stage"
    bind:clientWidth={stageWidth}
    bind:clientHeight={stageHeight}
  >
    <GameField
      bind:canvases
      label="White dwarf flight-scale look and feel comparison"
      background={{ kind: "production", source: { kind: "practice" } }}
      {visibility}
      width={stageHeight ? (stageWidth / stageHeight) * 1080 : 1920}
    />

    <div class="stage-labels" aria-hidden="true">
      {#each stageBodies as body (body.label)}
        <span class="stage-label" style={`left: ${body.centerPct}%`}>
          {body.label}
        </span>
      {/each}
    </div>

    <div class="stage-scale" aria-hidden="true">
      {zoomLabel}
      · {pixelsPerUnit.toFixed(1)} px/u · {debrisDensity} debris
    </div>
  </div>

  <div class="readout-strip">
    <table>
      <thead>
        <tr>
          <th scope="col">Star</th>
          <th scope="col">Denomination</th>
          <th scope="col">Radius</th>
          <th scope="col">Mass</th>
          <th scope="col">Gravity reach</th>
          <th scope="col">Surface pull</th>
          <th scope="col">Hazard / Collection</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">G7 Sun (ref.)</th>
          <td>{G7_REFERENCE.denomination} · ~5800 K</td>
          <td>{G7_REFERENCE.radius.toFixed(1)} u</td>
          <td>{Math.round(G7_REFERENCE.mass)}</td>
          <td>{G7_REFERENCE.gravityReach.toFixed(0)} u</td>
          <td>{Math.round(G7_REFERENCE.surfacePull)} u/s²</td>
          <td>
            {G7_REFERENCE.hazardReach.toFixed(0)}
            u / {G7_REFERENCE.collectionReach.toFixed(0)} u
          </td>
        </tr>
        <tr>
          <th scope="row">Active D/DA</th>
          <td>{profile.label} · {profile.temperatureK} K</td>
          <td>{profile.radius.toFixed(1)} u</td>
          <td>{Math.round(profile.mass)}</td>
          <td>{profile.gravityReach.toFixed(0)} u</td>
          <td>{Math.round(profile.surfacePull)} u/s²</td>
          <td>
            {profile.hazardReach.toFixed(0)}
            u / {profile.collectionReach.toFixed(0)} u
          </td>
        </tr>
      </tbody>
    </table>
    <p class="readout-caption">
      White-dwarf radii, masses, debris belt geometry, and hazard/collection
      reaches are provisional study values, not tuned game rules.
    </p>
  </div>
</figure>

<style>
.study-instrument {
  margin: var(--spacing-md) 0 var(--spacing-lg);
  width: 100%;
  max-width: 1056px;
  display: grid;
  gap: var(--spacing-sm);
  font-family: var(--font-family-ui);
}

.controls-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--spacing-md);
  padding: var(--spacing-sm) var(--spacing-md);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
}

.controls-bar.secondary {
  align-items: center;
  justify-content: space-between;
}

.control-group {
  display: grid;
  gap: var(--spacing-xs);
}

.control-label {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}

.slider-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-md);
  flex: 1 1 380px;
}

.slider-group > :global(.slider) {
  flex: 1 1 220px;
  min-width: 200px;
}

.presets {
  display: flex;
  gap: var(--spacing-xs);
  margin: 0;
  padding: 0;
  border: 0;
}

.preset-btn,
.play-btn {
  --_padding-x: var(--spacing-md);
  font-size: var(--font-size-caption);
  min-height: 36px;
}

.toggle-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-sm) var(--spacing-md);
}

.switch-row {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  cursor: pointer;
}

.stage {
  position: relative;
  width: 100%;
  height: 480px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  background: var(--color-void);
}

.stage :global(.flight-layers) {
  width: 100%;
  height: 100%;
}

.stage-labels {
  position: absolute;
  inset: 0 0 auto 0;
  height: 36px;
  pointer-events: none;
  z-index: var(--layer-hud);
}

.stage-label {
  position: absolute;
  top: var(--spacing-sm);
  transform: translateX(-50%);
  padding: 2px var(--spacing-sm);
  background: var(--color-glass);
  border: 1px solid var(--color-border-faint);
  color: var(--color-text);
  font-size: var(--font-size-caption);
  white-space: nowrap;
}

.stage-scale {
  position: absolute;
  right: var(--spacing-sm);
  bottom: var(--spacing-sm);
  padding: 2px var(--spacing-sm);
  background: var(--color-glass);
  border: 1px solid var(--color-border-faint);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  z-index: var(--layer-hud);
}

.readout-strip {
  padding: var(--spacing-sm) var(--spacing-md);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
  font-variant-numeric: tabular-nums;
}

.readout-strip table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-caption);
}

.readout-strip th,
.readout-strip td {
  padding: var(--spacing-xs) var(--spacing-sm);
  text-align: left;
  border-bottom: 1px solid var(--color-border-faint);
}

.readout-strip thead th {
  color: var(--color-text-muted);
  font-weight: var(--font-weight-medium);
}

.readout-strip tbody th {
  color: var(--color-text);
  font-weight: var(--font-weight-bold);
}

.readout-caption {
  margin: var(--spacing-xs) 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
</style>
