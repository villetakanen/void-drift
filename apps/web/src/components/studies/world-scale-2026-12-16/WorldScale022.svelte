<script lang="ts">
import {
  COLOR,
  canvasFont,
  createCloudedWorld,
  createRockMaterial,
  drawAtmosphere,
  drawPlanet,
  drawStar,
  drawSunFields,
  drawWorldGravity,
  drawWorldOrbit,
  PLANET_MAPS,
  PLANET_TYPES,
  type Star,
  Vec2,
  yellowStarPalette,
} from "@void-drift/core";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import {
  BUILD_FLIGHT_SCALE,
  drawBuild,
  type FlightLayerCanvases,
  type FlightLayerId,
  HABITABLE_CLOUD_HEIGHT,
  HABITABLE_CLOUD_SPIN_SECONDS,
  HABITABLE_SPIN_SECONDS,
  MERCURIAL_ROCK_SPIN_SECONDS,
  presentFlightFx,
  starterLoadout,
} from "@void-drift/mode-a";
import { onMount } from "svelte";
import { createOuterMercurialMaterial } from "../../../lib/assets/rock-planets/authored-materials";
import GameField from "../../GameField.svelte";
import {
  ARRIVAL_OFFSET_FROM_BORDER,
  computeScaleLayout,
  DEFAULT_SCALE_LAYOUT_INPUT,
  FIELD_MODES,
  type FieldScalingMode,
  SCALE_BOUNDS,
  SCALE_LAYOUT_PRESETS,
  type ScaleLayoutPreset,
  STAR_CLASSES,
  type StarClassId,
  ZOOM_1X_CSS_PER_UNIT,
} from "./scale-layout";
import "@void-drift/design-system/styles/buttons.css";

let _props: { "client:load"?: boolean } = $props();

const instanceId = $props.id();

const arrivingShip = starterLoadout("fighter-mk2");
const waspShip = starterLoadout("wasp");
const fighterMk2Ship = starterLoadout("fighter-mk2");
const corvetteMk1Ship = starterLoadout("corvette-mk1");

const ZOOM_OPTIONS = ["Entry", "1×", "2×", "4×"] as const;
type ZoomOption = (typeof ZOOM_OPTIONS)[number];
const FIXED_ZOOM_SCALE: Record<Exclude<ZoomOption, "Entry">, number> = {
  "1×": ZOOM_1X_CSS_PER_UNIT,
  "2×": ZOOM_1X_CSS_PER_UNIT * 2,
  "4×": ZOOM_1X_CSS_PER_UNIT * 4,
};

const FIELD_MODE_LABELS = FIELD_MODES.map((m) => m.label);

type FocusTargetId = "star" | "p1" | "habitable" | "p3" | "border";
const FOCUS_TARGETS: readonly { id: FocusTargetId; label: string }[] = [
  { id: "star", label: "Star" },
  { id: "p1", label: "Mercurial 1" },
  { id: "habitable", label: "Habitable" },
  { id: "p3", label: "Mercurial 2" },
  { id: "border", label: "Border" },
] as const;

let starClass = $state<StarClassId>(DEFAULT_SCALE_LAYOUT_INPUT.starClass);
let starScale = $state<number>(DEFAULT_SCALE_LAYOUT_INPUT.starScale);
let planetScale = $state<number>(DEFAULT_SCALE_LAYOUT_INPUT.planetScale);
let spacingScale = $state<number>(DEFAULT_SCALE_LAYOUT_INPUT.spacingScale);
let arenaRadius = $state<number>(DEFAULT_SCALE_LAYOUT_INPUT.arenaRadius);
let fieldModeLabel = $state<string>(
  FIELD_MODES.find((m) => m.id === DEFAULT_SCALE_LAYOUT_INPUT.fieldMode)
    ?.label ?? FIELD_MODE_LABELS[1],
);
let scaleAtmosphere = $state<boolean>(false);

let zoomOption = $state<ZoomOption>("Entry");
let showShips = $state<boolean>(true);
let showHud = $state<boolean>(true);
let playing = $state<boolean>(true);
let sheetOpen = $state<boolean>(true);
let visibility = $state<Record<FlightLayerId, boolean>>({
  world: true,
  fx: true,
  lfx: true,
});

let panX = $state<number>(0);
let panY = $state<number>(0);
let dragging = $state<boolean>(false);
let dragState: {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
} | null = null;

let stageWidth = $state<number>(1056);
let stageHeight = $state<number>(540);
let canvases = $state<FlightLayerCanvases>({});

let timeSec = 0;

type RockMaterial = Awaited<ReturnType<typeof createRockMaterial>>;
type CloudedMaterial = Awaited<ReturnType<typeof createCloudedWorld>>;

let mercuryMat: RockMaterial | undefined;
let outerMercurialMat: RockMaterial | undefined;
let habitableMat: CloudedMaterial | undefined;
let materialsReady = $state<number>(0);

const fieldMode = $derived<FieldScalingMode>(
  FIELD_MODES.find((m) => m.label === fieldModeLabel)?.id ?? "rescaled-ref",
);

const layout = $derived(
  computeScaleLayout({
    starClass,
    starScale,
    planetScale,
    spacingScale,
    arenaRadius,
    fieldMode,
    scaleAtmosphere,
    viewportWidth: stageWidth,
    viewportHeight: stageHeight,
  }),
);

const pixelsPerUnit = $derived(
  zoomOption === "Entry"
    ? layout.entry.entryPixelsPerUnit
    : FIXED_ZOOM_SCALE[zoomOption],
);

const viewCenterX = $derived(
  zoomOption === "Entry" ? layout.entry.centerX : panX,
);
const viewCenterY = $derived(zoomOption === "Entry" ? 0 : panY);

const zoomReadout = $derived(
  zoomOption === "Entry"
    ? `Entry · ${layout.entry.entryZoomMultiplier.toFixed(2)}× (${layout.entry.zoomInSecondsTo1x.toFixed(2)} s to 1×)`
    : `${zoomOption} · ${pixelsPerUnit.toFixed(2)} px/u`,
);

onMount(() => {
  let disposed = false;

  void Promise.allSettled([
    createRockMaterial(PLANET_MAPS.mercuryGround),
    createOuterMercurialMaterial(),
    createCloudedWorld(
      PLANET_MAPS.habitableArchipelago,
      PLANET_MAPS.habitableFronts,
    ),
  ]).then(([inner, outer, hab]) => {
    if (disposed) {
      if (inner.status === "fulfilled") inner.value.painter.dispose();
      if (outer.status === "fulfilled") outer.value.painter.dispose();
      if (hab.status === "fulfilled") hab.value.painter.dispose();
      return;
    }
    if (inner.status === "fulfilled") mercuryMat = inner.value;
    if (outer.status === "fulfilled") outerMercurialMat = outer.value;
    if (hab.status === "fulfilled") habitableMat = hab.value;
    materialsReady++;
  });

  return () => {
    disposed = true;
    mercuryMat?.painter.dispose();
    outerMercurialMat?.painter.dispose();
    habitableMat?.painter.dispose();
    mercuryMat = undefined;
    outerMercurialMat = undefined;
    habitableMat = undefined;
  };
});

function reset(): void {
  starClass = DEFAULT_SCALE_LAYOUT_INPUT.starClass;
  starScale = DEFAULT_SCALE_LAYOUT_INPUT.starScale;
  planetScale = DEFAULT_SCALE_LAYOUT_INPUT.planetScale;
  spacingScale = DEFAULT_SCALE_LAYOUT_INPUT.spacingScale;
  arenaRadius = DEFAULT_SCALE_LAYOUT_INPUT.arenaRadius;
  fieldModeLabel =
    FIELD_MODES.find((m) => m.id === DEFAULT_SCALE_LAYOUT_INPUT.fieldMode)
      ?.label ?? FIELD_MODE_LABELS[1];
  scaleAtmosphere = DEFAULT_SCALE_LAYOUT_INPUT.scaleAtmosphere ?? false;
  zoomOption = "Entry";
  panX = 0;
  panY = 0;
}

function applyPreset(preset: ScaleLayoutPreset): void {
  starClass = preset.params.starClass;
  starScale = preset.params.starScale;
  planetScale = preset.params.planetScale;
  spacingScale = preset.params.spacingScale;
  arenaRadius = preset.params.arenaRadius;
  fieldModeLabel =
    FIELD_MODES.find((m) => m.id === preset.params.fieldMode)?.label ??
    FIELD_MODE_LABELS[1];
  scaleAtmosphere = preset.params.scaleAtmosphere ?? false;
  if (zoomOption !== "Entry") {
    panX = Math.min(panX, arenaRadius);
  }
}

function isPresetActive(preset: ScaleLayoutPreset): boolean {
  const p = preset.params;
  return (
    starClass === p.starClass &&
    Math.abs(starScale - p.starScale) < 0.01 &&
    Math.abs(planetScale - p.planetScale) < 0.01 &&
    Math.abs(spacingScale - p.spacingScale) < 0.01 &&
    Math.abs(arenaRadius - p.arenaRadius) < 1 &&
    fieldMode === p.fieldMode &&
    scaleAtmosphere === (p.scaleAtmosphere ?? false)
  );
}

function focusBody(target: FocusTargetId): void {
  const [p1, habitable, p3] = layout.planets;
  const targetX =
    target === "star"
      ? 0
      : target === "p1"
        ? p1.orbitRadius
        : target === "habitable"
          ? habitable.orbitRadius
          : target === "p3"
            ? p3.orbitRadius
            : layout.input.arenaRadius - ARRIVAL_OFFSET_FROM_BORDER;

  if (zoomOption === "Entry") {
    zoomOption = "1×";
  }
  panX = targetX;
  panY = 0;
}

function resizeCanvas(
  canvas: HTMLCanvasElement,
  pixelWidth: number,
  pixelHeight: number,
): void {
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
}

function makeHudStar(): Star {
  return {
    pos: new Vec2(0, 0),
    radius: layout.star.radius,
    influenceRadius: layout.star.gravityReach,
    mass: layout.star.mass,
    color: "#ffaa00",
    glowColor: "#ffaa00",
    type: "G",
    powerMultiplier: 1,
    burnMultiplier: 1,
    pulseSpeed: 1,
    denomination: layout.star.denomination,
    designation: layout.star.denomination,
  };
}

function withAlpha(hex: string, alpha: number): string {
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function drawStarFxLayer(ctx: CanvasRenderingContext2D, radius: number): void {
  const palette = yellowStarPalette(radius);
  const outer = radius * 2.25;
  const corona = ctx.createRadialGradient(0, 0, radius * 0.85, 0, 0, outer);
  corona.addColorStop(0, withAlpha(palette.coronaInner, 0.24));
  corona.addColorStop(0.48, withAlpha(palette.coronaOuter, 0.1));
  corona.addColorStop(1, withAlpha(palette.coronaOuter, 0));
  ctx.save();
  ctx.fillStyle = corona;
  ctx.fillRect(-outer, -outer, outer * 2, outer * 2);
  ctx.restore();
}

function drawStarLfxLayer(
  ctx: CanvasRenderingContext2D,
  radius: number,
  timeMs: number,
): void {
  const palette = yellowStarPalette(radius);
  const travel = radius * 1.4;
  const phase = ((timeMs * 0.018) % travel) / travel;
  ctx.save();
  ctx.strokeStyle = palette.coronaInner;
  ctx.lineWidth = Math.max(0.8, radius / 90);
  for (let i = 0; i < 3; i++) {
    const ringPhase = (phase + i / 3) % 1;
    ctx.globalAlpha = 0.26 * (1 - ringPhase);
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1 + ringPhase * 1.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWorldLabelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  pixel: number,
  options: {
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    color?: string;
    sizePx?: number;
    weight?: 400 | 700;
  } = {},
): void {
  const sizePx = options.sizePx ?? 12;
  ctx.save();
  ctx.font = canvasFont(sizePx * pixel, options.weight ?? 400);
  ctx.textAlign = options.align ?? "center";
  ctx.textBaseline = options.baseline ?? "bottom";
  ctx.strokeStyle = COLOR.void;
  ctx.lineWidth = 2.5 * pixel;
  ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = options.color ?? COLOR.text;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawHudGuides(
  worldCtx: CanvasRenderingContext2D,
  pixel: number,
): void {
  const { star, planets, gaps, input, warnings } = layout;

  // Star fields (hazard, collection, gravity)
  drawSunFields(
    worldCtx,
    makeHudStar(),
    { collecting: false, damaging: false },
    stageWidth,
    {
      hazard: star.hazardReach,
      gravity: star.gravityReach,
      collection: star.collectionReach,
    },
    pixel,
  );

  // Planet orbit arcs and gravity wells
  for (const planet of planets) {
    drawWorldOrbit(worldCtx, 0, 0, planet.orbitRadius, pixel);
    drawWorldGravity(
      worldCtx,
      planet.orbitRadius,
      0,
      planet.gravityReach,
      pixel,
    );
    if (planet.atmosphereDepth > 0) {
      worldCtx.save();
      worldCtx.strokeStyle = "rgba(150, 190, 235, 0.35)";
      worldCtx.lineWidth = pixel;
      worldCtx.setLineDash([2 * pixel, 4 * pixel]);
      worldCtx.beginPath();
      worldCtx.arc(planet.orbitRadius, 0, planet.outerRadius, 0, Math.PI * 2);
      worldCtx.stroke();
      worldCtx.restore();
    }
  }

  // System warp boundary arc at x = arenaRadius
  const arenaExceeded = warnings.some((w) => w.kind === "arena-exceeded");
  worldCtx.save();
  worldCtx.strokeStyle = arenaExceeded
    ? COLOR.resourceDanger
    : "rgba(255, 255, 255, 0.36)";
  worldCtx.lineWidth = (arenaExceeded ? 2 : 1.5) * pixel;
  worldCtx.setLineDash([8 * pixel, 6 * pixel]);
  worldCtx.beginPath();
  worldCtx.arc(0, 0, input.arenaRadius, -Math.PI / 2, Math.PI / 2);
  worldCtx.stroke();
  worldCtx.restore();

  // 1 CSS px radial axis baseline from star left edge to warp boundary
  worldCtx.save();
  worldCtx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  worldCtx.lineWidth = pixel;
  worldCtx.beginPath();
  worldCtx.moveTo(-star.radius, 0);
  worldCtx.lineTo(input.arenaRadius, 0);
  worldCtx.stroke();
  worldCtx.restore();

  // Planet labels above each planet
  planets.forEach((planet, index) => {
    const labelOffset = (index % 2 === 0 ? 16 : 36) * pixel;
    const labelY = -(planet.outerRadius + labelOffset);
    worldCtx.save();
    worldCtx.strokeStyle = COLOR.countdown;
    worldCtx.globalAlpha = 0.7;
    worldCtx.lineWidth = pixel;
    worldCtx.beginPath();
    worldCtx.moveTo(planet.orbitRadius, -(planet.outerRadius + 3 * pixel));
    worldCtx.lineTo(planet.orbitRadius, labelY + 2 * pixel);
    worldCtx.stroke();
    worldCtx.restore();

    drawWorldLabelText(
      worldCtx,
      `${planet.label} · ${Math.round(planet.diameter)} u Ø @ ${Math.round(planet.orbitRadius)} u`,
      planet.orbitRadius,
      labelY,
      pixel,
      { color: COLOR.countdown, sizePx: 12, weight: 700 },
    );
  });

  // Warp boundary label
  drawWorldLabelText(
    worldCtx,
    `WARP ${Math.round(input.arenaRadius)} u`,
    input.arenaRadius - 8 * pixel,
    -18 * pixel,
    pixel,
    { align: "right", color: COLOR.textMuted, sizePx: 12, weight: 700 },
  );

  // Surface-gap ticks along the radial axis when wide enough on screen
  const gapSpans: readonly [number, number, string][] = [
    [
      star.radius,
      planets[0].innerEdge,
      `${Math.round(gaps[0].gapU)} u (${gaps[0].transitCruiseSec.toFixed(1)} s)`,
    ],
    [
      planets[0].outerEdge,
      planets[1].innerEdge,
      `${Math.round(gaps[1].gapU)} u (${gaps[1].transitCruiseSec.toFixed(1)} s)`,
    ],
    [
      planets[1].outerEdge,
      planets[2].innerEdge,
      `${Math.round(gaps[2].gapU)} u (${gaps[2].transitCruiseSec.toFixed(1)} s)`,
    ],
    [
      planets[2].outerEdge,
      input.arenaRadius,
      `${Math.round(gaps[3].gapU)} u (${gaps[3].transitCruiseSec.toFixed(1)} s)`,
    ],
  ];

  for (const [startX, endX, label] of gapSpans) {
    const pxWidth = (endX - startX) * pixelsPerUnit;
    if (pxWidth < 68) continue;
    const midX = (startX + endX) / 2;
    const tickY = -6 * pixel;
    worldCtx.save();
    worldCtx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    worldCtx.lineWidth = pixel;
    worldCtx.beginPath();
    worldCtx.moveTo(startX, tickY);
    worldCtx.lineTo(startX, 0);
    worldCtx.moveTo(endX, tickY);
    worldCtx.lineTo(endX, 0);
    worldCtx.stroke();
    worldCtx.restore();

    drawWorldLabelText(worldCtx, label, midX, -8 * pixel, pixel, {
      color: COLOR.textMuted,
      sizePx: 12,
      weight: 400,
    });
  }

  // Highlight any blocking overlap directly on axis
  if (
    warnings.some((w) => w.kind === "star-hazard" || w.kind === "star-overlap")
  ) {
    worldCtx.save();
    worldCtx.strokeStyle = COLOR.resourceDanger;
    worldCtx.lineWidth = 2 * pixel;
    worldCtx.beginPath();
    worldCtx.arc(0, 0, star.hazardReach, -0.35, 0.35);
    worldCtx.stroke();
    worldCtx.restore();
  }
}

function drawShips(worldCtx: CanvasRenderingContext2D, pixel: number): void {
  const { star, planets, input } = layout;
  const habitable = planets[1];

  // Arriving ship at system border (arenaRadius - 20) pointing inward (PI + 37 deg)
  const arrivalX = input.arenaRadius - ARRIVAL_OFFSET_FROM_BORDER;
  const arrivalAngle = Math.PI + (37 * Math.PI) / 180;
  drawBuild(
    worldCtx,
    arrivingShip,
    arrivalX,
    0,
    arrivalAngle,
    BUILD_FLIGHT_SCALE,
  );
  if (showHud) {
    drawWorldLabelText(
      worldCtx,
      "Arrival · 600 u/s",
      arrivalX,
      36 * pixel + 24,
      pixel,
      { align: "center", baseline: "top", color: COLOR.textMuted, sizePx: 12 },
    );
  }

  // Reference trio just below the radial axis near the Star limb
  const refY = 56;
  const trio: readonly {
    label: string;
    loadout: typeof waspShip;
    x: number;
  }[] = [
    { label: "Wasp ~16 u", loadout: waspShip, x: star.radius + 32 },
    {
      label: "Fighter Mk.2 ~49 u",
      loadout: fighterMk2Ship,
      x: star.radius + 80,
    },
    {
      label: "Corvette Mk.1 ~60 u",
      loadout: corvetteMk1Ship,
      x: star.radius + 144,
    },
  ];
  for (const item of trio) {
    drawBuild(
      worldCtx,
      item.loadout,
      item.x,
      refY,
      -Math.PI / 2,
      BUILD_FLIGHT_SCALE,
    );
    if (showHud && pixelsPerUnit >= 0.45) {
      drawWorldLabelText(worldCtx, item.label, item.x, refY + 34, pixel, {
        align: "center",
        baseline: "top",
        color: COLOR.textMuted,
        sizePx: 12,
      });
    }
  }

  // Duplicate Corvette Mk.1 near Habitable so ship-to-planet scale reads directly
  const habShipX = habitable.orbitRadius - habitable.outerRadius - 44;
  drawBuild(
    worldCtx,
    corvetteMk1Ship,
    habShipX,
    refY,
    -Math.PI / 2,
    BUILD_FLIGHT_SCALE,
  );
  if (showHud && pixelsPerUnit >= 0.45) {
    drawWorldLabelText(
      worldCtx,
      "Corvette Mk.1 ~60 u",
      habShipX,
      refY + 34,
      pixel,
      {
        align: "center",
        baseline: "top",
        color: COLOR.textMuted,
        sizePx: 12,
      },
    );
  }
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
  const pixel = 1 / pixelsPerUnit;

  const applyCamera = (ctx: CanvasRenderingContext2D) => {
    ctx.setTransform(
      dpr * pixelsPerUnit,
      0,
      0,
      dpr * pixelsPerUnit,
      dpr * (width / 2 - viewCenterX * pixelsPerUnit),
      dpr * (height / 2 - viewCenterY * pixelsPerUnit),
    );
  };

  worldCtx.save();
  fxCtx.save();
  lfxCtx.save();

  applyCamera(worldCtx);
  applyCamera(fxCtx);
  applyCamera(lfxCtx);

  // World HUD guides beneath solid bodies (or star fields first)
  if (showHud) {
    drawHudGuides(worldCtx, pixel);
  }

  // Star across World, FX (corona), and LFX (outward rings)
  drawStar(worldCtx, {
    x: 0,
    y: 0,
    radius: layout.star.radius,
    color: "#ffaa00",
    glowColor: "#ffaa00",
    time: timeMs,
    appearance: "yellow-family",
  });
  drawStarFxLayer(fxCtx, layout.star.radius);
  drawStarLfxLayer(lfxCtx, layout.star.radius, timeMs);

  // Three planets along +X axis
  const [p1, habitable, p3] = layout.planets;

  // Inner Mercurial
  if (mercuryMat) {
    const phase = (timeSec * 2 * Math.PI) / MERCURIAL_ROCK_SPIN_SECONDS;
    const projDiameter = Math.min(
      512,
      Math.max(8, p1.radius * 2 * pixelsPerUnit),
    );
    mercuryMat.surface.draw(phase, projDiameter);
    mercuryMat.painter.body(worldCtx, 0, p1.orbitRadius, 0, p1.radius);
    mercuryMat.painter.light(lfxCtx, p1.orbitRadius, 0, p1.radius, 0, 0);
  } else {
    drawPlanet(worldCtx, {
      x: p1.orbitRadius,
      y: 0,
      radius: p1.radius,
      color: "#8B8883",
    });
  }

  // Habitable
  if (habitableMat) {
    const groundPhase = (timeSec * 2 * Math.PI) / HABITABLE_SPIN_SECONDS;
    const cloudPhase = (timeSec * 2 * Math.PI) / HABITABLE_CLOUD_SPIN_SECONDS;
    const groundProj = Math.min(
      512,
      Math.max(8, habitable.radius * 2 * pixelsPerUnit),
    );
    habitableMat.surface.draw(groundPhase, groundProj);
    habitableMat.painter.body(
      worldCtx,
      0,
      habitable.orbitRadius,
      0,
      habitable.radius,
    );

    const cloudRadius =
      habitable.radius + habitable.atmosphereDepth * HABITABLE_CLOUD_HEIGHT;
    const cloudProj = Math.min(
      512,
      Math.max(8, cloudRadius * 2 * pixelsPerUnit),
    );
    habitableMat.clouds.draw(cloudPhase, cloudProj);
    worldCtx.drawImage(
      habitableMat.clouds.canvas,
      habitable.orbitRadius - cloudRadius,
      -cloudRadius,
      cloudRadius * 2,
      cloudRadius * 2,
    );
    if (habitable.atmosphereDepth > 0) {
      drawAtmosphere(
        worldCtx,
        habitable.orbitRadius,
        0,
        habitable.radius,
        habitable.atmosphereDepth,
        0,
        0,
        pixelsPerUnit,
      );
    }
    habitableMat.painter.light(
      lfxCtx,
      habitable.orbitRadius,
      0,
      cloudRadius,
      0,
      0,
    );
  } else {
    drawPlanet(worldCtx, {
      x: habitable.orbitRadius,
      y: 0,
      radius: habitable.radius,
      color: PLANET_TYPES.habitable.color,
    });
  }

  // Outer Mercurial
  if (outerMercurialMat) {
    const phase = (timeSec * 2 * Math.PI) / MERCURIAL_ROCK_SPIN_SECONDS;
    const projDiameter = Math.min(
      512,
      Math.max(8, p3.radius * 2 * pixelsPerUnit),
    );
    outerMercurialMat.surface.draw(phase, projDiameter);
    outerMercurialMat.painter.body(worldCtx, 0, p3.orbitRadius, 0, p3.radius);
    outerMercurialMat.painter.light(lfxCtx, p3.orbitRadius, 0, p3.radius, 0, 0);
  } else {
    drawPlanet(worldCtx, {
      x: p3.orbitRadius,
      y: 0,
      radius: p3.radius,
      color: PLANET_TYPES.outerMercurial.color,
    });
  }

  // Ships
  if (showShips) {
    drawShips(worldCtx, pixel);
  }

  worldCtx.restore();
  fxCtx.restore();
  lfxCtx.restore();

  presentFlightFx(fxCanvas, canvases.fxGlow);
}

$effect(() => {
  void layout;
  void zoomOption;
  void pixelsPerUnit;
  void viewCenterX;
  void viewCenterY;
  void showShips;
  void showHud;
  void visibility.world;
  void visibility.fx;
  void visibility.lfx;
  void materialsReady;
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

function handlePointerDown(event: PointerEvent): void {
  if (zoomOption === "Entry" || event.button !== 0) return;
  if (
    (event.target as Element | null)?.closest(
      "button, input, label, a, [role='radiogroup']",
    )
  ) {
    return;
  }
  const target = event.currentTarget as HTMLElement;
  target.setPointerCapture(event.pointerId);
  dragging = true;
  dragState = {
    pointerId: event.pointerId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    startPanX: panX,
    startPanY: panY,
  };
}

function handlePointerMove(event: PointerEvent): void {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const dx = event.clientX - dragState.startClientX;
  const dy = event.clientY - dragState.startClientY;
  panX = dragState.startPanX - dx / pixelsPerUnit;
  panY = dragState.startPanY - dy / pixelsPerUnit;
}

function handlePointerEnd(event: PointerEvent): void {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  dragging = false;
  dragState = null;
}
</script>

<figure class="inspector" class:sheet-collapsed={!sheetOpen} data-specimen>
  <div
    class="scene"
    class:pannable={zoomOption !== "Entry"}
    class:dragging
    role="application"
    aria-label="Interactive visual scale and three-planet radial comparator"
    bind:clientWidth={stageWidth}
    bind:clientHeight={stageHeight}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerEnd}
    onpointercancel={handlePointerEnd}
  >
    <GameField
      bind:canvases
      label="Visual scale and three-planet radial comparator"
      background={{ kind: "production", source: { kind: "practice" } }}
      cameraX={960 + viewCenterX}
      cameraY={540 + viewCenterY}
      {visibility}
      width={stageHeight ? (stageWidth / stageHeight) * 1080 : 1920}
    />
  </div>

  <div class="views">
    <SegmentedControl
      label="Zoom"
      options={[...ZOOM_OPTIONS]}
      bind:value={zoomOption}
    />
  </div>

  <div class="identity">
    <span>
      {`${layout.star.denomination} · ${starScale.toFixed(1)}× star · ${planetScale.toFixed(1)}× planets · ${arenaRadius} u arena`}
    </span>
    <span class="caption">
      {`${zoomReadout}${zoomOption !== "Entry" ? " · drag to pan" : ""}`}
    </span>
    {#if layout.warnings.length > 0}
      <div class="warnings" aria-live="polite">
        {#each layout.warnings as warning (warning.message)}
          <span class="warning-line" class:error={warning.severity === "error"}>
            {warning.message}
          </span>
        {/each}
      </div>
    {/if}
  </div>

  <SideSheet
    title="World scale"
    label="World scale controls"
    side="right"
    bind:open={sheetOpen}
  >
    <SideSheetSection title="Presets">
      <div class="presets-grid">
        {#each SCALE_LAYOUT_PRESETS as preset (preset.id)}
          <button
            type="button"
            class="btn preset-btn"
            class:btn-filled={isPresetActive(preset)}
            class:btn-normal={!isPresetActive(preset)}
            aria-pressed={isPresetActive(preset)}
            onclick={() => applyPreset(preset)}
          >
            {preset.label}
          </button>
        {/each}
      </div>
    </SideSheetSection>

    <SideSheetSection title="Star">
      <div class="control-stack">
        <span class="control-label">Star class</span>
        <SegmentedControl
          label="Star class"
          options={[...STAR_CLASSES]}
          bind:value={starClass}
          stretch
        />
      </div>

      <RingSlider
        label="Star scale"
        min={SCALE_BOUNDS.starScale.min}
        max={SCALE_BOUNDS.starScale.max}
        step={SCALE_BOUNDS.starScale.step}
        digits={1}
        valueText={`${starScale.toFixed(1)}× (${Math.round(layout.star.diameter)} u Ø)`}
        bind:value={starScale}
      />

      <div class="control-stack">
        <span class="control-label">Field rule</span>
        <SegmentedControl
          label="Field rule"
          options={FIELD_MODE_LABELS}
          bind:value={fieldModeLabel}
          stretch
          wrap
        />
      </div>
    </SideSheetSection>

    <SideSheetSection title="Planets & arena">
      <RingSlider
        label="Planet scale"
        min={SCALE_BOUNDS.planetScale.min}
        max={SCALE_BOUNDS.planetScale.max}
        step={SCALE_BOUNDS.planetScale.step}
        digits={1}
        valueText={`${planetScale.toFixed(1)}×`}
        bind:value={planetScale}
      />

      <RingSlider
        label="Orbit spacing"
        min={SCALE_BOUNDS.spacingScale.min}
        max={SCALE_BOUNDS.spacingScale.max}
        step={SCALE_BOUNDS.spacingScale.step}
        digits={2}
        valueText={`${spacingScale.toFixed(2)}×`}
        bind:value={spacingScale}
      />

      <RingSlider
        label="Arena radius"
        min={SCALE_BOUNDS.arenaRadius.min}
        max={SCALE_BOUNDS.arenaRadius.max}
        step={SCALE_BOUNDS.arenaRadius.step}
        digits={0}
        unit="u"
        bind:value={arenaRadius}
      />

      <label class="choice" for={`${instanceId}-atmos`}>
        <span>Scale air</span>
        <Switch id={`${instanceId}-atmos`} bind:checked={scaleAtmosphere} />
      </label>
    </SideSheetSection>

    <SideSheetSection title="Display">
      <label class="choice" for={`${instanceId}-hud`}>
        <span>World HUD</span>
        <Switch id={`${instanceId}-hud`} bind:checked={showHud} />
      </label>

      <label class="choice" for={`${instanceId}-ships`}>
        <span>Ships</span>
        <Switch id={`${instanceId}-ships`} bind:checked={showShips} />
      </label>

      {#each ["world", "fx", "lfx"] as layer (layer)}
        <label class="choice" for={`${instanceId}-${layer}`}>
          <span>{layer.toUpperCase()}</span>
          <Switch
            id={`${instanceId}-${layer}`}
            bind:checked={visibility[layer as FlightLayerId]}
          />
        </label>
      {/each}
    </SideSheetSection>

    <SideSheetSection title="Readouts">
      <dl class="costs">
        <div>
          <dt>Star ({layout.star.denomination})</dt>
          <dd>
            {`${Math.round(layout.star.diameter)} u Ø · ${Math.round(layout.star.limbPull)} u/s²`}
          </dd>
        </div>
        <div>
          <dt>Star H / C / G</dt>
          <dd>
            {`${Math.round(layout.star.hazardReach)} / ${Math.round(layout.star.collectionReach)} / ${Math.round(layout.star.gravityReach)} u`}
          </dd>
        </div>
        {#each layout.planets as planet (planet.id)}
          <div>
            <dt>
              {planet.label}{planet.atmosphereDepth > 0
                ? ` (+${planet.atmosphereDepth.toFixed(1)} u air)`
                : ""}
            </dt>
            <dd>
              {`${planet.diameter.toFixed(1)} u Ø @ ${Math.round(planet.orbitRadius)} u`}
            </dd>
          </div>
        {/each}
        {#each layout.gaps as gap (gap.id)}
          <div>
            <dt>{gap.label}</dt>
            <dd>
              {`${Math.round(gap.gapU)} u · ${gap.transitCruiseSec.toFixed(1)} s`}
            </dd>
          </div>
        {/each}
        <div>
          <dt>Edge → Star</dt>
          <dd>
            {`${Math.round(layout.transit.edgeToStarDistance)} u · ${layout.transit.edgeToStarArrivalSec.toFixed(1)} / ${layout.transit.edgeToStarCruiseSec.toFixed(1)} s`}
          </dd>
        </div>
        <div>
          <dt>Life support (0.8 E/s)</dt>
          <dd>
            {`${layout.transit.lifeSupportEnergyPerRadius.toFixed(1)} E @ 375 u/s`}
          </dd>
        </div>
      </dl>
      <p class="caption">
        Cruise transit at 375 u/s; Edge → Star arrival at 600 u/s.
      </p>
    </SideSheetSection>
  </SideSheet>

  <figcaption class="controls">
    <div class="actions">
      <button
        type="button"
        class="btn btn-filled"
        onclick={() => {
          playing = !playing;
        }}
      >
        {playing ? "Pause" : "Play"}
      </button>
      <button type="button" class="btn btn-ghost" onclick={() => reset()}>
        Reset
      </button>
    </div>

    <fieldset class="focus-actions" aria-label="Focus body">
      {#each FOCUS_TARGETS as target (target.id)}
        <button
          type="button"
          class="btn btn-ghost"
          onclick={() => focusBody(target.id)}
        >
          {target.label}
        </button>
      {/each}
    </fieldset>
  </figcaption>
</figure>

<style>
.inspector {
  --side-sheet-width: 320px;
  --_sheet-offset: var(--side-sheet-width);
  position: relative;
  display: flex;
  margin: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--color-void);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}

.inspector.sheet-collapsed {
  --_sheet-offset: 36px;
}

.scene {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  touch-action: none;
  user-select: none;
}

.scene.pannable {
  cursor: grab;
}

.scene.pannable.dragging {
  cursor: grabbing;
}

.scene :global(.flight-layers) {
  width: 100%;
  height: 100%;
}

.views {
  position: absolute;
  top: var(--spacing-md);
  left: var(--spacing-md);
  z-index: var(--layer-hud);
}

.identity {
  position: absolute;
  left: var(--spacing-md);
  right: calc(var(--_sheet-offset) + var(--spacing-md));
  top: calc(var(--spacing-md) + var(--button-min-height) + var(--spacing-sm));
  z-index: var(--layer-hud);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  pointer-events: none;
}

.caption {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}

.warnings {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
}

.warning-line {
  font-size: var(--font-size-caption);
  color: var(--color-resource-warning);
}

.warning-line.error {
  color: var(--color-resource-danger);
}

.controls {
  position: absolute;
  left: var(--spacing-md);
  right: calc(var(--_sheet-offset) + var(--spacing-md));
  bottom: var(--spacing-md);
  z-index: var(--layer-hud);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  pointer-events: none;
}

.actions,
.focus-actions {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-xs);
  pointer-events: auto;
}

.presets-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--spacing-xs);
}

.preset-btn {
  --_padding-x: var(--spacing-sm);
  --_padding-y: var(--spacing-xs);
  --_line-height: 1.2;
  width: 100%;
  min-width: 0;
  font-size: var(--font-size-caption);
  text-align: center;
}

.control-stack {
  display: grid;
  gap: var(--spacing-xs);
}

.control-label {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}

.choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  font-size: var(--font-size-caption);
  cursor: pointer;
}

.costs {
  margin: 0;
  font-size: var(--font-size-caption);
}

.costs div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--spacing-sm);
  margin-block: var(--spacing-xs);
}

.costs dt {
  flex: 1;
  min-width: 0;
  color: var(--color-text-muted);
}

.costs dd {
  margin: 0;
  white-space: nowrap;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
