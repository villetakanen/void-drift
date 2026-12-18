<script lang="ts">
import {
  drawSunFields,
  type Star,
  Vec2,
  yellowStarPalette,
} from "@void-drift/core";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetList, {
  type SideSheetListEntry,
} from "@void-drift/design-system/SideSheetList.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggleRail from "@void-drift/design-system/ToolToggleRail.svelte";
import type { ToolRailItem } from "@void-drift/design-system/tool-rail";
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
  DEFAULT_OPTICAL_LAYERS,
  drawComposedWhiteDwarfFx,
  drawComposedWhiteDwarfLfx,
  drawComposedWhiteDwarfWorld,
  OPTICAL_LAYERS,
  type OpticalLayerFlags,
  type OpticalLayerId,
  type WavefrontDirection,
} from "./white-dwarf-optical-layers";
import {
  drawDebrisLfx,
  drawDebrisWorld,
  drawYellowStarFx,
  drawYellowStarLfx,
  drawYellowStarWorld,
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

type LayoutMode = "vs-g7" | "solo";
type OverlayToggleId = "hud" | "world" | "fx" | "lfx";

const instanceId = $props.id();
const wasp = starterLoadout("wasp");
const g7Palette = yellowStarPalette(G7_REFERENCE.referenceRadius);
const g7SafeRingWidth = G7_REFERENCE.collectionReach - G7_REFERENCE.hazardReach;
const WAVEFRONT_LAYER_ID: OpticalLayerId = "wavefront-rings";

const LAYOUT_ITEMS: readonly ToolRailItem<LayoutMode>[] = [
  { id: "vs-g7", label: "1:1 vs G7 Sun" },
  { id: "solo", label: "Solo full-stage inspection" },
];

const OVERLAY_ITEMS: readonly ToolRailItem<OverlayToggleId>[] = [
  { id: "hud", label: "Field HUD rings" },
  { id: "world", label: "World layer" },
  { id: "fx", label: "FX layer" },
  { id: "lfx", label: "LFX layer" },
];

const OVERLAY_GLYPHS: Record<OverlayToggleId, string> = {
  hud: "HUD",
  world: "W",
  fx: "FX",
  lfx: "LFX",
};

const TOOLBAR_GROUPS = [
  { id: "layout" as const, label: "Inspector layout", items: LAYOUT_ITEMS },
  {
    id: "overlays" as const,
    label: "Overlays and layers",
    items: OVERLAY_ITEMS,
  },
];

const ZOOM_OPTIONS = ["1×", "2×", "4× (Limb)"] as const;
const DEBRIS_OPTIONS = ["Off", "Sparse", "Dense"] as const;
const WAVEFRONT_OPTIONS = ["Inward", "Outward"] as const;

const ZOOM_SCALE: Record<(typeof ZOOM_OPTIONS)[number], number> = {
  "1×": 0.5,
  "2×": 1.0,
  "4× (Limb)": 2.0,
};

const PRESET_ENTRIES: readonly SideSheetListEntry[] = WHITE_DWARF_PRESETS.map(
  (preset) => ({
    id: preset.id,
    label: preset.label,
    trailing: `${whiteDwarfProfile(preset.t).radius.toFixed(1)} u`,
  }),
);

let layout = $state<LayoutMode>("vs-g7");
let opticalLayers = $state<OpticalLayerFlags>({ ...DEFAULT_OPTICAL_LAYERS });
let wavefrontDirection = $state<WavefrontDirection>("inward");
let zoomLabel = $state<(typeof ZOOM_OPTIONS)[number]>("1×");
let debrisLabel = $state<(typeof DEBRIS_OPTIONS)[number]>("Off");
let rangeT = $state<number>(SIRIUS_B_T);
let showHud = $state(true);
let playing = $state(true);
let sheetOpen = $state(true);
let visibility = $state<Record<FlightLayerId, boolean>>({
  world: true,
  fx: true,
  lfx: true,
});

let haloScale = $state(1);
let hazardThicknessOverride = $state<number | null>(null);
let collectionThicknessOverride = $state<number | null>(null);
let gravityReachMultiplier = $state(1);

let stageWidth = $state(1056);
let stageHeight = $state(720);
let canvases = $state<FlightLayerCanvases>({});

let timeSec = 0;

const activeLayerCount = $derived(
  OPTICAL_LAYERS.filter((entry) => opticalLayers[entry.id]).length,
);
const isDefaultLayers = $derived(
  OPTICAL_LAYERS.every(
    (entry) => opticalLayers[entry.id] === DEFAULT_OPTICAL_LAYERS[entry.id],
  ),
);
const pixelsPerUnit = $derived(ZOOM_SCALE[zoomLabel]);
const isLimbZoom = $derived(zoomLabel === "4× (Limb)");
const debrisDensity = $derived<DebrisDensity>(
  debrisLabel.toLowerCase() as DebrisDensity,
);
const profile = $derived(whiteDwarfProfile(rangeT));
const shards = $derived(createDebrisBelt(debrisDensity, profile.radius));

const baseHazardThickness = $derived(
  Math.round(profile.hazardReach - profile.radius),
);
const baseCollectionThickness = $derived(
  Math.round(profile.collectionReach - profile.radius),
);
const effectiveHazardThickness = $derived(
  hazardThicknessOverride ?? baseHazardThickness,
);
const effectiveCollectionThickness = $derived(
  collectionThicknessOverride ?? baseCollectionThickness,
);
const effectiveHazardReach = $derived(
  profile.radius + effectiveHazardThickness,
);
const effectiveCollectionReach = $derived(
  profile.radius + effectiveCollectionThickness,
);
const effectiveGravityReach = $derived(
  profile.radius +
    (profile.gravityReach - profile.radius) * gravityReachMultiplier,
);
const safeRingWidth = $derived(effectiveCollectionReach - effectiveHazardReach);
const hasZoneOverrides = $derived(
  haloScale !== 1 ||
    hazardThicknessOverride !== null ||
    collectionThicknessOverride !== null ||
    gravityReachMultiplier !== 1,
);

const pressedOverlays = $derived<OverlayToggleId[]>([
  ...(showHud ? (["hud"] as const) : []),
  ...(visibility.world ? (["world"] as const) : []),
  ...(visibility.fx ? (["fx"] as const) : []),
  ...(visibility.lfx ? (["lfx"] as const) : []),
]);

const selectedPresetIds = $derived<string[]>(
  WHITE_DWARF_PRESETS.filter(
    (preset) => Math.abs(rangeT - preset.t) < 0.005,
  ).map((preset) => preset.id),
);

const stageBodies = $derived(
  layout === "vs-g7"
    ? [
        {
          key: "g7",
          label: `G7 Sun · ${G7_REFERENCE.radius.toFixed(1)} u`,
        },
        {
          key: "wd",
          label: `${profile.label} · ${profile.radius.toFixed(1)} u · ${activeLayerCount}/7 layers`,
        },
      ]
    : [
        {
          key: "wd",
          label: `${profile.label} · ${profile.radius.toFixed(1)} u · ${activeLayerCount}/7 layers`,
        },
      ],
);

function toggleOverlay(id: OverlayToggleId, nextPressed: boolean): void {
  if (id === "hud") {
    showHud = nextPressed;
  } else {
    visibility[id] = nextPressed;
  }
}

function restoreDefaultLayers(): void {
  opticalLayers = { ...DEFAULT_OPTICAL_LAYERS };
}

function clearOpticalLayers(): void {
  const cleared = { ...opticalLayers };
  for (const entry of OPTICAL_LAYERS) {
    cleared[entry.id] = false;
  }
  opticalLayers = cleared;
}

function resetZones(): void {
  haloScale = 1;
  hazardThicknessOverride = null;
  collectionThicknessOverride = null;
  gravityReachMultiplier = 1;
}

function formatSafeBand(width: number): string {
  const rounded = Math.round(width);
  if (rounded < 0) return `Overlap (−${Math.abs(rounded)} u)`;
  if (rounded === 0) return "0 u";
  return `+${rounded} u`;
}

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

function waspPlacement(
  radius: number,
  side: "left" | "right",
  limbFocus: boolean,
): { x: number; y: number; rotation: number } {
  if (limbFocus) {
    return side === "left"
      ? { x: -radius - 42, y: 22, rotation: -0.75 }
      : { x: radius + 42, y: 22, rotation: -2.4 };
  }
  const angle = side === "left" ? 2.45 : 0.68;
  const dist = radius + 42;
  return {
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    rotation: side === "left" ? -0.75 : -2.4,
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

  const userUnitsPerCssPixel = 1 / pixelsPerUnit;

  const drawInPanel = (
    ctx: CanvasRenderingContext2D,
    panelLeft: number,
    panelWidth: number,
    focusX: number,
    paint: () => void,
  ) => {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(panelLeft, 0, panelWidth, height);
    ctx.clip();
    ctx.translate(panelLeft + panelWidth / 2, height / 2);
    ctx.scale(pixelsPerUnit, pixelsPerUnit);
    ctx.translate(-focusX, 0);
    paint();
    ctx.restore();
  };

  const drawWhiteDwarfPanel = (panelLeft: number, panelWidth: number) => {
    const wdFocusX = isLimbZoom ? profile.radius + 20 : 0;
    const wdWasp = waspPlacement(profile.radius, "right", isLimbZoom);
    const wdOptions = {
      x: 0,
      y: 0,
      radius: profile.radius,
      palette: profile.palette,
      timeSec,
      layers: opticalLayers,
      wavefrontDirection,
      haloScale,
      hazardReach: effectiveHazardReach,
      collectionReach: effectiveCollectionReach,
    };

    drawInPanel(worldCtx, panelLeft, panelWidth, wdFocusX, () => {
      drawDebrisWorld(worldCtx, shards, 0, 0, timeSec, profile.palette);
      drawComposedWhiteDwarfWorld(worldCtx, wdOptions);
      drawBuild(
        worldCtx,
        wasp,
        wdWasp.x,
        wdWasp.y,
        wdWasp.rotation,
        BUILD_FLIGHT_SCALE,
      );
      if (showHud) {
        drawSunFields(
          worldCtx,
          makeHudStar(
            0,
            profile.radius,
            profile.mass,
            effectiveGravityReach,
            `${profile.denomination} (prov.)`,
          ),
          { collecting: false, damaging: false },
          width,
          {
            hazard: effectiveHazardReach,
            gravity: effectiveGravityReach,
            collection: effectiveCollectionReach,
          },
          userUnitsPerCssPixel,
        );
      }
    });

    drawInPanel(fxCtx, panelLeft, panelWidth, wdFocusX, () => {
      drawComposedWhiteDwarfFx(fxCtx, wdOptions);
    });

    drawInPanel(lfxCtx, panelLeft, panelWidth, wdFocusX, () => {
      drawDebrisLfx(lfxCtx, shards, 0, 0, timeSec, profile.palette);
      drawComposedWhiteDwarfLfx(lfxCtx, wdOptions);
    });
  };

  if (layout === "vs-g7") {
    const panelWidth = width / 2;
    const g7FocusX = isLimbZoom ? -G7_REFERENCE.radius - 20 : 0;
    const g7Wasp = waspPlacement(G7_REFERENCE.radius, "left", isLimbZoom);
    const g7Options = {
      x: 0,
      y: 0,
      radius: G7_REFERENCE.radius,
      palette: g7Palette,
      timeSec,
    };

    // Left panel: true split-layer G7 Sun (World + FX + LFX) + Wasp.
    drawInPanel(worldCtx, 0, panelWidth, g7FocusX, () => {
      drawYellowStarWorld(worldCtx, g7Options);
      drawBuild(
        worldCtx,
        wasp,
        g7Wasp.x,
        g7Wasp.y,
        g7Wasp.rotation,
        BUILD_FLIGHT_SCALE,
      );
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

    drawInPanel(fxCtx, 0, panelWidth, g7FocusX, () => {
      drawYellowStarFx(fxCtx, g7Options);
    });

    drawInPanel(lfxCtx, 0, panelWidth, g7FocusX, () => {
      drawYellowStarLfx(lfxCtx, g7Options);
    });

    // Right panel: selected white dwarf + Wasp outside the limb.
    drawWhiteDwarfPanel(panelWidth, panelWidth);

    // Subtle vertical divider between equal-scale viewport panels.
    worldCtx.save();
    worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    worldCtx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    worldCtx.lineWidth = 1;
    const dividerX = Math.round(panelWidth) + 0.5;
    worldCtx.beginPath();
    worldCtx.moveTo(dividerX, 0);
    worldCtx.lineTo(dividerX, height);
    worldCtx.stroke();
    worldCtx.restore();
  } else {
    drawWhiteDwarfPanel(0, width);
  }

  // Always update derived CSS glow canvas from the FX layer.
  presentFlightFx(fxCanvas, canvases.fxGlow);
}

$effect(() => {
  // Track reactive parameters so paused views still redraw immediately.
  void layout;
  for (const entry of OPTICAL_LAYERS) void opticalLayers[entry.id];
  void wavefrontDirection;
  void pixelsPerUnit;
  void isLimbZoom;
  void shards;
  void profile;
  void haloScale;
  void effectiveHazardReach;
  void effectiveCollectionReach;
  void effectiveGravityReach;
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
</script>

<figure
  class="workbench"
  data-specimen
  aria-label="White dwarf solar inspector workbench"
>
  <Toolbar label="Workbench tools" groups={TOOLBAR_GROUPS}>
    {#snippet group(entry)}
      {#if entry.id === "layout"}
        <ToolRail
          items={entry.items}
          label={entry.label}
          value={layout}
          onActivate={(id) => {
            layout = id;
          }}
        >
          {#snippet icon(item)}
            {#if item.id === "vs-g7"}
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <rect x="2" y="3" width="12" height="10" />
                <line x1="8" y1="3" x2="8" y2="13" />
              </svg>
            {:else}
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <rect x="2" y="3" width="12" height="10" />
              </svg>
            {/if}
          {/snippet}
        </ToolRail>
      {:else}
        <ToolToggleRail
          items={entry.items}
          label={entry.label}
          pressed={pressedOverlays}
          onToggle={toggleOverlay}
        >
          {#snippet icon(item)}
            <span class="rail-glyph" aria-hidden="true">
              {OVERLAY_GLYPHS[item.id]}
            </span>
          {/snippet}
        </ToolToggleRail>
      {/if}
    {/snippet}
  </Toolbar>

  <div
    class="stage"
    bind:clientWidth={stageWidth}
    bind:clientHeight={stageHeight}
  >
    <GameField
      bind:canvases
      label="White dwarf solar inspector"
      background={{ kind: "production", source: { kind: "practice" } }}
      {visibility}
      width={stageHeight ? (stageWidth / stageHeight) * 1080 : 1920}
    />

    <div class="views">
      <SegmentedControl
        label="Zoom"
        options={[...ZOOM_OPTIONS]}
        bind:value={zoomLabel}
      />
    </div>

    <div
      class="stage-labels"
      style={`--_panels: ${stageBodies.length}`}
      aria-hidden="true"
    >
      {#each stageBodies as body (body.key)}
        <span class="stage-label">{body.label}</span>
      {/each}
    </div>

    <div class="controls">
      <button
        type="button"
        class="btn btn-filled"
        onclick={() => {
          playing = !playing;
        }}
      >
        {playing ? "Pause" : "Play"}
      </button>

      <RingSlider
        label="D / DA range"
        min={0}
        max={1}
        step={0.05}
        digits={2}
        valueText={`${profile.label} · ${profile.temperatureK.toLocaleString("en-US")} K`}
        bind:value={rangeT}
      />

      <span class="scale-status">
        {zoomLabel}
        · {pixelsPerUnit.toFixed(1)} px/u
      </span>
    </div>
  </div>

  <SideSheet
    title="Solar inspector"
    label="Solar inspector controls"
    bind:open={sheetOpen}
  >
    <SideSheetSection title="D / DA presets" titleId={`${instanceId}-presets`}>
      <SideSheetList
        labelledby={`${instanceId}-presets`}
        entries={PRESET_ENTRIES}
        selectedIds={selectedPresetIds}
        onactivate={(id) => {
          const match = WHITE_DWARF_PRESETS.find((preset) => preset.id === id);
          if (match) rangeT = match.t;
        }}
      />
    </SideSheetSection>

    <SideSheetSection title="Halo & zones">
      {#snippet meta()}
        <ToolButton
          label="Reset"
          disabled={!hasZoneOverrides}
          onActivate={resetZones}
        >
          Reset
        </ToolButton>
      {/snippet}

      <RingSlider
        label="Halo scale"
        min={0.5}
        max={2.0}
        step={0.05}
        digits={2}
        unit="×"
        bind:value={haloScale}
      />

      <RingSlider
        label="Hazard depth"
        min={10}
        max={280}
        step={5}
        digits={0}
        unit="u"
        bind:value={
          () => effectiveHazardThickness,
          (v) => {
  hazardThicknessOverride = v;
}
        }
      />

      <RingSlider
        label="Charging depth"
        min={10}
        max={360}
        step={5}
        digits={0}
        unit="u"
        bind:value={
          () => effectiveCollectionThickness,
          (v) => {
  collectionThicknessOverride = v;
}
        }
      />

      <RingSlider
        label="Gravity reach"
        min={0.7}
        max={1.6}
        step={0.05}
        digits={2}
        unit="×"
        bind:value={gravityReachMultiplier}
      />
    </SideSheetSection>

    <details class="settled-defaults">
      <summary class="settled-summary">
        <span class="settled-heading">
          <span class="settled-chevron" aria-hidden="true"></span>
          <span>Optical layers · 1–5</span>
        </span>
        <span class="layer-count">{activeLayerCount}/7</span>
      </summary>

      <div class="settled-body">
        <div class="layer-meta">
          <ToolButton
            label="Default"
            disabled={isDefaultLayers}
            onActivate={restoreDefaultLayers}
          >
            Default
          </ToolButton>
          <ToolButton
            label="Clear"
            disabled={activeLayerCount === 0}
            onActivate={clearOpticalLayers}
          >
            Clear
          </ToolButton>
        </div>

        <div class="layer-list">
          {#each OPTICAL_LAYERS as entry (entry.id)}
            <div class="layer-row">
              <label class="layer-label" for={`${instanceId}-opt-${entry.id}`}>
                <span>{entry.label}</span>
                <span class="layer-passes">{entry.passes}</span>
              </label>
              <Switch
                id={`${instanceId}-opt-${entry.id}`}
                bind:checked={opticalLayers[entry.id]}
              />
            </div>

            {#if entry.id === WAVEFRONT_LAYER_ID &&
              opticalLayers[WAVEFRONT_LAYER_ID]}
              <div class="layer-subcontrol">
                <SegmentedControl
                  label="Wavefront direction"
                  options={[...WAVEFRONT_OPTIONS]}
                  stretch
                  bind:value={
                    () =>
                      wavefrontDirection === "outward" ? "Outward" : "Inward",
                    (next) => {
  wavefrontDirection = next === "Outward" ? "outward" : "inward";
}
                  }
                />
              </div>
            {/if}
          {/each}
        </div>
      </div>
    </details>

    <details class="settled-defaults">
      <summary class="settled-summary">
        <span class="settled-heading">
          <span class="settled-chevron" aria-hidden="true"></span>
          <span>Placeholder debris</span>
        </span>
        <span class="layer-count">{debrisLabel}</span>
      </summary>

      <div class="settled-body">
        <SegmentedControl
          label="Debris belt"
          options={[...DEBRIS_OPTIONS]}
          bind:value={debrisLabel}
          stretch
        />
      </div>
    </details>

    <SideSheetSection title="Telemetry">
      <div class="telemetry-head" aria-hidden="true">
        <span>Active D/DA</span>
        <span>G7 Sun (ref.)</span>
      </div>
      <dl class="telemetry">
        <div class="telemetry-row">
          <dt>Surface radius (ref.)</dt>
          <dd>
            {profile.radius.toFixed(1)}
            u ({profile.referenceRadius.toFixed(1)}
            u)
          </dd>
          <dd>
            {G7_REFERENCE.radius.toFixed(1)}
            u ({G7_REFERENCE.referenceRadius.toFixed(0)}
            u)
          </dd>
        </div>
        <div class="telemetry-row">
          <dt>Safe band (C − H)</dt>
          <dd>{formatSafeBand(safeRingWidth)}</dd>
          <dd>{formatSafeBand(g7SafeRingWidth)}</dd>
        </div>
        <div class="telemetry-row">
          <dt>Hazard / Charge</dt>
          <dd>
            {effectiveHazardReach.toFixed(0)}
            /
            {effectiveCollectionReach.toFixed(0)}
            u
          </dd>
          <dd>
            {G7_REFERENCE.hazardReach.toFixed(0)}
            /
            {G7_REFERENCE.collectionReach.toFixed(0)}
            u
          </dd>
        </div>
        <div class="telemetry-row">
          <dt>Gravity reach</dt>
          <dd>{effectiveGravityReach.toFixed(0)} u</dd>
          <dd>{G7_REFERENCE.gravityReach.toFixed(0)} u</dd>
        </div>
        <div class="telemetry-row">
          <dt>Surface pull</dt>
          <dd>{Math.round(profile.surfacePull)} u/s²</dd>
          <dd>{Math.round(G7_REFERENCE.surfacePull)} u/s²</dd>
        </div>
      </dl>
      <p class="note">
        G7 Sun uses live current-world rules (World + FX + LFX split), while
        Active D/DA opens on the 02.6 optical baseline (layers 1–5) across the
        99–159.7 u dimensional reference.
      </p>
    </SideSheetSection>
  </SideSheet>
</figure>

<style>
.workbench {
  --side-sheet-width: 336px;
  width: 100%;
  height: 100%;
  margin: 0;
  display: flex;
  min-height: 0;
  background: var(--color-void);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}

.rail-glyph {
  font-size: 0.625rem;
  line-height: 1;
  letter-spacing: -0.04em;
}

.stage {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  position: relative;
  z-index: 0;
  isolation: isolate;
  overflow: hidden;
  background: var(--color-void);
}

.stage :global(.flight-layers) {
  width: 100%;
  height: 100%;
}

.views {
  position: absolute;
  top: var(--spacing-md);
  left: var(--spacing-md);
  z-index: var(--layer-hud);
}

.stage-labels {
  position: absolute;
  top: calc(var(--spacing-md) + var(--button-min-height) + var(--spacing-xs));
  inset-inline: 0;
  display: grid;
  grid-template-columns: repeat(var(--_panels), minmax(0, 1fr));
  pointer-events: none;
  z-index: var(--layer-hud);
}

.stage-label {
  justify-self: center;
  max-width: 100%;
  padding-inline: var(--spacing-sm);
  color: var(--color-text);
  font-size: var(--font-size-caption);
  text-align: center;
  text-shadow: 0 1px 4px var(--color-void);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.controls {
  position: absolute;
  left: var(--spacing-lg);
  right: var(--spacing-lg);
  bottom: var(--spacing-lg);
  z-index: var(--layer-hud);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--spacing-md);
  align-items: center;
  padding: var(--spacing-sm) var(--spacing-md);
  background: rgb(0 0 0 / 65%);
}

.scale-status {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.settled-defaults {
  border-bottom: 1px solid var(--color-border-subtle);
}

.settled-summary {
  list-style: none;
  min-height: 28px;
  padding: 0 var(--spacing-md);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  cursor: pointer;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  text-transform: uppercase;
  letter-spacing: var(--tracking-eyebrow);
  user-select: none;
}

.settled-summary::-webkit-details-marker {
  display: none;
}

.settled-summary:hover {
  color: var(--color-text);
}

.settled-summary:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}

.settled-defaults[open] > .settled-summary {
  border-bottom: 1px solid var(--color-border-faint);
}

.settled-heading {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  min-width: 0;
}

.settled-chevron {
  display: inline-block;
  width: 0;
  height: 0;
  border-block: 3.5px solid transparent;
  border-inline-start: 5px solid currentColor;
  transition: transform 120ms ease;
}

.settled-defaults[open] .settled-chevron {
  transform: rotate(90deg);
}

.settled-body {
  padding: var(--spacing-sm) var(--spacing-md);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-sm);
}

.layer-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--spacing-xs);
}

.layer-count {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}

.layer-list {
  display: grid;
  gap: var(--spacing-xs);
}

.layer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  min-width: 0;
}

.layer-label {
  display: grid;
  gap: 2px;
  min-width: 0;
  color: var(--color-text);
  font-size: var(--font-size-caption);
  line-height: 1.25;
  cursor: pointer;
}

.layer-passes {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}

.layer-subcontrol {
  padding-bottom: var(--spacing-xs);
}

.telemetry-head {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  border-bottom: 1px solid var(--color-border-faint);
  padding-bottom: var(--spacing-xs);
}

.telemetry {
  margin: 0;
  display: grid;
  gap: var(--spacing-xs);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}

.telemetry-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px var(--spacing-sm);
  padding-block: var(--spacing-xs);
  border-bottom: 1px solid var(--color-border-faint);
}

.telemetry-row dt {
  grid-column: 1 / -1;
  color: var(--color-text-muted);
}

.telemetry-row dd {
  margin: 0;
  color: var(--color-text);
}

.note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-ui);
}
</style>
