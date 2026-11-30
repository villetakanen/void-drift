<script lang="ts">
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SideSheetDock from "@void-drift/design-system/SideSheetDock.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggleRail from "@void-drift/design-system/ToolToggleRail.svelte";
import type { ToolRailItem } from "@void-drift/design-system/tool-rail";
import { drawCockpitMaterial } from "@void-drift/mode-a";
import { tick } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
import {
  bodyBounds,
  faceCentroid,
  PRIMARY_BODY_ID,
  screenToCad,
} from "../lib/body";
import { cockpitShapes } from "../lib/cockpit";
import { fillGroups, meshOutlines, resolveFaces } from "../lib/model";
import {
  type CockpitPart,
  cockpitPartSchema,
  MIRROR_X_MIN,
  type NodeAxis,
  X_MAX,
  X_MIN,
} from "../lib/model-schema";
import { AXIS_LIMITS, axisValue, readout } from "../lib/node-position";
import { canUnlink, linkState } from "../lib/panels";
import {
  hitTestElement,
  listElements,
  openingSelection,
} from "../lib/selection-model";
import type { ElementRef, SelectionMode } from "../lib/selection-schema";
import { digitsFor, dragFrom, isOffStep, stepFrom } from "../lib/step-from";
import {
  innerEdges,
  outerEdgesOfPanelFaces,
  stepStop,
  surfaceStops,
  surfaceUnit,
  unitStop,
} from "../lib/surface-units";
import {
  isEditableShortcutTarget,
  matchToolRailShortcut,
} from "../ui/tool-rail";
import WorkbenchShell from "../ui/WorkbenchShell.svelte";
import BackdropLayers from "./BackdropLayers.svelte";
import BackdropSection from "./BackdropSection.svelte";
import { BackdropState } from "./backdrop-state.svelte";
import FlightPreview from "./FlightPreview.svelte";
import {
  type NodeDrag,
  SHOULDER_HANDLE_NODE,
  ShipCadModelState,
} from "./model-state.svelte";
import { ShipCadSelection, setSelection } from "./selection-state.svelte";

let { cockpits = [] }: { cockpits?: CockpitPart[] } = $props();
// Placed cockpits are external input: parse them before they join the model.
const initialCockpits = () =>
  cockpits.map((cockpit) => cockpitPartSchema.parse(cockpit));
const tools: readonly ToolRailItem<SelectionMode>[] = [
  { id: "node", label: "Select Node", shortcut: "N" },
  { id: "surface", label: "Select Surface", shortcut: "S" },
  { id: "mesh", label: "Select Mesh", shortcut: "M" },
];
let shoulderHandle = $state<HTMLDivElement>();
type PreviewId = "1x" | "2x" | "4x" | "8x";
const previewItems: readonly ToolRailItem<PreviewId>[] = [
  { id: "1x", label: "1× preview" },
  { id: "2x", label: "2× preview" },
  { id: "4x", label: "4× preview" },
  { id: "8x", label: "8× preview" },
];
let visiblePreviews = $state<PreviewId[]>(["1x", "2x", "4x", "8x"]);
const toolGroups = $derived([
  { id: "selection", label: "Selection mode", items: tools },
  { id: "previews", label: "Zoom previews", items: previewItems },
] as const);
let toolRail: { containsFocus(): boolean; focusSelected(): void } | undefined;
let selector = $state<HTMLDivElement>();
const editorScale = 8;
// What shows behind the model; display only, for the page session.
const backdrop = new BackdropState();
let stageWidth = $state(960);
let stageHeight = $state(640);
let stageElement = $state<HTMLDivElement>();
let editorCanvas = $state<HTMLCanvasElement>();
let toolOptions = $state<HTMLDivElement>();
let dragging = $state(false);
let pointerId: number | undefined;
let dragOffsetCad = 0;
// The shoulder drag's edit session, from press to release.
let shoulderDrag: NodeDrag | undefined;
// The one owner of model changes: it revalidates the selection in the same
// mutation that commits a change. The closure runs only after both exist.
const modelState = new ShipCadModelState(
  () => selection.revalidate(),
  initialCockpits(),
);
const model = $derived(modelState.model);
const shoulderWidth = $derived(modelState.shoulderWidth);
// Every face with its derived vertices, side, shade step and colour.
const faces = $derived(resolveFaces(model));
// The faces as the previews fill them: each panel as one shape.
const previewGroups = $derived(fillGroups(model, faces));
const shoulderNode = $derived(
  model.nodes.find((node) => node.id === SHOULDER_HANDLE_NODE) ??
    model.nodes[0],
);
// A DOM id derived from an element id by a stable, collision-free mapping:
// every character outside letters, digits and "-" becomes _<hex>_.
const domId = (id: string) =>
  `model-${id.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;

const nodeRef = (id: string): ElementRef => ({ kind: "node", id });
const surfaceRef = (id: string): ElementRef => ({ kind: "surface", id });
const meshRef = (id: string): ElementRef => ({ kind: "mesh", id });
// Node pick radius: 8 CSS px in CAD units.
const nodePickRadius = 8 / editorScale;

// The one live selection, offered to every workbench surface.
const selection = new ShipCadSelection(() => model, openingSelection(model));
setSelection(selection);

// Keyboard positions survive clearing so arrow cycling can continue.
let lastNodeId = $state(model.nodes[0].id);
const activeNodeId = $derived(selection.current.at(-1)?.id ?? lastNodeId);
let lastFaceId = $state(faces[0].id);
let lastMeshId = $state(model.parts[0].id);
const lastActiveMeshId = $derived(
  model.parts.some((part) => part.id === lastMeshId)
    ? lastMeshId
    : model.parts[0]?.id,
);
// Each mesh's outlines and each cockpit's production shapes, in part order.
const meshGeometry = $derived(
  model.parts.map((part) => {
    const shapes =
      part.kind === "cockpit"
        ? cockpitShapes(part)
        : meshOutlines(model, part.id);
    const points = shapes.flat();
    return {
      id: part.id,
      shapes,
      bounds: points.length ? bodyBounds(points) : null,
    };
  }),
);
// The stored position can name a face the model no longer has; fall back to the
// first face then, without writing state. The position rests on the stop of
// the face's unit: a panel's first face in model face order.
const lastActiveFaceId = $derived(
  faces.some((face) => face.id === lastFaceId)
    ? unitStop(model, lastFaceId)
    : faces[0].id,
);
// Select Surface treats a panel's faces as one unit: the stage shows every
// face of the hover candidate's unit as hovered and of the keyboard position's
// unit as active.
const hoveredUnit = $derived(
  new Set(
    selection.mode === "surface" && selection.hover?.kind === "surface"
      ? surfaceUnit(model, selection.hover.id)
      : [],
  ),
);
const activeUnit = $derived(new Set(surfaceUnit(model, lastActiveFaceId)));
// A panel face's edges other than its inner edges, and the inner edges drawn
// dashed over every face.
const nodeById = $derived(new Map(model.nodes.map((node) => [node.id, node])));
const panelFaceEdges = $derived(outerEdgesOfPanelFaces(model));
const edgePath = (edges: readonly { from: string; to: string }[]) =>
  edges
    .map(({ from, to }) => {
      const a = nodeById.get(from);
      const b = nodeById.get(to);
      return a && b ? `M${a.x},${a.y}L${b.x},${b.y}` : "";
    })
    .join("");
const innerEdgeLines = $derived(
  innerEdges(model).map((edge) => ({
    face: edge.faces[0],
    d: edgePath([edge]),
  })),
);
// Where the UI reports a single element, use the most recently joined one.
const selectedFaceId = $derived(
  selection.mode === "surface" ? (selection.current.at(-1)?.id ?? null) : null,
);
const selectedFace = $derived(
  faces.find((face) => face.id === selectedFaceId) ?? null,
);
// Tool options: the active tool's name and, in Select Node, the X, Y and Z
// height of the selected nodes.
const activeTool = $derived(
  tools.find((tool) => tool.id === selection.mode) ?? tools[0],
);
const selectedNodeIds = $derived(
  selection.mode === "node"
    ? selection.current
        .filter((ref) => ref.kind === "node")
        .map((ref) => ref.id)
    : [],
);
const selectedNodes = $derived(
  selectedNodeIds.flatMap(
    (id) => model.nodes.find((node) => node.id === id) ?? [],
  ),
);
const nodeOptions = $derived(
  (
    [
      ["x", "X"],
      ["y", "Y"],
      ["z", "Z height"],
    ] as const
  ).map(([axis, label]) => ({
    axis,
    label,
    ...AXIS_LIMITS[axis],
    shown: readout(
      selectedNodes.map((node) => axisValue(node, axis)),
      AXIS_LIMITS[axis].step,
    ),
    // X is locked while the selection includes a centreline node.
    locked: axis === "x" && selectedNodes.some((node) => !node.mirror),
  })),
);
// A pointer drag on an option's slider, armed only by a press on the slider's
// range input, never on its label or value text. From a shared value (`start`)
// the first drag step from an off-step value goes to the next step in its
// direction; Mixed has no start. The drag holds one edit session.
let optionDrag: {
  axis: NodeAxis;
  start: number | null;
  x: number;
  moved: number;
  session: NodeDrag;
} | null = null;
function startOptionDrag(
  event: PointerEvent,
  option: (typeof nodeOptions)[number],
) {
  const onSlider =
    event.target instanceof HTMLInputElement && event.target.type === "range";
  optionDrag =
    onSlider && option.shown.kind !== "none" && !option.locked
      ? {
          axis: option.axis,
          start: option.shown.kind === "value" ? option.shown.value : null,
          x: event.clientX,
          moved: 0,
          session: {},
        }
      : null;
}
// The native input offers a new value only once the pointer nears another
// step, so the first pointer move from an off-step value applies the next
// step in its direction itself.
function moveOptionDrag(event: PointerEvent) {
  if (!optionDrag) return;
  optionDrag.moved = event.clientX - optionDrag.x;
  const { axis, start, moved, session } = optionDrag;
  const { step, min, max } = AXIS_LIMITS[axis];
  const shown = nodeOptions.find((option) => option.axis === axis)?.shown;
  if (
    !moved ||
    start === null ||
    !isOffStep(start, step) ||
    shown?.kind !== "value" ||
    shown.value !== start
  )
    return;
  const next = stepFrom(start, step, moved > 0 ? 1 : -1);
  modelState.setNodeAxis(
    selectedNodeIds,
    axis,
    Math.min(max, Math.max(min, next)),
    session,
  );
}
function setNodeOption(axis: NodeAxis, value: number) {
  const drag = optionDrag?.axis === axis ? optionDrag : null;
  const applied =
    drag && drag.start !== null
      ? dragFrom(drag.start, AXIS_LIMITS[axis].step, value, drag.moved)
      : value;
  if (applied === null) return;
  modelState.setNodeAxis(selectedNodeIds, axis, applied, drag?.session);
}
// A shared value off its step (a height a panel set) is shown exactly. The
// native range input snaps it to the step, so the first arrow key steps to the
// next step in its direction here instead; later keys step natively.
function stepOffStep(
  event: KeyboardEvent,
  option: (typeof nodeOptions)[number],
) {
  if (option.shown.kind !== "value" || option.locked) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const direction =
    event.key === "ArrowUp" || event.key === "ArrowRight"
      ? 1
      : event.key === "ArrowDown" || event.key === "ArrowLeft"
        ? -1
        : 0;
  if (!direction || !isOffStep(option.shown.value, option.step)) return;
  event.preventDefault();
  const next = stepFrom(option.shown.value, option.step, direction);
  setNodeOption(option.axis, Math.min(option.max, Math.max(option.min, next)));
}
// Replaces the surface selection with a face's unit: the face alone, or every
// face of its panel. The keyboard position moves to the unit's stop.
function selectFace(id: string) {
  selection.replace(surfaceUnit(model, id).map(surfaceRef));
  if (selection.isSelected(surfaceRef(id))) lastFaceId = unitStop(model, id);
}
function stepFace(delta: number) {
  selectFace(stepStop(model, lastActiveFaceId, delta));
}
// Shift-click on a face toggles its whole unit.
function toggleFace(id: string) {
  const unit = surfaceUnit(model, id).map(surfaceRef);
  if (unit.every((ref) => selection.isSelected(ref))) selection.remove(unit);
  else selection.add(unit);
  if (selection.isSelected(surfaceRef(id))) lastFaceId = unitStop(model, id);
}
// Surface options: Link and Unlink for the selected faces, in selection order.
// Read from the surface selection itself, which a hover change leaves as it
// was, and kept while its faces are the same, so Link's plan reruns only when
// the selection or the model changes.
let lastSelectedFaceIds: string[] = [];
const selectedFaceIds = $derived.by(() => {
  const ids =
    selection.mode === "surface"
      ? selection.of("surface").map((ref) => ref.id)
      : [];
  const same =
    ids.length === lastSelectedFaceIds.length &&
    ids.every((id, i) => id === lastSelectedFaceIds[i]);
  if (!same) lastSelectedFaceIds = ids;
  return lastSelectedFaceIds;
});
const linkStatus = $derived(
  selection.mode === "surface"
    ? linkState(model, selectedFaceIds)
    : "unavailable",
);
const unlinkAvailable = $derived(canUnlink(model, selectedFaceIds));
// After Link the selection holds every face of the new panel.
function chooseLink() {
  if (linkStatus !== "available") return;
  selection.replace(modelState.link(selectedFaceIds).map(surfaceRef));
}
function chooseUnlink() {
  if (unlinkAvailable) modelState.unlink(selectedFaceIds);
}
function selectMesh(id: string) {
  selection.replace([meshRef(id)]);
  lastMeshId = id;
}
function stepMesh(delta: number) {
  const ids = listElements(model, "mesh");
  if (!ids.length) return;
  const from = ids.findIndex((ref) => ref.id === lastActiveMeshId);
  selectMesh(ids[(from + delta + ids.length) % ids.length].id);
}
function cancelShoulderDrag() {
  if (pointerId !== undefined && shoulderHandle?.hasPointerCapture(pointerId))
    shoulderHandle.releasePointerCapture(pointerId);
  pointerId = undefined;
  dragging = false;
  shoulderDrag = undefined;
}
async function activateMode(next: SelectionMode) {
  const focused = document.activeElement;
  const wasInRail = toolRail?.containsFocus();
  const wasOnStage = focused === shoulderHandle || focused === selector;
  const wasInToolOptions = !!focused && !!toolOptions?.contains(focused);
  selection.setMode(next);
  await tick();
  if (wasInRail) toolRail?.focusSelected();
  else if (wasOnStage || (wasInToolOptions && !focused?.isConnected))
    selector?.focus();
}
// Body editing reacts to the mode: any other mode than Node cancels a drag.
$effect(() => {
  if (selection.mode !== "node") {
    cancelShoulderDrag();
    optionDrag = null;
  }
});
function windowKey(event: KeyboardEvent) {
  if (isEditableShortcutTarget(event.target)) return;
  const next = matchToolRailShortcut(tools, event.key, event);
  if (next) {
    event.preventDefault();
    activateMode(next);
  }
}
function stagePoint(event: MouseEvent) {
  if (!stageElement) return null;
  const rect = stageElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return screenToCad(
    ((event.clientX - rect.left) * stageWidth) / rect.width,
    ((event.clientY - rect.top) * stageHeight) / rect.height,
    stageWidth,
    stageHeight,
    editorScale,
  );
}
function stageClick(event: MouseEvent) {
  const point = stagePoint(event);
  if (!point) return;
  const hit = hitTestElement(
    model,
    point,
    selection.mode,
    nodePickRadius,
    faces,
  );
  if (hit) selection.setHover(hit);
  else selection.clearHover();
  if (!hit) {
    if (!event.shiftKey) selection.clear();
  } else if (hit.kind === "surface") {
    if (event.shiftKey) toggleFace(hit.id);
    else selectFace(hit.id);
  } else {
    if (event.shiftKey) selection.toggle([hit]);
    else selection.replace([hit]);
    if (hit.kind === "node") lastNodeId = hit.id;
    if (hit.kind === "mesh" && selection.isSelected(hit)) lastMeshId = hit.id;
  }
  selector?.focus();
}
function stageKey(event: KeyboardEvent) {
  if (
    event.target !== selector ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  if (selection.mode === "node") {
    if (event.key === "Escape") selection.clear();
    else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const nodes = listElements(model, "node");
      if (!nodes.length) return;
      const from = nodes.findIndex((ref) => ref.id === activeNodeId);
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const next = nodes[(from + delta + nodes.length) % nodes.length];
      selection.replace([next]);
      lastNodeId = next.id;
    } else return;
  } else if (selection.mode === "surface") {
    if (event.key === "Escape") selection.clear();
    else if (event.key === "Enter" || event.key === " ")
      selectFace(lastActiveFaceId);
    else if (event.key === "Home") selectFace(surfaceStops(model)[0]);
    else if (event.key === "End") selectFace(surfaceStops(model).at(-1) ?? "");
    else if (["ArrowRight", "ArrowDown"].includes(event.key)) stepFace(1);
    else if (["ArrowLeft", "ArrowUp"].includes(event.key)) stepFace(-1);
    else return;
  } else {
    if (event.key === "Escape") selection.clear();
    else if (!lastActiveMeshId) return;
    else if (event.key === "Enter" || event.key === " ")
      selectMesh(lastActiveMeshId);
    else if (event.key === "Home") selectMesh(model.parts[0].id);
    else if (event.key === "End")
      selectMesh(model.parts[model.parts.length - 1].id);
    else if (["ArrowRight", "ArrowDown"].includes(event.key)) stepMesh(1);
    else if (["ArrowLeft", "ArrowUp"].includes(event.key)) stepMesh(-1);
    else return;
  }
  event.preventDefault();
}

function draw(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  scale: number,
  dpr: number,
) {
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return;
  ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (faces.length === 0) return;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  // Parts draw in model order: later parts over earlier ones.
  for (const part of model.parts) {
    if (part.kind === "cockpit") {
      ctx.save();
      ctx.translate(part.x, part.y);
      ctx.transform(0, -1, 1, 0, 0, 0);
      drawCockpitMaterial(ctx, part.ship);
      ctx.restore();
      continue;
    }
    const meshFaces = faces.filter((face) => face.mesh === part.id);
    if (!meshFaces.length) continue;
    // Fill the outline, then paint the faces only over it so their seams'
    // strokes stay inside the silhouette.
    ctx.beginPath();
    for (const loop of meshOutlines(model, part.id)) {
      ctx.moveTo(loop[0].x, loop[0].y);
      for (const point of loop.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.closePath();
    }
    ctx.fillStyle = meshFaces[0].color;
    ctx.fill();
    ctx.globalCompositeOperation = "source-atop";
    ctx.lineWidth = 1 / (scale * dpr);
    ctx.lineJoin = "round";
    for (const face of meshFaces) {
      ctx.beginPath();
      ctx.moveTo(face.vertices[0].x, face.vertices[0].y);
      for (const vertex of face.vertices.slice(1))
        ctx.lineTo(vertex.x, vertex.y);
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.strokeStyle = face.color;
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}
function moveShoulder(event: PointerEvent) {
  if (event.pointerId !== pointerId || !stageElement) return;
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    ((event.clientX - bounds.left) * stageWidth) / bounds.width,
    0,
    stageWidth,
    stageHeight,
    editorScale,
  ).x;
  modelState.setShoulderWidth(pointerX + dragOffsetCad, shoulderDrag);
}
function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }) {
  if (event.button !== 0 || pointerId !== undefined || !stageElement) return;
  event.currentTarget.focus();
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    ((event.clientX - bounds.left) * stageWidth) / bounds.width,
    0,
    stageWidth,
    stageHeight,
    editorScale,
  ).x;
  pointerId = event.pointerId;
  shoulderDrag = {};
  dragOffsetCad = shoulderWidth - pointerX;
  dragging = true;
  event.currentTarget.setPointerCapture(event.pointerId);
  event.preventDefault();
}
function endDrag(event: PointerEvent) {
  if (event.pointerId !== pointerId) return;
  pointerId = undefined;
  dragging = false;
  shoulderDrag = undefined;
}
function shoulderKey(event: KeyboardEvent) {
  let next = shoulderWidth;
  switch (event.key) {
    case "Home":
      next = X_MIN;
      break;
    case "End":
      next = X_MAX;
      break;
    default:
      return;
  }
  event.preventDefault();
  modelState.setShoulderWidth(next);
}
$effect(() => {
  if (!stageElement) return;
  const observer = new ResizeObserver(([entry]) => {
    stageWidth = entry.contentRect.width;
    stageHeight = entry.contentRect.height;
  });
  observer.observe(stageElement);
  return () => observer.disconnect();
});
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  if (editorCanvas)
    draw(editorCanvas, stageWidth, stageHeight, editorScale, dpr);
});
</script>

<svelte:window
  onkeydown={windowKey}
  onpointermove={moveOptionDrag}
  onpointerup={() => (optionDrag = null)}
  onpointercancel={() => (optionDrag = null)}
/>
<WorkbenchShell>
  {#snippet toolrail()}
    <Toolbar label="ShipCAD tools" groups={toolGroups}>
      {#snippet group(entry)}
        {#if entry.id === "selection"}
          <ToolRail
            bind:this={toolRail}
            items={entry.items}
            value={selection.mode}
            label={entry.label}
            onActivate={activateMode}
          >
            {#snippet icon(item)}
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                aria-hidden="true"
              >
                {#if item.id === "node"}
                  <path d="M3 12 8 3l5 9Z" />
                  <circle cx="8" cy="3" r="1.4" fill="currentColor" />
                {:else if item.id === "surface"}
                  <path d="M2 13 8 2l6 11Z M8 2v11" />
                {:else}
                  <path
                    d="M3 4h10v9H3z M1 2h3M1 2v3M15 2h-3M15 2v3M1 15h3M1 15v-3M15 15h-3M15 15v-3"
                  />
                {/if}
              </svg>
            {/snippet}
          </ToolRail>
        {:else}
          <ToolToggleRail
            items={previewItems}
            pressed={visiblePreviews}
            label={entry.label}
            onToggle={(id, on) => {
              visiblePreviews = on
                ? [...visiblePreviews, id]
                : visiblePreviews.filter((value) => value !== id);
            }}
          >
            {#snippet icon(item)}
              <span class="preview-icon">{item.id.replace("x", "×")}</span>
            {/snippet}
          </ToolToggleRail>
        {/if}
      {/snippet}
    </Toolbar>
  {/snippet}
  {#snippet stage()}
    <div class="editor" bind:this={stageElement}>
      <BackdropLayers
        {backdrop}
        width={stageWidth}
        height={stageHeight}
        scale={editorScale}
      />
      <canvas bind:this={editorCanvas} aria-hidden="true"></canvas>
      <div class="flight-previews">
        {#if visiblePreviews.includes("1x")}
          <FlightPreview groups={previewGroups} zoom={0.5} height={80} />
        {/if}
        {#if visiblePreviews.includes("2x")}
          <FlightPreview groups={previewGroups} zoom={1} height={104} />
        {/if}
        {#if visiblePreviews.includes("4x")}
          <FlightPreview groups={previewGroups} zoom={2} height={128} />
        {/if}
        {#if visiblePreviews.includes("8x")}
          <FlightPreview groups={previewGroups} zoom={4} height={152} />
        {/if}
      </div>
      <div class="bow" aria-hidden="true">BOW ↑</div>
      {#if selection.mode === "node"}
        <div
          class="shoulder-handle"
          bind:this={shoulderHandle}
          aria-keyshortcuts="Home End"
          class:dragging
          style:left={`calc(50% + ${shoulderNode.x * editorScale}px)`}
          style:top={`calc(50% + ${shoulderNode.y * editorScale + 32}px)`}
          tabindex="0"
          role="slider"
          aria-label="Shoulder half-width"
          aria-valuemin={MIRROR_X_MIN}
          aria-valuemax={X_MAX}
          aria-valuenow={shoulderWidth}
          aria-valuetext={`${shoulderWidth.toFixed(2)} CAD units from centreline`}
          onpointerenter={() => selection.clearHover()}
          onpointerdown={startDrag}
          onpointermove={moveShoulder}
          onpointerup={endDrag}
          onpointercancel={endDrag}
          onlostpointercapture={endDrag}
          onkeydown={shoulderKey}
        >
          <span aria-hidden="true"
            ><svg
              aria-hidden="true"
              viewBox="0 0 20 12"
              width="18"
              height="12"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <path d="M1 6h18M5 2 1 6l4 4M15 2l4 4-4 4" />
            </svg></span
          >
        </div>
      {/if}
      <div
        class="selector"
        bind:this={selector}
        role="listbox"
        aria-label={selection.mode === "node"
          ? "Model nodes"
          : selection.mode === "surface"
            ? "Model surfaces"
            : "Model meshes"}
        tabindex="0"
        aria-multiselectable="true"
        aria-activedescendant={selection.mode === "node"
          ? domId(activeNodeId)
          : selection.mode === "surface"
            ? domId(lastActiveFaceId)
            : lastActiveMeshId
              ? domId(lastActiveMeshId)
              : undefined}
        aria-keyshortcuts={selection.mode === "node"
          ? "ArrowLeft ArrowRight Escape"
          : selection.mode === "surface"
            ? "ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter Space Escape"
            : "ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter Space Escape"}
        onclick={stageClick}
        onkeydown={stageKey}
        onpointermove={(event) => {
          const point = stagePoint(event);
          const hit = point
            ? hitTestElement(
                model,
                point,
                selection.mode,
                nodePickRadius,
                faces,
              )
            : null;
          if (hit) selection.setHover(hit);
          else selection.clearHover();
        }}
        onpointerleave={() => selection.clearHover()}
      >
        {#if selection.mode === "node"}
          {#each model.nodes as node}
            <div
              class="sr-only"
              id={domId(node.id)}
              role="option"
              tabindex="-1"
              aria-selected={selection.isSelected(nodeRef(node.id))}
            >
              {node.id}
            </div>
          {/each}
        {:else if selection.mode === "surface"}
          {#each faces as face, i}
            <div
              class="sr-only"
              id={domId(face.id)}
              role="option"
              tabindex="-1"
              aria-selected={selection.isSelected(surfaceRef(face.id))}
            >
              Face {i + 1}, {face.side}, LCH step {face.shade}
            </div>
          {/each}
        {:else}
          {#each meshGeometry as mesh}
            <div
              class="sr-only"
              id={domId(mesh.id)}
              role="option"
              tabindex="-1"
              aria-selected={selection.isSelected(meshRef(mesh.id))}
            >
              {mesh.id === PRIMARY_BODY_ID ? "Primary body" : mesh.id}
            </div>
          {/each}
        {/if}
        <svg
          aria-hidden="true"
          width="100%"
          height="100%"
          viewBox={`${-stageWidth / editorScale / 2} ${-stageHeight / editorScale / 2} ${stageWidth / editorScale} ${stageHeight / editorScale}`}
        >
          <title>Model selection</title>
          {#if selection.mode === "node"}
            {#each model.nodes as node}
              <circle
                class="node"
                data-node-id={node.id}
                cx={node.x}
                cy={node.y}
                r={4 / editorScale}
                class:selected={selection.isSelected(nodeRef(node.id))}
                class:hovered={selection.isHover(nodeRef(node.id))}
              />
            {/each}
          {:else if selection.mode === "surface"}
            {#each faces as face}
              {@const selected = selection.isSelected(surfaceRef(face.id))}
              {@const active =
                activeUnit.has(face.id) && selection.current.length === 0}
              {@const hovered = hoveredUnit.has(face.id)}
              {@const edges = panelFaceEdges.get(face.id)}
              <polygon
                data-face-id={face.id}
                points={face.vertices.map((v) => `${v.x},${v.y}`).join(" ")}
                class:in-panel={!!edges}
                class:selected
                class:active
                class:hovered
              />
              {#if edges}
                <path
                  class="edges"
                  d={edgePath(edges)}
                  class:selected
                  class:active
                  class:hovered
                />
              {/if}
            {/each}
            {#each innerEdgeLines as edge}
              <path
                class="inner-edge"
                data-inner-edge
                d={edge.d}
                class:selected={selection.isSelected(surfaceRef(edge.face))}
                class:active={activeUnit.has(edge.face) &&
                  selection.current.length === 0}
                class:hovered={hoveredUnit.has(edge.face)}
              />
            {/each}
            {#if selectedFace}
              <circle
                class="centroid"
                cx={faceCentroid(selectedFace).x}
                cy={faceCentroid(selectedFace).y}
                r="0.35"
              />
            {/if}
          {:else}
            {#each meshGeometry as mesh}
              <g data-mesh-id={mesh.id}>
                {#each mesh.shapes as shape}
                  <polygon
                    points={shape.map((v) => `${v.x},${v.y}`).join(" ")}
                    class:selected={selection.isSelected(meshRef(mesh.id))}
                    class:hovered={selection.isHover(meshRef(mesh.id))}
                  />
                {/each}
                {#if selection.isSelected(meshRef(mesh.id)) && mesh.bounds}
                  <rect
                    class="frame"
                    x={mesh.bounds.minX}
                    y={mesh.bounds.minY}
                    width={mesh.bounds.width}
                    height={mesh.bounds.length}
                  />
                {/if}
              </g>
            {/each}
          {/if}
        </svg>
      </div>
    </div>
  {/snippet}
  {#snippet sidesheets()}
    {#snippet toolOptionsContent()}
      <div class="sheet-layout" bind:this={toolOptions}>
        <div class="tool-pane">
          <SideSheetSection title={activeTool.label}>
            {#if selection.mode === "node"}
              {#each nodeOptions as option (option.axis)}
                <!-- Keys bubble from the slider's native input. -->
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                  class="option"
                  onkeydowncapture={(event) => stepOffStep(event, option)}
                  onpointerdowncapture={(event) =>
                    startOptionDrag(event, option)}
                >
                  <RingSlider
                    bind:value={
                      () =>
                        option.shown.kind === "none" ? 0 : option.shown.value,
                      (value) => setNodeOption(option.axis, value)
                    }
                    min={option.min}
                    max={option.max}
                    step={option.step}
                    label={option.label}
                    unit="u"
                    digits={digitsFor(
                      option.shown.kind === "none" ? 0 : option.shown.value,
                      option.step,
                      option.axis === "z" ? 1 : 2,
                    )}
                    valueText={option.shown.kind === "none"
                      ? ""
                      : option.shown.kind === "mixed"
                        ? "Mixed"
                        : undefined}
                    disabled={option.shown.kind === "none" || option.locked}
                  />
                </div>
              {/each}
            {:else if selection.mode === "surface"}
              <ActionGroup label="Surface options">
                <button
                  type="button"
                  class="btn btn-normal"
                  class:btn-blocked={linkStatus === "refused"}
                  aria-disabled={linkStatus === "available"
                    ? undefined
                    : "true"}
                  aria-describedby={linkStatus === "refused"
                    ? "ship-cad-link-refused"
                    : undefined}
                  onclick={chooseLink}
                >
                  Link
                </button>
                <button
                  type="button"
                  class="btn btn-normal"
                  aria-disabled={unlinkAvailable ? undefined : "true"}
                  onclick={chooseUnlink}
                >
                  Unlink
                </button>
              </ActionGroup>
              {#if linkStatus === "refused"}
                <p class="refusal" id="ship-cad-link-refused">
                  These faces can't share a plane within the height range.
                </p>
              {/if}
            {:else}
              <p class="empty">No options</p>
            {/if}
          </SideSheetSection>
        </div>
        <BackdropSection
          {backdrop}
          stage={() => ({
            width: stageWidth,
            height: stageHeight,
            scale: editorScale,
          })}
        />
      </div>
    {/snippet}
    <SideSheetDock
      sheets={[
        {
          id: "tool-options",
          title: "Tool options",
          label: "Tool options",
          content: toolOptionsContent,
        },
      ]}
    />
  {/snippet}
</WorkbenchShell>
<style>
/* The tool pane fills the sheet above Backdrop and scrolls on its own, so
   Backdrop stays at the bottom of the sheet. */
.sheet-layout {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.tool-pane {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
.node {
  fill: var(--color-void);
  stroke: var(--color-text-muted);
  stroke-width: 1.5px;
  vector-effect: non-scaling-stroke;
}
.node.selected {
  fill: var(--color-selected);
  stroke: var(--color-selected);
}
.node.hovered {
  stroke: var(--color-text);
  stroke-width: 3px;
}
.node.selected.hovered {
  fill: var(--color-selected);
  stroke: var(--color-text);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.selector {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.selector:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.selector polygon {
  fill: transparent;
}
.selector polygon.hovered {
  fill: color-mix(in lch, var(--color-text) 12%, transparent);
}
.selector polygon.selected {
  fill: color-mix(in lch, var(--color-selected) 18%, transparent);
}
.selector polygon.selected.hovered {
  fill: color-mix(in lch, var(--color-selected) 28%, transparent);
}
/* A shape's outline, or for a panel face its edges other than inner edges,
   which the panel draws dashed over every face in each state. */
.selector :is(polygon:not(.in-panel), .edges, .inner-edge) {
  stroke: var(--color-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
.selector :is(.edges, .inner-edge) {
  fill: none;
  pointer-events: none;
}
.selector .inner-edge {
  stroke-dasharray: 3 3;
}
.selector :is(polygon:not(.in-panel), .edges, .inner-edge).selected {
  stroke: var(--color-selected);
  stroke-width: 1.5;
}
.selector :is(polygon:not(.in-panel), .edges, .inner-edge).selected.hovered {
  stroke: var(--color-text);
  stroke-width: 2px;
}
/* The keyboard position's unit, shown while nothing is selected: a heavier
   focus-ring stroke. Its outer edges stay solid and its inner edges keep
   their dash, so only inner edges are ever dashed. */
.selector:focus-visible
  :is(polygon:not(.in-panel), .edges, .inner-edge).active {
  stroke: var(--color-focus-ring);
  stroke-width: var(--focus-ring-width);
}
.centroid {
  fill: var(--color-selected);
  pointer-events: none;
}
.frame {
  fill: none;
  stroke: var(--color-selected);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.frame {
  stroke-dasharray: 3 3;
}
.option {
  display: contents;
}
.empty {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  margin: 0;
}
.refusal {
  color: var(--color-text);
  font-size: var(--font-size-caption);
  margin: 0;
}

.editor {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--color-void);
}
.editor canvas {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}
.bow {
  position: absolute;
  top: var(--spacing-sm);
  left: 50%;
  transform: translateX(-50%);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  pointer-events: none;
}
.shoulder-handle {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-action);
  cursor: ew-resize;
  touch-action: none;
}
.shoulder-handle span {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 2px solid var(--color-action);
  border-radius: 50%;
  background: var(--color-void);
}
.shoulder-handle:hover span,
.shoulder-handle.dragging span {
  background: var(--color-elev-3);
}
.shoulder-handle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
}
.flight-previews {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 2;
  pointer-events: none;
}
.preview-icon {
  font: 10px var(--font-family-ui);
}
</style>
