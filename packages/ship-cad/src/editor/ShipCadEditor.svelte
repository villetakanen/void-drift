<script lang="ts">
import { COLOR } from "@void-drift/core";
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";
import CommandBar from "@void-drift/design-system/CommandBar.svelte";
import type { CockpitId } from "@void-drift/design-system/cockpits";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheetDock from "@void-drift/design-system/SideSheetDock.svelte";
import SideSheetList from "@void-drift/design-system/SideSheetList.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggleRail from "@void-drift/design-system/ToolToggleRail.svelte";
import type { ToolRailItem } from "@void-drift/design-system/tool-rail";
import { SLOT_STYLE } from "@void-drift/mode-a";
import { tick } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
import { activeGeometry } from "../lib/active-geometry";
import {
  type AddFacePoint,
  assessAddFace,
  snapAddFacePosition,
} from "../lib/add-face";
import { faceCentroid } from "../lib/body";
import { drawCircle } from "../lib/circle-art";
import { getCockpit } from "../lib/cockpit-catalog";
import { colormaps, rampStops } from "../lib/colormaps";
import { curveControl } from "../lib/curve-geometry";
import { canMove } from "../lib/mesh-order";
import { projectMeshStamp } from "../lib/mesh-stamp-projection";
import { captureMeshBaseline, type MeshBaseline } from "../lib/mesh-transform";
import { fillGroups, type ResolvedFace, resolveFaces } from "../lib/model";
import {
  type CockpitPart,
  type ColormapId,
  cockpitPartSchema,
  DEFAULT_LIGHT,
  MESH_MOVE_Y_MAX,
  MESH_MOVE_Y_MIN,
  MESH_MOVE_Y_STEP,
  MESH_SCALE_MAX,
  MESH_SCALE_MIN,
  MESH_SCALE_REST,
  MESH_SCALE_STEP,
  MIRROR_X_MIN,
  type Model,
  NAME_MAX,
  NEW_DESIGN_LIGHT,
  type NodeAxis,
  X_MAX,
  X_MIN,
} from "../lib/model-schema";
import { AXIS_LIMITS, axisValue, readout } from "../lib/node-position";
import { faceExtrema, outlineData, traceOutline } from "../lib/outline";
import { canUnlink, linkState } from "../lib/panels";
import { removeFootprint as footprintOf, removeFace } from "../lib/remove-face";
import { hasOpaqueLayers } from "../lib/saved-model";
import {
  hitTestElement,
  listElements,
  openingSelection,
} from "../lib/selection-model";
import type { ElementRef, SelectionMode } from "../lib/selection-schema";
import {
  listSplitEdges,
  previewSplitEdge,
  type SplitEdge,
} from "../lib/split-edge";
import {
  drawStabilizerHardware,
  hitsStabilizerHousing,
} from "../lib/stabilizer-art";
import {
  boundedStepFrom,
  dragFrom,
  isOffStep,
  stepFrom,
} from "../lib/step-from";
import {
  innerEdges,
  outerEdgesOfPanelFaces,
  stepStop,
  surfaceOrientation,
  surfaceStops,
  surfaceUnit,
  unitStop,
} from "../lib/surface-units";
import { toSvgMaster } from "../lib/svg-master";
import {
  dragView,
  emptyWheelZoom,
  fitView,
  screenToCad,
  scrollView,
  type View,
  wheelZoomStep,
  zoomView,
} from "../lib/view";
import { LEGACY_TO_WU } from "../lib/world-units";
import {
  isEditableShortcutTarget,
  matchToolRailShortcut,
} from "../ui/tool-rail";
import WorkbenchShell from "../ui/WorkbenchShell.svelte";
import { addFacePointAt, centrelineDistanceCss } from "./add-face-placement";
import BackdropLayers from "./BackdropLayers.svelte";
import BackdropSection from "./BackdropSection.svelte";
import { BackdropState } from "./backdrop-state.svelte";
import { drawCockpit, subscribeCockpitImages } from "./cockpit-images";
import {
  aimAt,
  type CurveAim,
  curveEnds,
  curveOptions,
  curvePath,
  pullAxis,
  refinementOptions,
  segmentScale,
  unavailableSweep,
} from "./curve-placement";
import { DesignStorage } from "./design-storage";
import FlightPreview from "./FlightPreview.svelte";
import { importStamp } from "./import-stamp";
import LightHandle from "./LightHandle.svelte";
import { directionStep } from "./light-direction";
import {
  type NodeDrag,
  SHOULDER_HANDLE_NODE,
  ShipCadModelState,
} from "./model-state.svelte";
import NodeProfiles from "./NodeProfiles.svelte";
import PlacedLayerRange from "./PlacedLayerRange.svelte";
import StabilizerLayer from "./StabilizerLayer.svelte";
import { ShipCadSelection, setSelection } from "./selection-state.svelte";
import { hitSplitEdge } from "./split-edge-placement";
import { drawStabilizerPlumes } from "./stabilizer-plumes";
import { stabilizerPreview as calculateStabilizerPreview } from "./stabilizer-preview";
import { intersects, stageGeometry } from "./stage-geometry";
import { StampImages } from "./stamp-images";

let {
  cockpits = [],
  draftEnabled = true,
}: { cockpits?: CockpitPart[]; draftEnabled?: boolean } = $props();
// Placed cockpits are external input: parse them before they join the model.
const initialCockpits = () =>
  cockpits.map((cockpit) => cockpitPartSchema.parse(cockpit));
type Tool =
  | SelectionMode
  | "color"
  | "light"
  | "stabilizers"
  | "add-face"
  | "remove-face"
  | "split-edge"
  | "curve-edge";
const tools: readonly ToolRailItem<Tool>[] = [
  { id: "node", label: "Select Node", shortcut: "N" },
  { id: "surface", label: "Select Surface", shortcut: "S" },
  { id: "mesh", label: "Select Layer", shortcut: "M" },
  { id: "color", label: "Color" },
  { id: "light", label: "Light" },
  { id: "stabilizers", label: "Stabilizers" },
];
let lighting = $state(false);
let stabilizing = $state(false);
let selectedStabilizer = $state<number | null>(null);
let stabilizerPreview = $state<"idle" | "left" | "right">("idle");
let stabilizerDrag: {
  pointer: number;
  index: number;
  side: number;
  aim: boolean;
  offsetX: number;
  offsetY: number;
} | null = null;

let lightPointer = $state<number | null>(null);
let lightHandle = $state<HTMLDivElement>();
let rangePointer: number | null = null;
let gesturePointer: number | null = null;
let cancelledRange: HTMLInputElement | null = null;
let rangeInput: HTMLInputElement | null = null;
let rangeStart = "";
function setFacetResponse(value: string) {
  modelState.setLight({
    response: value === "Balanced" ? "balanced" : "classic",
  });
}

function leaveLight() {
  if (lightPointer !== null) {
    cancelledStagePointer = lightPointer;
    if (lightHandle?.hasPointerCapture(lightPointer))
      lightHandle.releasePointerCapture(lightPointer);
    lightPointer = null;
  }
  lighting = false;
}
let coloring = $state(false);
let addingFace = $state(false);
let removingFace = $state(false);
let splittingEdge = $state(false);
let splitAim = $state<{
  edge: SplitEdge;
  ratio: number;
  source: "pointer" | "keyboard";
} | null>(null);
let removeSelected = $state<string | null>(null);
let removeAim = $state<string | null>(null);
let removeAimSource = $state<"pointer" | "keyboard" | null>(null);
let pending = $state<AddFacePoint[]>([]);
let candidate = $state<AddFacePoint | null>(null);
let keyboardPosition = $state({ x: 0, y: 0 });
let operation = $state(0);
const operationPrefix = `add-face-${crypto.randomUUID()}`;
let shoulderHandle = $state<HTMLDivElement>();
type PreviewId = "1x" | "2x" | "4x" | "8x";
const previewItems: readonly ToolRailItem<PreviewId>[] = [
  { id: "1x", label: "1× preview" },
  { id: "2x", label: "2× preview" },
  { id: "4x", label: "4× preview" },
  { id: "8x", label: "8× preview" },
];
let reference = $state<"" | "wasp" | "fighter-mk2">("");
let visiblePreviews = $state<PreviewId[]>(["1x", "2x", "4x", "8x"]);
let toolRail: { containsFocus(): boolean; focusSelected(): void } | undefined;
let buildRail = $state<{ containsFocus(): boolean; focusSelected(): void }>();
let selector = $state<HTMLDivElement>();
let view = $state<View>({ level: 8, centre: { x: 0, y: 0 } });
const editorScale = $derived(view.level);
let fitted = false;
let panArmed = $state(false);
let panDrag = $state<{ id: number; x: number; y: number; start: View } | null>(
  null,
);
let suppressClick = false;
let stagePointer: number | null = null;
let cancelledStagePointer: number | null = null;
let wheelState = emptyWheelZoom();
let pointerPosition: { clientX: number; clientY: number } | null = null;
let pointerCandidate = false;
// Capture release can dispatch a leave after the drag has ended.
let deferPanLeave = false;
let buttonsDown = 0;
// What shows behind the model; display only, for the page session.
const backdrop = new BackdropState();
let stageWidth = $state(960);
let stageHeight = $state(640);
let stageElement = $state<HTMLDivElement>();
let editorCanvas = $state<HTMLCanvasElement>();
let toolOptions = $state<HTMLDivElement>();
let sheetDock: {
  restore: (id: string) => void;
  isRestoreFocused: (id: string) => boolean;
};
let placedLayerDrag = $state<{
  id: string;
  pointer: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
} | null>(null);
function cancelPlacedLayerDrag() {
  const pointer = placedLayerDrag?.pointer;
  placedLayerDrag = null;
  if (pointer !== undefined && selector?.hasPointerCapture(pointer))
    selector.releasePointerCapture(pointer);
}
function startPlacedLayerDrag(event: PointerEvent) {
  if (
    event.button !== 0 ||
    event.shiftKey ||
    panArmed ||
    selection.mode !== "mesh" ||
    coloring ||
    addingFace ||
    removingFace ||
    splittingEdge
  )
    return;
  const point = stagePoint(event);
  const hit = point && selectionHit(point);
  const part = model.parts.find((item) => item.id === hit?.id);
  if (!point || !part || part.kind === "mesh") return;
  selectMesh(part.id);
  selector?.focus();
  if (gesturePointer !== null) return;
  gesturePointer = event.pointerId;
  modelState.beginGesture();
  placedLayerDrag = {
    id: part.id,
    pointer: event.pointerId,
    x: part.x - point.x,
    y: part.y - point.y,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
  };
  selector?.setPointerCapture(event.pointerId);
}
function movePlacedLayerDrag(event: PointerEvent) {
  if (!placedLayerDrag || placedLayerDrag.pointer !== event.pointerId) return;
  const point = stagePoint(event);
  if (!point) return;
  if (
    event.clientX !== placedLayerDrag.startX ||
    event.clientY !== placedLayerDrag.startY
  )
    placedLayerDrag.moved = true;
  if (placedLayerDrag.moved)
    modelState.movePlacedLayer(
      placedLayerDrag.id,
      point.x + placedLayerDrag.x,
      point.y + placedLayerDrag.y,
    );
}
function endPlacedLayerDrag(event: PointerEvent) {
  if (!placedLayerDrag || placedLayerDrag.pointer !== event.pointerId) return;
  suppressClick = event.type === "pointerup";
  cancelPlacedLayerDrag();
  const inside =
    event.type === "pointerup" &&
    selector?.contains(document.elementFromPoint(event.clientX, event.clientY));
  pointerCandidate = !!inside;
  pointerPosition = inside
    ? { clientX: event.clientX, clientY: event.clientY }
    : null;
  if (inside) refreshPointer();
  else selection.clearHover();
}
let pointerId: number | undefined;
let dragOffsetCad = 0;
// The shoulder drag's edit session, from press to release.
let shoulderDrag = $state<NodeDrag | undefined>();
// The one owner of model changes: it revalidates the selection in the same
// mutation that commits a change. The closure runs only after both exist.
const storage = () => window.localStorage;
const library = draftEnabled ? DesignStorage.open(storage) : null;
const initialDesign = library?.active ?? 1;
let activeDesign = $state(initialDesign);
let designGeneration = 0;
let designEntries = $state.raw(
  library?.entries.map(({ id, status }) => ({ id, status })) ?? [],
);
let storageFailed = $state(library?.failed ?? false);
const sessionModels = new Map<number, Model>();
for (const entry of library?.entries ?? [])
  if (entry.model) sessionModels.set(entry.id, entry.model);
function createModelState(designId: number, restored: Model | null) {
  return new ShipCadModelState(
    () => selection.revalidate(),
    initialCockpits(),
    restored,
    (next) => {
      sessionModels.set(designId, next);
      if (library) {
        library.save(designId, next);
        storageFailed = library.failed;
      }
    },
  );
}
const initialModelState = createModelState(
  initialDesign,
  sessionModels.get(initialDesign) ?? null,
);
let modelState = $state.raw(initialModelState);
const modelStates = new Map<number, ShipCadModelState>([
  [initialDesign, initialModelState],
]);
sessionModels.set(initialDesign, initialModelState.model);
if (!designEntries.some((entry) => entry.id === initialDesign))
  designEntries = [...designEntries, { id: initialDesign, status: "valid" }];
const model = $derived(modelState.model);
const stabilizerResult = $derived(
  calculateStabilizerPreview(model.stabilizers ?? [], stabilizerPreview),
);
const selectedPair = $derived(
  selectedStabilizer === null
    ? undefined
    : model.stabilizers?.[selectedStabilizer],
);

const incompleteArtwork = $derived(hasOpaqueLayers(model));
let incompleteDownloads = $state(0);
const openingLayer = () =>
  model.parts.find((part) => part.kind === "mesh")?.id ??
  model.parts[0]?.id ??
  null;
let activeLayerId = $state<string | null>(openingLayer());
const activeLayer = $derived(
  model.parts.find((part) => part.id === activeLayerId) ?? null,
);
const geometry = $derived(activeGeometry(model, activeLayerId));
const layerLabels = $derived.by(() => {
  const names = model.parts.map((part) => part.name.replace(/\s+/g, " "));
  const reserved = new Set(names);
  const used = new Set<string>();
  return names.map((name) => {
    let label = name;
    if (used.has(label)) {
      let suffix = 2;
      do label = `${name} (${suffix++})`;
      while (reserved.has(label) || used.has(label));
    }
    used.add(label);
    return label;
  });
});
const splitEdges = $derived(listSplitEdges(geometry));
const removeFootprint = $derived(
  removeSelected ? footprintOf(geometry, removeSelected) : new Set<string>(),
);
const removeBlocked = $derived(
  removeSelected !== null && removeFace(model, removeSelected) === model,
);
const removeSelectedUnit = $derived(
  new Set(removeSelected ? surfaceUnit(geometry, removeSelected) : []),
);
const removeAimUnit = $derived(
  new Set(removeAim ? surfaceUnit(geometry, removeAim) : []),
);
let curving = $state(false);
let curveAim = $state.raw<CurveAim | null>(null);
let curveSelected = $state.raw<CurveAim | null>(null);
let curveReason = $state<string | null>(null);
let refinement = $state.raw<CurveAim | null>(null);
let refinementValid = $state(false);
let refinementPointer: number | null = null;
let dragEnd = 0;
let segmentStart: {
  x: number;
  y: number;
  scale: number;
  aim: CurveAim;
} | null = null;
const selectedCurve = $derived(refinement ?? curveSelected);
const refinementChoices = $derived(
  selectedCurve ? refinementOptions(geometry, selectedCurve.target) : [],
);
function changeReach(aim: CurveAim, index: number, reach: number) {
  const c = aim.target;
  if (index === 1 && c.second) {
    previewRefinement(
      { ...aim, target: { ...c, second: { ...c.second, reach } } },
      c.reach,
    );
  } else previewRefinement(aim, reach);
}
function previewRefinement(target: CurveAim, reach: number) {
  if (!modelState.inGesture) modelState.beginGesture();
  refinement = target;
  curveAim = target;
  const requested = target.target.second?.reach ?? reach;
  if (
    !Number.isFinite(reach) ||
    reach <= 0 ||
    !Number.isFinite(requested) ||
    requested <= 0
  ) {
    refinementValid = false;
    curveReason =
      Number.isFinite(reach) && Number.isFinite(requested)
        ? `The ${unavailableSweep(geometry, target.target)} sweep is unavailable.`
        : "Enter a valid reach.";
    return;
  }
  curveReason = modelState.previewCurve(target.target, reach);
  const actual = modelState.model.faces
    .flatMap((face) => face.curves ?? [])
    .find(
      (curve) =>
        curve.smooth === target.target.smooth &&
        curve.corner === target.target.corner &&
        curve.guide === target.target.guide &&
        curve.second?.guide === target.target.second?.guide,
    );
  if (actual) refinement = curveAim = { target: actual, curved: true };
  refinementValid = !!actual;
}
function cancelRefinement() {
  const pointer = refinementPointer;
  refinementPointer = null;
  if (pointer !== null) {
    gesturePointer = null;
    if (selector?.hasPointerCapture(pointer))
      selector.releasePointerCapture(pointer);
  }
  releaseGestureWaiters();
  modelState.cancelGesture();
  refinement = null;
  curveAim = curveSelected;
  curveReason = null;
}

let curveKeyboard = $state(false);
let pull = $state.raw<{
  aim: CurveAim;
  axis: ReturnType<typeof pullAxis>;
  pointer: number | null;
  start: { x: number; y: number };
  reach: number;
} | null>(null);
const curves = $derived(curveOptions(geometry));
const curveIndex = $derived(
  curves.findIndex(
    ({ target }) =>
      target.smooth === curveAim?.target.smooth &&
      target.corner === curveAim?.target.corner,
  ),
);
function clearCurve() {
  if (refinement || refinementPointer !== null) cancelRefinement();
  const pointer = pull?.pointer;
  pull = null;
  curveSelected = null;
  refinement = null;
  curveAim = null;
  curveKeyboard = false;
  curveReason = null;
  if (pointer != null) {
    gesturePointer = null;
    if (selector?.hasPointerCapture(pointer))
      selector.releasePointerCapture(pointer);
  }
}
function leaveCurve() {
  if (curving && !curveKeyboard && !pull && !curveSelected) {
    curveAim = null;
    curveReason = null;
  }
}
function hoverCurve(point: { x: number; y: number } | null, press = false) {
  if (pull || (!press && curveSelected)) return;
  curveKeyboard = false;
  const hit =
    point && hitSplitEdge(geometry, geometryFaces, point, 10 / editorScale);
  curveAim = hit && aimAt(curves, hit.edge, hit.ratio);
  curveReason =
    hit && !curveAim
      ? "Choose an exposed edge whose nearer end has one straight, non-collinear boundary guide that stays straight on both sides."
      : null;
}
function lockCurve(pointer: number | null, start = { x: 0, y: 0 }) {
  if (!curveAim || modelState.inGesture) return;
  if (curveAim.curved) {
    curveSelected = curveAim;
    return;
  }
  pull = {
    aim: curveAim,
    axis: pullAxis(geometry, curveAim.target),
    pointer,
    start,
    reach: 0,
  };
  modelState.beginGesture();
  if (pointer !== null) {
    gesturePointer = pointer;
    selector?.setPointerCapture(pointer);
  }
}
function startCurve(event: PointerEvent) {
  if (
    event.button !== 0 ||
    panDrag ||
    pull ||
    gesturePointer !== null ||
    !event.isPrimary
  )
    return;
  const point = stagePoint(event);
  if (!point) return;
  event.preventDefault();
  selector?.focus();
  segmentStart = null;
  dragEnd = -1;
  if (selectedCurve) {
    const handles = curveEnds(selectedCurve.target).map((end) => {
      const p = curveControl(end, geometry.nodes);
      return Math.hypot(point.x - p.x, point.y - p.y);
    });
    const nearest = Math.min(...handles);
    if (nearest <= 10 / editorScale) dragEnd = handles.indexOf(nearest);
    else if (selectedCurve.target.second) {
      const hit = hitSplitEdge(
        geometry,
        geometryFaces,
        point,
        10 / editorScale,
      );
      if (
        hit?.edge.includes(selectedCurve.target.smooth) &&
        hit.edge.includes(selectedCurve.target.corner)
      )
        segmentStart = {
          x: event.clientX,
          y: event.clientY,
          scale: editorScale,
          aim: selectedCurve,
        };
    }
    if (dragEnd < 0 && !segmentStart && refinement) cancelRefinement();
  }
  if (dragEnd < 0 && !segmentStart) {
    curveSelected = null;
    hoverCurve(point, true);
    lockCurve(event.pointerId, point);
    if (curveAim?.curved && curveAim.target.second)
      segmentStart = {
        x: event.clientX,
        y: event.clientY,
        scale: editorScale,
        aim: curveAim,
      };
  }
  if (dragEnd >= 0 || segmentStart) {
    refinementPointer = gesturePointer = event.pointerId;
    selector?.setPointerCapture(event.pointerId);
  }
}
function moveCurve(event: PointerEvent) {
  const point = stagePoint(event);
  if (refinementPointer === event.pointerId && point && selectedCurve) {
    if (segmentStart) {
      // Tool options can move the stage between press and release.
      const { aim, x, y, scale } = segmentStart;
      const c = aim.target;
      const dx = event.clientX - x,
        dy = event.clientY - y;
      if (!c.second || (!refinement && Math.hypot(dx, dy) < 2)) return;
      const factor = segmentScale(
        geometry,
        c,
        { x: 0, y: 0 },
        { x: dx / scale, y: dy / scale },
      );
      previewRefinement(
        {
          ...aim,
          target: {
            ...c,
            second: { ...c.second, reach: c.second.reach * factor },
          },
        },
        c.reach * factor,
      );
      return;
    }
    const target = curveEnds(selectedCurve.target)[dragEnd];
    const smooth = nodeById.get(target.smooth);
    const guide = nodeById.get(target.guide);
    if (smooth && guide) {
      const x = smooth.x - guide.x,
        y = smooth.y - guide.y;
      changeReach(
        selectedCurve,
        dragEnd,
        ((point.x - smooth.x) * x + (point.y - smooth.y) * y) / (x * x + y * y),
      );
    }
  } else if (!pull) hoverCurve(point);
  else if (point && pull.pointer === event.pointerId)
    curveReason = modelState.previewCurve(
      pull.aim.target,
      pull.axis.project(pull.start, point),
    );
}
function finishCurve() {
  if (refinementPointer !== null) {
    const pointer = refinementPointer;
    refinementPointer = null;
    if (selector?.hasPointerCapture(pointer))
      selector.releasePointerCapture(pointer);
    gesturePointer = null;
    return;
  }
  const keyboard = curveKeyboard;
  const aim = pull?.aim;
  modelState.finishGesture();
  releaseGestureWaiters();
  clearCurve();
  if (keyboard && aim) {
    curveKeyboard = true;
    curveAim =
      curves.find(
        ({ target }) =>
          target.smooth === aim.target.smooth &&
          target.corner === aim.target.corner,
      ) ?? null;
  }
}
function curveKey(event: KeyboardEvent) {
  const key = event.key;
  if (
    ![
      "Escape",
      "Enter",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(key)
  )
    return;
  event.preventDefault();
  pointerCandidate = false;
  if (key === "Escape") {
    if (refinement) cancelRefinement();
    else clearCurve();
  } else if (pull) {
    if (pull.pointer !== null) return;
    if (key === "Enter" && !event.repeat) finishCurve();
    else if (key === "ArrowUp" || key === "ArrowDown") {
      const reach = Math.max(
        0,
        pull.reach + (key === "ArrowUp" ? 1 : -1) * pull.axis.step,
      );
      const target = pull.aim.target;
      curveReason = modelState.previewCurve(target, reach);
      const actual = geometry.faces
        .flatMap((f) => f.curves ?? [])
        .find((c) => c.smooth === target.smooth && c.corner === target.corner);
      pull = { ...pull, reach: actual?.reach ?? 0 };
    }
  } else if (key === "Enter") {
    if (curveKeyboard && !event.repeat) lockCurve(null);
  } else {
    curveSelected = null;
    curveReason = null;
    const forward = key === "ArrowRight" || key === "ArrowDown";
    const i =
      curveIndex < 0
        ? forward
          ? 0
          : curves.length - 1
        : Math.max(
            0,
            Math.min(curves.length - 1, curveIndex + (forward ? 1 : -1)),
          );
    curveKeyboard = true;
    curveAim = curves[i] ?? null;
  }
}

const buildTools = $derived<readonly ToolRailItem<Tool>[]>([
  {
    id: "add-face",
    label: "Add Face",
    shortcut: "F",
    disabled: activeLayer?.kind !== "mesh",
  },
  {
    id: "remove-face",
    label: "Remove Face",
    shortcut: "R",
    disabled: !geometry.faces.length,
  },
  {
    id: "split-edge",
    label: "Split Edge",
    shortcut: "E",
    disabled: !geometry.faces.length,
  },
  { id: "curve-edge", label: "Curve Edge", disabled: !curves.length },
]);
const toolGroups = $derived([
  { id: "selection", label: "Selection mode", items: tools },
  { id: "build", label: "Build", items: buildTools },
  { id: "previews", label: "Zoom previews", items: previewItems },
] as const);
const shoulderWidth = $derived(modelState.shoulderWidth);
// Every face with its derived vertices, side, shade step and colour.
const faces = $derived(resolveFaces(model));
// Match the SVG master's ordered per-mesh faces, independently of fill grouping.
const projectedStamps = $derived.by(() => {
  const result = new Map<
    string,
    { dataUrl: string; pieces: ReturnType<typeof projectMeshStamp> }[]
  >();
  for (const part of model.parts) {
    if (part.kind !== "mesh" || !part.stamps?.length) continue;
    const meshFaces = faces.filter((face) => face.mesh === part.id);
    result.set(
      part.id,
      part.stamps.map((stamp) => ({
        dataUrl: stamp.dataUrl,
        pieces: projectMeshStamp(meshFaces, stamp),
      })),
    );
  }
  return result;
});
// The faces as the previews fill them: each panel as one shape.
const previewGroups = $derived(fillGroups(model, faces));
const previewItemsOrdered = $derived(
  model.parts.map((part) => {
    if (part.kind === "cockpit") return { kind: part.kind, part };
    if (part.kind === "circle") return { kind: part.kind, part };
    return {
      kind: "mesh" as const,
      groups: previewGroups.filter((group) => group[0]?.mesh === part.id),
      stamps: projectedStamps.get(part.id) ?? [],
    };
  }),
);
const stampImages = new StampImages();
let stampVersion = $state(0);
let selectedStampId = $state<string | null>(null);
let stampError = $state("");
let importGeneration = 0;
let gestureWaiters: Array<() => void> = [];
function releaseGestureWaiters() {
  const waiters = gestureWaiters;
  gestureWaiters = [];
  for (const resolve of waiters) resolve();
}
let editorMounted = true;
const selectedStamp = $derived(
  activeLayer?.kind === "mesh"
    ? activeLayer.stamps?.find((stamp) => stamp.id === selectedStampId)
    : undefined,
);
$effect(() => {
  stampImages.retain(
    model.parts.flatMap((part) =>
      part.kind === "mesh"
        ? (part.stamps ?? []).map((stamp) => stamp.dataUrl)
        : [],
    ),
  );
});
$effect(() => {
  const unsubscribe = stampImages.subscribe(() => stampVersion++);
  return () => {
    editorMounted = false;
    importGeneration++;
    releaseGestureWaiters();
    unsubscribe();
    stampImages.clear();
  };
});
async function chooseStamp(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || activeLayer?.kind !== "mesh" || !geometryFaces.length) return;
  const meshId = activeLayer.id;
  const generation = ++importGeneration;
  stampError = "";
  try {
    const image = await importStamp(file);
    if (modelState.inGesture)
      await new Promise<void>((resolve) => gestureWaiters.push(resolve));
    if (!editorMounted || generation !== importGeneration) return;
    const relevant = () =>
      generation === importGeneration &&
      activeLayerId === meshId &&
      selection.mode === "mesh";
    const face = resolveFaces(model, meshId)[0];
    if (!face) {
      if (relevant()) stampError = "Could not add artwork to this mesh.";
      return;
    }
    const centre = faceCentroid(face);
    const xs = faceExtrema(face).map((v) => v.x);
    const ys = faceExtrema(face).map((v) => v.y);
    const size = Math.max(
      0.5,
      Math.min(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...ys) - Math.min(...ys),
      ) * 0.6,
    );
    const ratio = image.width / image.height;
    const id = modelState.addMeshStamp(meshId, {
      name:
        file.name.replace(/\s+/g, " ").trim().slice(0, 32).trim() || "Artwork",
      dataUrl: image.dataUrl,
      x: centre.x,
      y: centre.y,
      width: size * Math.min(1, ratio),
      height: size * Math.min(1, 1 / ratio),
      rotation: 0,
    });
    if (relevant()) {
      if (id) selectedStampId = id;
      else stampError = "Could not add artwork to this mesh.";
    }
  } catch {
    if (
      editorMounted &&
      generation === importGeneration &&
      activeLayerId === meshId &&
      selection.mode === "mesh"
    )
      stampError =
        "Could not import this PNG or SVG. Check its format and size.";
  }
}
export function downloadMaster() {
  const url = URL.createObjectURL(
    new Blob([toSvgMaster(model)], { type: "image/svg+xml" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "ship.svg";
  if (incompleteArtwork) incompleteDownloads++;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let cockpitImageVersion = $state(0);
$effect(() => subscribeCockpitImages(() => cockpitImageVersion++));
// A DOM id derived from an element id by a stable, collision-free mapping:
// every character outside letters, digits and "-" becomes _<hex>_.
const domId = (id: string) =>
  `model-${id.replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}_`)}`;

const nodeRef = (id: string): ElementRef => ({ kind: "node", id });
const surfaceRef = (id: string): ElementRef => ({ kind: "surface", id });
const meshRef = (id: string): ElementRef => ({ kind: "mesh", id });
// Node pick radius: 8 CSS px in CAD units.
const nodePickRadius = $derived(8 / editorScale);

// The one live selection, offered to every workbench surface.
const selection = new ShipCadSelection(
  () => model,
  openingSelection(model),
  leaveLight,
);
setSelection(selection);

const shoulderNode = $derived(
  geometry.nodes.find((node) => node.id === SHOULDER_HANDLE_NODE),
);
const dragging = $derived(
  pull !== null ||
    lightPointer !== null ||
    placedLayerDrag !== null ||
    (shoulderNode !== undefined && shoulderDrag !== undefined),
);
const geometryFaces = $derived(
  faces.filter(
    (face) => face.mesh === activeLayer?.id && activeLayer.kind === "mesh",
  ),
);
function selectionHit(point: { x: number; y: number }) {
  return selection.mode === "mesh"
    ? hitTestElement(model, point, "mesh", nodePickRadius, faces, coloring)
    : hitTestElement(
        geometry,
        point,
        selection.mode,
        nodePickRadius,
        geometryFaces,
      );
}

// Keyboard positions survive clearing so arrow cycling can continue.
let lastNodeId = $state(model.nodes[0]?.id ?? "");
const activeNodeId = $derived.by(() => {
  const id =
    selection.mode === "node"
      ? (selection.current.at(-1)?.id ?? lastNodeId)
      : lastNodeId;
  return geometry.nodes.some((node) => node.id === id)
    ? id
    : geometry.nodes[0]?.id;
});
let lastFaceId = $state(faces[0]?.id ?? "");
let lastMeshId = $state(model.parts[0]?.id ?? "");
const selectableLayers = $derived(
  coloring
    ? model.parts.filter((part) => part.kind !== "cockpit")
    : model.parts,
);
const lastActiveMeshId = $derived(
  selectableLayers.some((part) => part.id === lastMeshId)
    ? lastMeshId
    : selectableLayers[0]?.id,
);
// Artwork bounds and selection marks follow the shared layer order.
const meshGeometry = $derived(stageGeometry(model, faces));
// The stored position can name a face the model no longer has; fall back to the
// first face then, without writing state. The position rests on the stop of
// the face's unit: a panel's first face in model face order.
const lastActiveFaceId = $derived(
  geometryFaces.some((face) => face.id === lastFaceId)
    ? unitStop(geometry, lastFaceId)
    : (geometryFaces[0]?.id ?? ""),
);
// Select Surface treats a panel's faces as one unit: the stage shows every
// face of the hover candidate's unit as hovered and of the keyboard position's
// unit as active.
const hoveredUnit = $derived(
  new Set(
    selection.mode === "surface" && selection.hover?.kind === "surface"
      ? surfaceUnit(geometry, selection.hover.id)
      : [],
  ),
);
const activeUnit = $derived(new Set(surfaceUnit(geometry, lastActiveFaceId)));
// A panel face's edges other than its inner edges, and the inner edges drawn
// dashed over every face.
const nodeById = $derived(new Map(model.nodes.map((node) => [node.id, node])));
const splitPreview = $derived(
  splittingEdge && splitAim
    ? previewSplitEdge(
        model,
        splitAim.edge,
        splitAim.ratio,
        `preview-${operationPrefix}`,
      )
    : null,
);
function aimSplit(point: { x: number; y: number } | null) {
  const hit = point
    ? hitSplitEdge(geometry, geometryFaces, point, 10 / editorScale)
    : null;
  splitAim = hit ? { ...hit, source: "pointer" } : null;
}
const panelFaceEdges = $derived(outerEdgesOfPanelFaces(geometry));
const edgePath = (
  edges: readonly { from: string; to: string }[],
  face?: ResolvedFace,
) =>
  edges
    .map(({ from, to }) => {
      const a = nodeById.get(from);
      const b = nodeById.get(to);
      const index =
        face?.vertices.findIndex(
          (v, i) =>
            v.control &&
            [from, to].includes(face.nodes[i]) &&
            [from, to].includes(face.nodes[(i + 1) % 3]),
        ) ?? -1;
      const vertex = face?.vertices[index];
      const controls = [vertex?.control, vertex?.control2].filter((c) => !!c);
      if (face?.nodes[index] !== from) controls.reverse();
      const command = controls.length === 2 ? "C" : controls.length ? "Q" : "L";
      return a && b
        ? `M${a.x},${a.y}${command}${controls.map((c) => `${c.x},${c.y}`).join(" ")} ${b.x},${b.y}`
        : "";
    })
    .join("");
const innerEdgeLines = $derived(
  innerEdges(geometry).map((edge) => ({
    face: edge.faces[0],
    d: edgePath([edge]),
  })),
);
// Where the UI reports a single element, use the most recently joined one.
const selectedFaceId = $derived(
  selection.mode === "surface" ? (selection.current.at(-1)?.id ?? null) : null,
);
const selectedFace = $derived(
  geometryFaces.find((face) => face.id === selectedFaceId) ?? null,
);
const colorChoices = (
  Object.entries(colormaps) as [ColormapId, (typeof colormaps)[ColormapId]][]
).map(([id, map]) => ({ id, ...map }));
const colorLabels = colorChoices.map((choice) => choice.label);
const selectedLayerIds = $derived(
  selection.mode === "mesh" ? selection.of("mesh").map((ref) => ref.id) : [],
);
const selectedLayers = $derived(
  model.parts.filter((part) => selectedLayerIds.includes(part.id)),
);
const selectedColorLayers = $derived(
  selectedLayers.filter((part) => part.kind !== "cockpit"),
);
const selectedColorLabel = $derived(
  selectedColorLayers.length &&
    selectedColorLayers.every(
      (part) => part.colormap === selectedColorLayers[0].colormap,
    )
    ? colormaps[selectedColorLayers[0].colormap].label
    : "",
);
// Tool options: the active tool's name and, in Select Node, the X, Y and Z
// height of the selected nodes.
const activeTool = $derived(
  curving
    ? buildTools[3]
    : addingFace
      ? buildTools[0]
      : removingFace
        ? buildTools[1]
        : splittingEdge
          ? buildTools[2]
          : (tools.find(
              (tool) =>
                tool.id ===
                (stabilizing
                  ? "stabilizers"
                  : lighting
                    ? "light"
                    : coloring
                      ? "color"
                      : selection.mode),
            ) ?? tools[0]),
);
const selectedNodeIds = $derived(
  selection.mode === "node"
    ? selection.current
        .filter(
          (ref) =>
            ref.kind === "node" &&
            geometry.nodes.some((node) => node.id === ref.id),
        )
        .map((ref) => ref.id)
    : [],
);
const selectedNodes = $derived(
  selectedNodeIds.flatMap(
    (id) => geometry.nodes.find((node) => node.id === id) ?? [],
  ),
);
const anyLocked = $derived(selectedNodes.some((node) => !!node.edgeLock));
const slideShown = $derived(
  readout(
    selectedNodes.length && selectedNodes.every((node) => !!node.edgeLock)
      ? selectedNodes.flatMap((node) =>
          node.edgeLock ? [node.edgeLock.t * 100] : [],
        )
      : [],
    5,
  ),
);
let slideDrag: { start: number | null; x: number; moved: number } | null = null;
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
    locked:
      anyLocked || (axis === "x" && selectedNodes.some((node) => !node.mirror)),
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
    gesturePointer === event.pointerId &&
    event.target instanceof HTMLInputElement &&
    event.target.type === "range";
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
  if (!geometry.faces.some((face) => face.id === id)) return;
  selection.replace(surfaceUnit(geometry, id).map(surfaceRef));
  if (selection.isSelected(surfaceRef(id))) lastFaceId = unitStop(geometry, id);
}
function stepFace(delta: number) {
  selectFace(stepStop(geometry, lastActiveFaceId, delta));
}
// Shift-click on a face toggles its whole unit.
function toggleFace(id: string) {
  if (!geometry.faces.some((face) => face.id === id)) return;
  const unit = surfaceUnit(geometry, id).map(surfaceRef);
  if (unit.every((ref) => selection.isSelected(ref))) selection.remove(unit);
  else selection.add(unit);
  if (selection.isSelected(surfaceRef(id))) lastFaceId = unitStop(geometry, id);
}
// Surface options: Link and Unlink for the selected faces, in selection order.
// Read from the surface selection itself, which a hover change leaves as it
// was, and kept while its faces are the same, so Link's plan reruns only when
// the selection or the model changes.
let lastSelectedFaceIds: string[] = [];
const selectedFaceIds = $derived.by(() => {
  const ids =
    selection.mode === "surface"
      ? selection
          .of("surface")
          .filter((ref) => geometry.faces.some((face) => face.id === ref.id))
          .map((ref) => ref.id)
      : [];
  const same =
    ids.length === lastSelectedFaceIds.length &&
    ids.every((id, i) => id === lastSelectedFaceIds[i]);
  if (!same) lastSelectedFaceIds = ids;
  return lastSelectedFaceIds;
});
const surfaceReadouts = $derived.by(() => {
  const stops = new Set(selectedFaceIds.map((id) => unitStop(geometry, id)));
  return Array.from(stops).flatMap((id) => {
    const face = faces.find((candidate) => candidate.id === id);
    const mesh = model.parts.find((part) => part.id === face?.mesh);
    if (!face || mesh?.kind !== "mesh") return [];
    return [
      {
        id,
        ...surfaceOrientation(face.normal),
        material: colormaps[mesh.colormap].label,
        stop: rampStops[face.shade],
        automatic: rampStops[face.automaticShade],
        adjustment:
          geometry.faces.find((item) => item.id === id)?.shadeAdjustment ?? 0,
        color: face.color,
      },
    ];
  });
});
const linkStatus = $derived(
  selection.mode === "surface"
    ? linkState(geometry, selectedFaceIds)
    : "unavailable",
);
const unlinkAvailable = $derived(canUnlink(geometry, selectedFaceIds));
// After Link the selection holds every face of the new panel.
function chooseLink() {
  if (linkStatus !== "available") return;
  selection.replace(modelState.link(selectedFaceIds).map(surfaceRef));
}
function chooseUnlink() {
  if (unlinkAvailable) modelState.unlink(selectedFaceIds);
}
// Each group edits only a selection made entirely of its layer kind.
const selectedCockpits = $derived(
  selectedLayers.every((part) => part.kind === "cockpit") ? selectedLayers : [],
);
const canEditCockpits = $derived(selectedCockpits.length > 0);
const selectedCircles = $derived(
  selectedLayers.every((part) => part.kind === "circle") ? selectedLayers : [],
);
const canEditCircles = $derived(selectedCircles.length > 0);
const canTransformMeshes = $derived(
  selectedLayers.length > 0 &&
    selectedLayers.every((part) => part.kind === "mesh") &&
    model.nodes.some((node) => selectedLayerIds.includes(node.mesh)),
);
let meshDrag: {
  kind: "scale" | "move";
  base: MeshBaseline;
  ids: string[];
  pointer: number;
  input: HTMLInputElement;
  cancelled: boolean;
} | null = null;
let meshScale = $state(MESH_SCALE_REST);
let meshMove = $state(0);
function endMeshDrag() {
  if (meshDrag)
    meshDrag.input.value = String(
      meshDrag.kind === "scale" ? MESH_SCALE_REST : 0,
    );
  meshDrag = null;
  meshScale = MESH_SCALE_REST;
  meshMove = 0;
}
function cancelMeshDrag() {
  if (meshDrag) {
    meshDrag.cancelled = true;
    meshDrag.input.value = String(
      meshDrag.kind === "scale" ? MESH_SCALE_REST : 0,
    );
  }
  meshScale = MESH_SCALE_REST;
  meshMove = 0;
}
function startMeshDrag(event: PointerEvent, kind: "scale" | "move") {
  if (!canTransformMeshes || !(event.target instanceof HTMLInputElement))
    return;
  if (gesturePointer !== event.pointerId) return;
  meshDrag = {
    kind,
    base: captureMeshBaseline(model, selectedLayerIds),
    ids: [...selectedLayerIds],
    pointer: event.pointerId,
    input: event.target,
    cancelled: false,
  };
}
function updateMeshTransform(kind: "scale" | "move", value: number) {
  if (!canTransformMeshes || meshDrag?.cancelled) return;
  const drag = meshDrag?.kind === kind ? meshDrag : null;
  if (meshDrag && !drag) return;
  const ids = drag?.ids ?? selectedLayerIds;
  if (drag && value === (kind === "scale" ? MESH_SCALE_REST : 0)) {
    modelState.cancelGesture();
    modelState.beginGesture();
    if (kind === "scale") meshScale = MESH_SCALE_REST;
    else meshMove = 0;
    return;
  }
  if (kind === "scale") {
    if (drag) modelState.scaleMeshesFrom(drag.base, ids, value / 100);
    else modelState.scaleMeshesXY(ids, value / 100);
  } else {
    if (drag) modelState.moveMeshesYFrom(drag.base, ids, value);
    else modelState.moveMeshesY(ids, value);
  }
  if (drag) {
    const entry = [...drag.base].find(
      ([, node]) => kind === "move" || node.x !== 0 || node.y !== 0,
    );
    const before = entry?.[1];
    const after =
      entry && modelState.model.nodes.find((node) => node.id === entry[0]);
    const applied =
      before && after
        ? kind === "move"
          ? after.y - before.y
          : (before.x !== 0 ? after.x / before.x : after.y / before.y) * 100
        : value;
    if (kind === "scale") meshScale = applied;
    else meshMove = applied;
  } else endMeshDrag();
}
$effect(() => {
  const signature = `${activeTool.id}:${selectedLayerIds.join("|")}`;
  void signature;
  cancelMeshDrag();
});
const cockpitChoices = (
  ["aegis", "aegis-advance-mk2", "daehan", "lhi"] as CockpitId[]
).map((id) => ({ id, label: getCockpit(id).name }));
const cockpitLabels = cockpitChoices.map((choice) => choice.label);
const selectedCockpitLabel = $derived(
  canEditCockpits &&
    selectedCockpits.every(
      (part) => part.cockpit === selectedCockpits[0].cockpit,
    )
    ? (cockpitChoices.find(
        (choice) => choice.id === selectedCockpits[0].cockpit,
      )?.label ?? "")
    : "",
);
const shadingLabels = ["Raised", "Recessed"];
const selectedShadingLabel = $derived(
  canEditCircles &&
    selectedCircles.every(
      (part) => part.appearance === selectedCircles[0].appearance,
    )
    ? selectedCircles[0].appearance === "raised"
      ? "Raised"
      : "Recessed"
    : "",
);
function setShading(label: string) {
  if (canEditCircles)
    modelState.setCircleAppearance(
      selectedLayerIds,
      label === "Raised" ? "raised" : "recessed",
    );
}
function deleteSelectedLayer() {
  if (selectedLayerIds.length !== 1) return;
  const [id] = selectedLayerIds;
  const at = model.parts.findIndex((part) => part.id === id);
  const next = model.parts[at + 1] ?? model.parts[at - 1];
  modelState.deleteLayer(id);
  lastMeshId = next?.id ?? "";
  if (activeLayerId === id) switchLayer(openingLayer(), false);
}
const layerCommands = $derived([
  {
    id: "add-mesh",
    label: "Add mesh",
    available: true,
    onActivate: () => selectMesh(modelState.addMesh(selectedLayerIds)),
  },
  {
    id: "add-cockpit",
    label: "Add cockpit",
    available: true,
    onActivate: () => selectMesh(modelState.addCockpit(selectedLayerIds)),
  },
  {
    id: "add-circle",
    label: "Add circle",
    available: true,
    onActivate: () => selectMesh(modelState.addCircle(selectedLayerIds)),
  },
  {
    id: "raise",
    label: "Raise",
    available: canMove(model, selectedLayerIds, "raise"),
    onActivate: () => modelState.moveMeshes(selectedLayerIds, "raise"),
  },
  {
    id: "lower",
    label: "Lower",
    available: canMove(model, selectedLayerIds, "lower"),
    onActivate: () => modelState.moveMeshes(selectedLayerIds, "lower"),
  },
  {
    id: "delete",
    label: "Delete layer",
    available: selectedLayerIds.length === 1,
    onActivate: deleteSelectedLayer,
  },
]);
function selectMesh(id: string) {
  selection.replace([meshRef(id)]);
  lastMeshId = id;
  switchLayer(id);
}
const editorId = $props.id();
const optionsHeadingId = `${editorId}-options-heading`;
const layers = $derived(
  model.parts
    .map((part, index) => ({
      id: part.id,
      label: layerLabels[index],
      trailing: part.id === activeLayerId ? "Editing" : undefined,
      editable: true,
      editableName: part.name,
      disabled: coloring && part.kind === "cockpit",
    }))
    .reverse(),
);
// Color shares its list's keyboard position, selection and hover with the stage.
let layerList = $state<HTMLElement>();
const layerId = (id: string) => `layer-row-${domId(id)}`;
const layerEditingId = (id: string) => `layer-editing-${domId(id)}`;
async function revealLayerPosition() {
  const generation = designGeneration;
  await tick();
  if (
    generation !== designGeneration ||
    document.activeElement !== layerList ||
    !lastActiveMeshId
  )
    return;
  const row = document.getElementById(layerId(lastActiveMeshId));
  const pane = layerList?.closest<HTMLElement>(".tool-pane");
  if (!row || !pane) return;
  const rowBox = row.getBoundingClientRect();
  const paneBox = pane.getBoundingClientRect();
  if (rowBox.top < paneBox.top) pane.scrollTop += rowBox.top - paneBox.top;
  else if (rowBox.bottom > paneBox.bottom)
    pane.scrollTop += rowBox.bottom - paneBox.bottom;
}
function clickLayer(event: MouseEvent, id: string) {
  if (!selectableLayers.some((part) => part.id === id)) return;
  if (event.shiftKey) {
    selection.toggle([meshRef(id)]);
    if (selection.isSelected(meshRef(id))) {
      lastMeshId = id;
      switchLayer(id);
    }
  } else selectMesh(id);
  layerList?.focus();
}
function hoverLayer(id: string | null) {
  if (id && selectableLayers.some((part) => part.id === id))
    selection.setHover(meshRef(id));
  else selection.clearHover();
}
function layerKey(event: KeyboardEvent) {
  if (
    event.target !== layerList ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const at = selectableLayers.findIndex((part) => part.id === lastActiveMeshId);
  const last = selectableLayers.length - 1;
  // Rows run topmost first, so ArrowUp goes later in the model's order.
  const target =
    event.key === "ArrowUp"
      ? Math.min(last, at + 1)
      : event.key === "ArrowDown"
        ? Math.max(0, at - 1)
        : event.key === "Home"
          ? last
          : event.key === "End"
            ? 0
            : null;
  if (target === null || !selectableLayers[target]) return;
  selectMesh(selectableLayers[target].id);
  void revealLayerPosition();
  event.preventDefault();
}
function stepMesh(delta: number) {
  const ids = selectableLayers.map((part) => meshRef(part.id));
  if (!ids.length) return;
  const from = ids.findIndex((ref) => ref.id === lastActiveMeshId);
  selectMesh(ids[(from + delta + ids.length) % ids.length].id);
}
function cancelShoulderDrag() {
  if (pointerId !== undefined && shoulderHandle?.hasPointerCapture(pointerId))
    shoulderHandle.releasePointerCapture(pointerId);
  pointerId = undefined;
  shoulderDrag = undefined;
}
// Layer changes do not alter whole-part selection or the current tool.
function switchLayer(id: string | null, handoff = true) {
  cancelMeshDrag();
  if (id === activeLayerId) return;
  if (id !== null && !model.parts.some((part) => part.id === id)) return;
  const focused = document.activeElement;
  const generation = designGeneration;
  if (pull) cancelActiveGesture();
  clearCurve();
  activeLayerId = id;
  importGeneration++;
  selectedStampId = null;
  stampError = "";
  selection.clearGeometry();
  lastNodeId = "";
  lastFaceId = "";
  cancelPlacedLayerDrag();
  cancelShoulderDrag();
  optionDrag = null;
  slideDrag = null;
  if (selection.mode !== "mesh" || addingFace || removingFace || splittingEdge)
    pointerCandidate = false;
  pending = [];
  candidate = null;
  keyboardPosition = { x: 0, y: 0 };
  removeSelected = null;
  removeAim = null;
  removeAimSource = null;
  splitAim = null;
  if (addingFace && buildTools[0].disabled) void activateMode("node");
  else if (removingFace && buildTools[1].disabled) void activateMode("surface");
  else if (splittingEdge && buildTools[2].disabled) void activateMode("node");
  void tick().then(() => {
    if (
      handoff &&
      generation === designGeneration &&
      focused instanceof HTMLElement &&
      (document.activeElement === focused || !focused.isConnected) &&
      (!focused.isConnected ||
        focused.matches(":disabled, [inert], [hidden]") ||
        focused.tabIndex < 0 ||
        focused.getClientRects().length === 0)
    )
      selector?.focus();
  });
}
$effect(() => {
  if (
    activeLayerId !== null &&
    !model.parts.some((part) => part.id === activeLayerId)
  )
    switchLayer(openingLayer());
  else if (activeLayerId === null && model.parts.length)
    switchLayer(openingLayer());
});
function openDesign(id: number, incoming: Model) {
  if (id === activeDesign) return;
  clearCurve();
  curving = false;
  modelState.cancelGesture();
  designGeneration++;
  gesturePointer = null;
  stabilizing = false;
  selectedStabilizer = null;
  stabilizerPreview = "idle";
  stabilizerDrag = null;
  importGeneration++;
  releaseGestureWaiters();
  cancelledStagePointer = stagePointer;
  cancelPlacedLayerDrag();
  cancelShoulderDrag();
  endMeshDrag();
  optionDrag = null;
  slideDrag = null;
  if (panDrag && stageElement?.hasPointerCapture(panDrag.id))
    stageElement.releasePointerCapture(panDrag.id);
  panDrag = null;
  panArmed = false;
  pointerCandidate = false;
  pointerPosition = null;
  suppressClick = false;
  wheelState = emptyWheelZoom();
  pending = [];
  candidate = null;
  keyboardPosition = { x: 0, y: 0 };
  removeSelected = null;
  removeAim = null;
  removeAimSource = null;
  splitAim = null;
  selectedStampId = null;
  stampError = "";
  coloring = false;
  addingFace = false;
  removingFace = false;
  splittingEdge = false;
  selection.setMode("node");
  selection.clear();
  selection.setMode("surface");
  selection.clear();
  selection.setMode("mesh");
  selection.clear();
  selection.setMode("node");
  selection.clearHover();
  activeDesign = id;
  incompleteDownloads = 0;
  modelState = modelStates.get(id) ?? createModelState(id, incoming);
  modelStates.set(id, modelState);
  selection.revalidate();
  activeLayerId = openingLayer();
  lastNodeId = "";
  lastFaceId = "";
  lastMeshId = "";
  view = fitView(incoming, { width: stageWidth, height: stageHeight });
}
function selectDesign(id: number) {
  const incoming = sessionModels.get(id);
  if (!incoming || id === activeDesign) return;
  if (library) {
    library.select(id);
    storageFailed = library.failed;
  }
  openDesign(id, incoming);
}
function addDesign() {
  const incoming: Model = {
    light: { ...NEW_DESIGN_LIGHT },
    parts: [
      { kind: "mesh", id: crypto.randomUUID(), name: "X", colormap: "ship" },
    ],
    nodes: [],
    faces: [],
    panels: [],
  };
  const result = library?.add(incoming, sessionModels.get(1) ?? model);
  const id =
    result?.id ?? Math.max(...designEntries.map((entry) => entry.id), 0) + 1;
  if (library) storageFailed = library.failed;
  sessionModels.set(id, incoming);
  designEntries = [...designEntries, { id, status: "valid" }];
  openDesign(id, incoming);
}
function pointPosition(point: AddFacePoint) {
  if (point.kind === "position") return point;
  const node = model.nodes.find((item) => item.id === point.id);
  if (!node) throw new Error(`Missing pending node: ${point.id}`);
  return node;
}
function resolvePosition(
  point: AddFacePoint,
  mesh: string | null,
): AddFacePoint {
  if (point.kind === "node" || !mesh) return point;
  const node = model.nodes.find(
    (n) => n.mesh === mesh && n.x === point.x && n.y === point.y,
  );
  return node ? { kind: "node", id: node.id } : point;
}
function pointAt(
  point: { x: number; y: number },
  pointer: { clientX: number; clientY: number } | null,
): AddFacePoint {
  const rect = stageElement?.getBoundingClientRect();
  const distance =
    pointer && rect
      ? centrelineDistanceCss(pointer.clientX, rect, stageWidth, view)
      : null;
  return addFacePointAt(
    point,
    geometry.nodes,
    activeLayerId,
    view.level,
    distance,
  );
}
function setCandidate(point: AddFacePoint | null) {
  candidate = point;
  if (point?.kind === "node") selection.setHover(nodeRef(point.id));
  else selection.clearHover();
}
const assessment = $derived.by(() => {
  if (!addingFace || pending.length !== 2 || !candidate) return null;
  const current = candidate;
  const at = pointPosition(current);
  if (
    pending.some((point) => {
      const p = pointPosition(point);
      return p.x === at.x && p.y === at.y;
    })
  )
    return null;
  const mesh = activeLayer?.kind === "mesh" ? activeLayer.id : null;
  return mesh
    ? assessAddFace(
        model,
        mesh,
        [pending[0], pending[1], current],
        `${operationPrefix}-${operation}`,
      )
    : null;
});
function placePoint(point: AddFacePoint) {
  const mesh = activeLayer?.kind === "mesh" ? activeLayer.id : null;
  if (!mesh) return;
  const resolved = pending.map((p) => resolvePosition(p, mesh));
  point = resolvePosition(point, mesh);
  const pos = pointPosition(point);
  if (
    resolved.some((p) => {
      const at = pointPosition(p);
      return at.x === pos.x && at.y === pos.y;
    })
  )
    return;
  if (resolved.length < 2) {
    pending = [...resolved, point];
  } else {
    const result = modelState.addFace(
      mesh,
      [resolved[0], resolved[1], point],
      `${operationPrefix}-${operation}`,
    );
    if (!result.ok) return;
    operation++;
    pending = result.points
      .slice(1)
      .map((id) => ({ kind: "node" as const, id }));
  }
  keyboardPosition = { x: pos.x, y: pos.y };
}
async function activateMode(next: Tool) {
  const generation = designGeneration;
  if (next === "light" && lighting) return;
  if (next === "stabilizers" && stabilizing) return;
  if (next === "color" && coloring) return;
  if (next !== "mesh") importGeneration++;
  if (next === "curve-edge" && (curving || buildTools[3].disabled)) return;
  if (next === "split-edge" && (buildTools[2].disabled || splittingEdge))
    return;
  if (next === "add-face" && buildTools[0].disabled) return;
  if (next === "add-face" && addingFace) return;
  if (next === "remove-face" && (buildTools[1].disabled || removingFace))
    return;
  if (modelState.inGesture) cancelActiveGesture();
  if (stabilizerDrag && selector?.hasPointerCapture(stabilizerDrag.pointer))
    selector.releasePointerCapture(stabilizerDrag.pointer);
  stabilizerDrag = null;
  stabilizing = next === "stabilizers";
  if (!stabilizing) stabilizerPreview = "idle";
  if (next !== "light") leaveLight();
  cancelPlacedLayerDrag();
  pointerCandidate = false;
  clearCurve();
  curving = false;
  splittingEdge = false;
  splitAim = null;
  const focused = document.activeElement;
  const wasInRail = toolRail?.containsFocus() || buildRail?.containsFocus();
  const wasOnStage =
    focused === lightHandle ||
    focused === shoulderHandle ||
    focused === selector;
  const wasInToolOptions = !!focused && !!toolOptions?.contains(focused);
  const wasRestore = sheetDock?.isRestoreFocused("tool-options");
  const wasColoring = coloring;
  coloring = next === "color";
  if (wasColoring !== coloring || next === "light") selection.clearHover();
  if (next === "mesh") sheetDock?.restore("tool-options");
  if (removingFace) {
    removeSelected = null;
    removeAim = null;
    removeAimSource = null;
    selection.clearHover();
    removingFace = false;
  }
  if (next === "add-face") {
    const nodes = selection
      .of("node")
      .flatMap((ref) => geometry.nodes.find((n) => n.id === ref.id) ?? []);
    if (nodes.length > 0 && nodes.length <= 2) {
      pending = nodes.map((n) => ({ kind: "node", id: n.id }));
    } else pending = [];
    const last = pending.at(-1);
    const pos = last ? pointPosition(last) : { x: 0, y: 0 };
    keyboardPosition = { x: pos.x, y: pos.y };
    candidate = null;
    selection.setMode("node");
    selection.clearHover();
    addingFace = true;
  } else {
    if (addingFace) {
      pending = [];
      candidate = null;
      selection.clearHover();
    }
    addingFace = false;
    if (next === "curve-edge") {
      selection.setMode("node");
      selection.clearHover();
      curving = true;
    } else if (next === "split-edge") {
      selection.setMode("node");
      selection.clearHover();
      splittingEdge = true;
    } else if (next === "remove-face") {
      selection.setMode("surface");
      selection.clearHover();
      removingFace = true;
    } else if (next === "light") lighting = true;
    else if (next === "stabilizers") {
      selection.clearHover();
    } else selection.setMode(next === "color" ? "mesh" : next);
  }
  if (coloring)
    selection.replace(
      selection.current.filter((ref) =>
        selectableLayers.some((part) => part.id === ref.id),
      ),
    );
  await tick();
  if (generation !== designGeneration) return;
  if (wasInRail)
    (next === "add-face" ||
    next === "remove-face" ||
    next === "split-edge" ||
    next === "curve-edge"
      ? buildRail
      : toolRail
    )?.focusSelected();
  else if (
    wasOnStage ||
    (wasInToolOptions && !focused?.isConnected) ||
    (next === "mesh" && wasRestore && !focused?.isConnected)
  )
    (lighting ? lightHandle : selector)?.focus();
}
// Body editing reacts to the mode: any other mode than Node cancels a drag.
$effect(() => {
  if (addingFace && selection.mode !== "node") {
    addingFace = false;
    pending = [];
    candidate = null;
    selection.clearHover();
  }
  if (curving && !pull && (selection.mode !== "node" || !curves.length)) {
    curving = false;
    clearCurve();
  }
  if (splittingEdge && (selection.mode !== "node" || !geometry.faces.length)) {
    splittingEdge = false;
    splitAim = null;
  }
  if (
    lighting ||
    stabilizing ||
    selection.mode !== "node" ||
    addingFace ||
    splittingEdge ||
    curving
  ) {
    cancelShoulderDrag();
    optionDrag = null;
  }
});
export function historyLabel(action: "undo" | "redo"): string | null {
  return action === "undo" ? modelState.undoLabel : modelState.redoLabel;
}
function cancelActiveGesture() {
  if (refinement || refinementPointer !== null) cancelRefinement();
  if (pull) {
    pointerCandidate = false;
    clearCurve();
  }
  const stabilizerCount = model.stabilizers?.length ?? 0;
  modelState.cancelGesture();
  releaseGestureWaiters();
  if (
    (model.stabilizers?.length ?? 0) !== stabilizerCount ||
    (selectedStabilizer !== null && !model.stabilizers?.[selectedStabilizer])
  )
    selectedStabilizer = null;
  if (
    activeLayer?.kind !== "mesh" ||
    !activeLayer.stamps?.some((stamp) => stamp.id === selectedStampId)
  )
    selectedStampId = null;
  if (rangeInput) {
    cancelledRange = rangeInput;
    rangeInput.value = rangeStart;
  }
  cancelMeshDrag();
  cancelPlacedLayerDrag();
  cancelShoulderDrag();
  if (lightPointer !== null) {
    const pointer = lightPointer;
    lightPointer = null;
    if (lightHandle?.hasPointerCapture(pointer))
      lightHandle.releasePointerCapture(pointer);
  }
  if (stabilizerDrag && selector?.hasPointerCapture(stabilizerDrag.pointer))
    selector.releasePointerCapture(stabilizerDrag.pointer);
  stabilizerDrag = null;
  optionDrag = null;
  slideDrag = null;
}
export function runHistory(action: "undo" | "redo") {
  if (modelState.inGesture) {
    cancelActiveGesture();
    return;
  }
  if (!historyLabel(action)) return;
  clearCurve();
  pending = [];
  keyboardPosition = { x: 0, y: 0 };
  pointerCandidate = false;
  selection.clearHover();
  candidate = null;
  removeSelected = null;
  removeAim = null;
  removeAimSource = null;
  splitAim = null;
  const stabilizerCount = model.stabilizers?.length ?? 0;
  modelState[action]();
  if ((model.stabilizers?.length ?? 0) !== stabilizerCount)
    selectedStabilizer = null;
  if (
    activeLayer?.kind !== "mesh" ||
    !activeLayer.stamps?.some((stamp) => stamp.id === selectedStampId)
  )
    selectedStampId = null;
}
function windowKey(event: KeyboardEvent) {
  if (event.key === "Escape" && modelState.inGesture) {
    cancelActiveGesture();
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  if (
    !isEditableShortcutTarget(event.target) &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey
  ) {
    const key = event.key.toLowerCase();
    if (!event.repeat && (key === "z" || (key === "y" && event.ctrlKey))) {
      event.preventDefault();
      runHistory(key === "y" || event.shiftKey ? "redo" : "undo");
      return;
    }
  }
  if (
    event.code === "Space" &&
    !event.repeat &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !dragging &&
    buttonsDown === 0
  ) {
    const focused = document.activeElement;
    if (
      focused === selector ||
      focused === lightHandle ||
      focused === shoulderHandle ||
      focused === document.body
    ) {
      panArmed = true;
      event.preventDefault();
    }
  }
  if (isEditableShortcutTarget(event.target)) return;
  const next = matchToolRailShortcut(
    [...tools, ...buildTools],
    event.key,
    event,
  );
  if (next) {
    event.preventDefault();
    activateMode(next);
  }
}
function stagePoint(event: { clientX: number; clientY: number }) {
  if (!stageElement) return null;
  const rect = stageElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return screenToCad(
    view,
    { width: stageWidth, height: stageHeight },
    {
      x: ((event.clientX - rect.left) * stageWidth) / rect.width,
      y: ((event.clientY - rect.top) * stageHeight) / rect.height,
    },
  );
}
function refreshPointer() {
  if (lighting || !pointerPosition || !pointerCandidate || panDrag) return;
  const point = stagePoint(pointerPosition);
  if (!point) return;
  if (curving) {
    if (!curveKeyboard) hoverCurve(point);
    return;
  }
  if (splittingEdge) {
    if (splitAim?.source !== "keyboard") aimSplit(point);
  } else if (addingFace) setCandidate(pointAt(point, pointerPosition));
  else {
    const hit = removingFace
      ? hitTestElement(
          geometry,
          point,
          "surface",
          nodePickRadius,
          geometryFaces,
        )
      : selectionHit(point);
    if (removingFace) {
      if (removeAimSource === "keyboard") return;
      removeAim = hit?.id ?? null;
      removeAimSource = hit ? "pointer" : null;
    }
    if (hit) selection.setHover(hit);
    else selection.clearHover();
  }
}
function setView(next: View) {
  if (
    next.level === view.level &&
    next.centre.x === view.centre.x &&
    next.centre.y === view.centre.y
  )
    return;
  view = next;
  refreshPointer();
}
function zoomAtCentre(direction: -1 | 1) {
  if (dragging || panDrag) return;
  setView(
    zoomView(view, { width: stageWidth, height: stageHeight }, direction, {
      x: stageWidth / 2,
      y: stageHeight / 2,
    }),
  );
}
function wheel(event: WheelEvent) {
  if (
    event.target instanceof Element &&
    event.target.closest(".flight-previews")
  )
    return;
  event.preventDefault();
  if (dragging || panDrag || !stageElement) return;
  pointerPosition = { clientX: event.clientX, clientY: event.clientY };
  if (event.ctrlKey || event.metaKey) {
    const result = wheelZoomStep(
      wheelState,
      event.deltaY,
      event.deltaMode,
      event.timeStamp,
    );
    wheelState = result.state;
    if (result.direction) {
      const rect = stageElement.getBoundingClientRect();
      setView(
        zoomView(
          view,
          { width: stageWidth, height: stageHeight },
          result.direction,
          { x: event.clientX - rect.left, y: event.clientY - rect.top },
        ),
      );
    }
  } else {
    wheelState = emptyWheelZoom();
    const factor =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stageHeight : 1;
    setView(
      scrollView(view, {
        x: event.deltaX * factor,
        y: event.deltaY * factor,
      }),
    );
  }
}
function startPan(event: PointerEvent) {
  suppressClick = false;
  if (
    !panArmed ||
    event.button !== 0 ||
    dragging ||
    !stageElement ||
    (event.target instanceof Element &&
      event.target.closest(".view-controls, .flight-previews"))
  )
    return;
  panDrag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    start: view,
  };
  stageElement.setPointerCapture(event.pointerId);
  event.preventDefault();
  event.stopPropagation();
}
function movePan(event: PointerEvent) {
  if (!panDrag || event.pointerId !== panDrag.id) return;
  pointerPosition = { clientX: event.clientX, clientY: event.clientY };
  view = dragView(panDrag.start, {
    x: event.clientX - panDrag.x,
    y: event.clientY - panDrag.y,
  });
  event.stopPropagation();
}
function endPan(event: PointerEvent) {
  if (!panDrag || event.pointerId !== panDrag.id) return;
  panDrag = null;
  stagePointer = null;
  suppressClick = event.type === "pointerup";
  deferPanLeave = true;
  pointerPosition = { clientX: event.clientX, clientY: event.clientY };
  const inside = selector?.contains(
    document.elementFromPoint(event.clientX, event.clientY),
  );
  if (!inside) {
    pointerCandidate = false;
    leaveCurve();
  } else if ((addingFace || splittingEdge || curving) && pointerCandidate)
    refreshPointer();
  event.stopPropagation();
}
function activateRemoveFace(id: string, keyboard: boolean) {
  if (!geometry.faces.some((face) => face.id === id)) return;
  const stop = unitStop(geometry, id);
  if (removeSelected !== stop) {
    removeSelected = stop;
    return;
  }
  if (removeBlocked) return;
  removeSelected = null;
  const order = surfaceStops(geometry);
  const index = order.indexOf(stop);
  modelState.removeFace(id);
  selection.clearHover();
  if (!geometry.faces.length) {
    removeAim = null;
    removeAimSource = null;
    void activateMode("surface");
    return;
  }
  const surviving = new Set(geometry.faces.map((face) => face.id));
  removeAim = keyboard
    ? (order.slice(index + 1).find((face) => surviving.has(face)) ??
      order
        .slice(0, index)
        .reverse()
        .find((face) => surviving.has(face)) ??
      null)
    : null;
  removeAimSource = removeAim ? "keyboard" : null;
}
function startStabilizer(event: PointerEvent) {
  if (!stabilizing || panArmed || event.button !== 0) return;
  const point = stagePoint(event);
  if (!point) return;
  const pairs = model.stabilizers ?? [];
  let hit: { index: number; side: number; aim: boolean } | null = null;
  for (let i = pairs.length - 1; i >= 0 && !hit; i--) {
    const pair = pairs[i];
    for (const side of [1, -1] as const) {
      const radians = (pair.aim * Math.PI) / 180;
      if (
        i === selectedStabilizer &&
        Math.hypot(
          point.x - side * (pair.x + Math.sin(radians) * 14),
          point.y - (pair.y - Math.cos(radians) * 14),
        ) <=
          9 / editorScale
      ) {
        hit = { index: i, side, aim: true };
        break;
      }
      if (hitsStabilizerHousing(pair, side, point, 9 / editorScale)) {
        hit = { index: i, side, aim: false };
        break;
      }
    }
  }
  if (gesturePointer !== null) return;
  gesturePointer = event.pointerId;
  modelState.beginGesture();
  if (!hit)
    hit = {
      index: modelState.addStabilizer(point.x, point.y),
      side: point.x < 0 ? -1 : 1,
      aim: false,
    };
  selectedStabilizer = hit.index;
  const pair = model.stabilizers?.[hit.index];
  if (!pair) return;
  stabilizerDrag = {
    pointer: event.pointerId,
    ...hit,
    offsetX: sideOffset(point.x, hit.side, pair.x),
    offsetY: pair.y - point.y,
  };
  selector?.setPointerCapture(event.pointerId);
  selector?.focus();
  event.preventDefault();
}
function sideOffset(x: number, side: number, pairX: number) {
  return pairX - x * side;
}
function moveStabilizer(event: PointerEvent) {
  if (!stabilizerDrag || stabilizerDrag.pointer !== event.pointerId) return;
  const point = stagePoint(event);
  const pair = model.stabilizers?.[stabilizerDrag.index];
  if (!point || !pair) return;
  if (stabilizerDrag.aim) {
    const dx = point.x * stabilizerDrag.side - pair.x;
    const dy = point.y - pair.y;
    modelState.updateStabilizer(stabilizerDrag.index, {
      aim: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360,
    });
  } else
    modelState.updateStabilizer(stabilizerDrag.index, {
      x: Math.max(0, point.x * stabilizerDrag.side + stabilizerDrag.offsetX),
      y: point.y + stabilizerDrag.offsetY,
    });
}
function endStabilizer(event: PointerEvent) {
  if (stabilizerDrag?.pointer === event.pointerId) stabilizerDrag = null;
}
function stageClick(event: MouseEvent) {
  if (curving) return;
  const point = stagePoint(event);
  if (!point) return;
  if (stabilizing) return;
  if (splittingEdge) {
    selector?.focus();
    const hit = hitSplitEdge(geometry, geometryFaces, point, 10 / editorScale);
    splitAim = hit ? { ...hit, source: "pointer" } : null;
    const success = hit && modelState.splitEdge(hit.edge, hit.ratio).ok;
    if (success) splitAim = null;
    pointerPosition = { clientX: event.clientX, clientY: event.clientY };
    pointerCandidate = !!hit && !success;
    return;
  }
  if (removingFace) {
    selector?.focus();
    const hit = hitTestElement(
      geometry,
      point,
      "surface",
      nodePickRadius,
      geometryFaces,
    );
    removeAim = null;
    removeAimSource = null;
    pointerCandidate = false;
    selection.clearHover();
    if (hit) activateRemoveFace(hit.id, false);
    else removeSelected = null;
    return;
  }
  if (addingFace) {
    const placed = pointAt(point, event);
    const pos = pointPosition(placed);
    keyboardPosition = { x: pos.x, y: pos.y };
    placePoint(placed);
    setCandidate(pointAt(point, event));
    pointerPosition = { clientX: event.clientX, clientY: event.clientY };
    pointerCandidate = true;
    selector?.focus();
    return;
  }
  pointerPosition = { clientX: event.clientX, clientY: event.clientY };
  pointerCandidate = true;
  const hit = selectionHit(point);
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
    if (hit.kind === "mesh" && selection.isSelected(hit)) {
      lastMeshId = hit.id;
      switchLayer(hit.id);
    }
  }
  selector?.focus();
}
function stageKey(event: KeyboardEvent) {
  if (stabilizing) {
    if (event.key === "Escape") {
      selectedStabilizer = null;
      event.preventDefault();
    }
    return;
  }
  if (
    event.target !== selector ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  if (curving) return curveKey(event);
  if (splittingEdge) {
    if (event.key === "Escape") splitAim = null;
    else if (event.key === "Enter") {
      if (
        !event.repeat &&
        splitAim?.source === "keyboard" &&
        modelState.splitEdge(splitAim.edge, 0.5).ok
      )
        splitAim = null;
    } else if (
      ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)
    ) {
      const edges = listSplitEdges(geometry);
      const aimedEdge = splitAim?.edge;
      const index = aimedEdge
        ? edges.findIndex(
            (edge) =>
              edge.includes(aimedEdge[0]) && edge.includes(aimedEdge[1]),
          )
        : -1;
      const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
      const at =
        index < 0
          ? forward
            ? 0
            : edges.length - 1
          : Math.max(0, Math.min(edges.length - 1, index + (forward ? 1 : -1)));
      splitAim = edges[at]
        ? { edge: edges[at], ratio: 0.5, source: "keyboard" }
        : null;
    } else return;
    pointerCandidate = false;
    event.preventDefault();
    return;
  }
  if (removingFace) {
    const ids = surfaceStops(geometry);
    const index = removeAim ? ids.indexOf(unitStop(geometry, removeAim)) : -1;
    if (event.key === "Escape") {
      removeSelected = null;
      removeAim = null;
      removeAimSource = null;
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat || removeAimSource !== "keyboard" || !removeAim) return;
      activateRemoveFace(removeAim, true);
    } else if (
      [
        "Home",
        "End",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ].includes(event.key)
    ) {
      const forward = ["ArrowRight", "ArrowDown"].includes(event.key);
      const at =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? ids.length - 1
            : index < 0
              ? forward
                ? 0
                : ids.length - 1
              : Math.max(
                  0,
                  Math.min(ids.length - 1, index + (forward ? 1 : -1)),
                );
      removeAim = ids[at] ?? null;
      removeAimSource = removeAim ? "keyboard" : null;
    } else return;
    pointerCandidate = false;
    selection.clearHover();
    event.preventDefault();
    return;
  }
  if (addingFace) {
    if (event.key === "Escape") {
      pending = [];
      keyboardPosition = { x: 0, y: 0 };
      candidate = null;
      selection.clearHover();
    } else if (event.key === "Backspace") {
      pending = pending.slice(0, -1);
      const last = pending.at(-1);
      const at = last ? pointPosition(last) : { x: 0, y: 0 };
      keyboardPosition = { x: at.x, y: at.y };
      candidate = null;
      selection.clearHover();
    } else if (event.key === "Enter") {
      placePoint(pointAt(keyboardPosition, null));
      setCandidate(pointAt(keyboardPosition, null));
    } else if (
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      keyboardPosition = snapAddFacePosition({
        x:
          keyboardPosition.x +
          (event.key === "ArrowRight"
            ? 0.25
            : event.key === "ArrowLeft"
              ? -0.25
              : 0),
        y:
          keyboardPosition.y +
          (event.key === "ArrowDown"
            ? 0.25
            : event.key === "ArrowUp"
              ? -0.25
              : 0),
      });
      setCandidate(pointAt(keyboardPosition, null));
    } else return;
    pointerCandidate = false;
    event.preventDefault();
    return;
  }
  if (selection.mode === "node") {
    if (event.key === "Escape") selection.clear();
    else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const nodes = listElements(geometry, "node");
      if (!nodes.length) return;
      const from = nodes.findIndex((ref) => ref.id === activeNodeId);
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const next = nodes[(from + delta + nodes.length) % nodes.length];
      selection.replace([next]);
      lastNodeId = next.id;
    } else return;
  } else if (selection.mode === "surface") {
    if (event.key === "Escape") selection.clear();
    else if (!geometry.faces.length) return;
    else if (event.key === "Enter") selectFace(lastActiveFaceId);
    else if (event.key === "Home") selectFace(surfaceStops(geometry)[0]);
    else if (event.key === "End")
      selectFace(surfaceStops(geometry).at(-1) ?? "");
    else if (["ArrowRight", "ArrowDown"].includes(event.key)) stepFace(1);
    else if (["ArrowLeft", "ArrowUp"].includes(event.key)) stepFace(-1);
    else return;
  } else {
    if (!coloring && (event.key === "Delete" || event.key === "Backspace"))
      deleteSelectedLayer();
    else if (event.key === "Escape") selection.clear();
    else if (!lastActiveMeshId) return;
    else if (event.key === "Enter") selectMesh(lastActiveMeshId);
    else if (event.key === "Home" && selectableLayers[0])
      selectMesh(selectableLayers[0].id);
    else if (event.key === "End")
      selectMesh(selectableLayers[selectableLayers.length - 1].id);
    else if (["ArrowRight", "ArrowDown"].includes(event.key)) stepMesh(1);
    else if (["ArrowLeft", "ArrowUp"].includes(event.key)) stepMesh(-1);
    else return;
  }
  pointerCandidate = false;
  if (selection.mode !== "mesh") selection.clearHover();
  event.preventDefault();
}

const outlinePaths = new WeakMap<object, Path2D>();
const slotScale = LEGACY_TO_WU / SLOT_STYLE.referenceScale;
const slotHalfWidth = (SLOT_STYLE.width * slotScale) / 2;
const slotHalfHeight = (SLOT_STYLE.height * slotScale) / 2;
const slotGap = SLOT_STYLE.gap * slotScale;
const slotBorder = SLOT_STYLE.border * slotScale;
function outlinePath(geometry: (typeof meshGeometry)[number]) {
  let path = outlinePaths.get(geometry);
  if (!path) {
    path = new Path2D();
    for (const loop of geometry.shapes) {
      if (!loop.length) continue;
      traceOutline(path, loop);
    }
    outlinePaths.set(geometry, path);
  }
  return path;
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
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-view.centre.x, -view.centre.y);
  // Include a CSS pixel around the view for antialiasing and seam strokes.
  const margin = 1 / scale;
  const visible = {
    minX: view.centre.x - width / (2 * scale) - margin,
    maxX: view.centre.x + width / (2 * scale) + margin,
    minY: view.centre.y - height / (2 * scale) - margin,
    maxY: view.centre.y + height / (2 * scale) + margin,
  };
  if (backdrop.slot) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = COLOR.void;
    ctx.fillRect(
      -slotHalfWidth,
      -slotHalfHeight,
      2 * slotHalfWidth,
      2 * slotHalfHeight,
    );
    ctx.restore();
  }
  // Parts draw in model order: later parts over earlier ones.
  for (const geometry of meshGeometry) {
    const { part, bounds } = geometry;
    if (!bounds || !intersects(bounds, visible)) continue;
    if (part.kind === "cockpit") {
      drawCockpit(ctx, part);
      continue;
    }
    if (part.kind === "circle") {
      drawCircle(ctx, part);
      continue;
    }
    const meshFaces = geometry.faces;
    if (!meshFaces.length) continue;
    // Fill the outline, then paint the faces only over it so their seams'
    // strokes stay inside the silhouette.
    const outline = outlinePath(geometry);
    ctx.save();
    ctx.clip(outline);
    ctx.fillStyle = meshFaces[0].face.color;
    ctx.fill(outline);
    ctx.lineWidth = 1 / (scale * dpr);
    ctx.lineJoin = "round";
    for (const { face, bounds: faceBounds } of meshFaces) {
      if (!intersects(faceBounds, visible)) continue;
      ctx.beginPath();
      traceOutline(ctx, face.vertices);
      ctx.fillStyle = face.color;
      ctx.strokeStyle = face.color;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    stampImages.draw(ctx, projectedStamps.get(part.id) ?? []);
  }
  drawStabilizerHardware(ctx, model.stabilizers ?? []);
  drawStabilizerPlumes(ctx, model.stabilizers ?? [], stabilizerPreview);
  if (backdrop.slot) {
    const halfWidth = slotHalfWidth + slotGap;
    const halfHeight = slotHalfHeight + slotGap;
    ctx.strokeStyle = COLOR.selected;
    ctx.lineWidth = slotBorder;
    ctx.strokeRect(-halfWidth, -halfHeight, 2 * halfWidth, 2 * halfHeight);
  }
  ctx.restore();
}
function moveShoulder(event: PointerEvent) {
  if (!shoulderNode || event.pointerId !== pointerId || !stageElement) return;
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    view,
    { width: stageWidth, height: stageHeight },
    { x: ((event.clientX - bounds.left) * stageWidth) / bounds.width, y: 0 },
  ).x;
  modelState.setShoulderWidth(pointerX + dragOffsetCad, shoulderDrag);
}
function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }) {
  if (
    !shoulderNode ||
    event.button !== 0 ||
    pointerId !== undefined ||
    !stageElement
  )
    return;
  event.currentTarget.focus();
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    view,
    { width: stageWidth, height: stageHeight },
    { x: ((event.clientX - bounds.left) * stageWidth) / bounds.width, y: 0 },
  ).x;
  if (gesturePointer !== null) return;
  gesturePointer = event.pointerId;
  modelState.beginGesture();
  pointerId = event.pointerId;
  shoulderDrag = {};
  dragOffsetCad = shoulderWidth - pointerX;
  event.currentTarget.setPointerCapture(event.pointerId);
  event.preventDefault();
}
function endDrag(event: PointerEvent) {
  if (event.pointerId !== pointerId) return;
  pointerId = undefined;
  shoulderDrag = undefined;
}
function shoulderKey(event: KeyboardEvent) {
  if (!shoulderNode) return;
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
    const changed =
      stageWidth !== entry.contentRect.width ||
      stageHeight !== entry.contentRect.height;
    stageWidth = entry.contentRect.width;
    stageHeight = entry.contentRect.height;
    if (!fitted && stageWidth > 0 && stageHeight > 0) {
      view = fitView(model, { width: stageWidth, height: stageHeight });
      fitted = true;
    }
    if (changed) refreshPointer();
  });
  observer.observe(stageElement);
  stageElement.addEventListener("wheel", wheel, { passive: false });
  const element = stageElement;
  return () => {
    observer.disconnect();
    element.removeEventListener("wheel", wheel);
  };
});
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  cockpitImageVersion;
  stampVersion;
  if (editorCanvas)
    draw(editorCanvas, stageWidth, stageHeight, editorScale, dpr);
});
</script>

<svelte:window
  onkeydowncapture={(event) => {
    if (event.key === "Escape" && refinement) {
      event.preventDefault();
      event.stopPropagation();
      cancelRefinement();
    } else if (event.key === "Escape" && modelState.inGesture) windowKey(event);
  }}
  onkeydown={windowKey}
  onkeyup={(event) => {
    if (event.code === "Space") panArmed = false;
  }}
  onblur={() => {
    cancelActiveGesture();
    gesturePointer = null;
    rangePointer = null;
    rangeInput = null;
    cancelledRange = null;
    panArmed = false;
    buttonsDown = 0;
    stagePointer = null;
    cancelledStagePointer = null;
    cancelMeshDrag();
  }}
  onpointerdowncapture={(event) => {
    if (
      gesturePointer === null &&
      ((event.target instanceof HTMLInputElement &&
        event.target.type === "range" &&
        !event.target.disabled &&
        toolOptions?.contains(event.target)) ||
        (event.target instanceof Node && lightHandle?.contains(event.target)))
    ) {
      gesturePointer = event.pointerId;
      rangePointer = event.pointerId;
      rangeInput =
        event.target instanceof HTMLInputElement ? event.target : null;
      rangeStart = rangeInput?.value ?? "";
      modelState.beginGesture();
    }
    cancelledStagePointer = null;
    buttonsDown = event.buttons;
  }}
  oninputcapture={(event) => {
    if (event.target === cancelledRange && cancelledRange) {
      cancelledRange.value = rangeStart;
      event.stopImmediatePropagation();
    }
  }}
  onpointermove={(event) => {
    buttonsDown = event.buttons;
    if (
      deferPanLeave &&
      !panDrag &&
      !selector?.contains(event.target as Node)
    ) {
      deferPanLeave = false;
      pointerCandidate = false;
      selection.clearHover();
      if (addingFace) candidate = null;
      leaveCurve();
      if (splittingEdge && splitAim?.source === "pointer") splitAim = null;
      if (removingFace && removeAimSource === "pointer") {
        removeAim = null;
        removeAimSource = null;
      }
    }
    moveOptionDrag(event);
    if (slideDrag) {
      slideDrag.moved = event.clientX - slideDrag.x;
      if (
        slideDrag.start !== null &&
        slideShown.kind === "value" &&
        slideShown.value === slideDrag.start &&
        slideDrag.moved &&
        isOffStep(slideDrag.start, 5)
      ) {
        const next = boundedStepFrom(
          slideDrag.start,
          5,
          slideDrag.moved > 0 ? 1 : -1,
          5,
          95,
        );
        if (next !== null) modelState.setNodeSlide(selectedNodeIds, next / 100);
      }
    }
  }}
  onpointerup={(event) => {
    if (gesturePointer === event.pointerId) {
      modelState.finishGesture();
      releaseGestureWaiters();
      gesturePointer = null;
      optionDrag = null;
      slideDrag = null;
    }
    if (rangePointer === event.pointerId) {
      rangePointer = null;
      rangeInput = null;
      cancelledRange = null;
    }
    if (stagePointer === event.pointerId) stagePointer = null;
    if (meshDrag?.pointer === event.pointerId) endMeshDrag();
    buttonsDown = event.buttons;
  }}
  onlostpointercapture={(event) => {
    if (gesturePointer === event.pointerId) {
      cancelActiveGesture();
      gesturePointer = null;
    }
  }}
  onpointercancel={(event) => {
    if (gesturePointer === event.pointerId) {
      cancelActiveGesture();
      gesturePointer = null;
    }
    if (rangePointer === event.pointerId) {
      rangePointer = null;
      rangeInput = null;
      cancelledRange = null;
    }
    if (stagePointer === event.pointerId) stagePointer = null;
    if (cancelledStagePointer === event.pointerId) cancelledStagePointer = null;
    if (meshDrag?.pointer === event.pointerId) endMeshDrag();
    buttonsDown = 0;
  }}
/>
<WorkbenchShell>
  {#snippet toolrail()}
    <Toolbar label="ShipCAD tools" groups={toolGroups}>
      {#snippet group(entry)}
        {#if entry.id === "selection"}
          <ToolRail
            bind:this={toolRail}
            items={entry.items}
            value={activeTool.id}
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
                {:else if item.id === "light"}
                  <circle cx="8" cy="8" r="3" />
                  <path
                    d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13M3 13l1.5-1.5m7-7L13 3"
                  />
                {:else if item.id === "stabilizers"}
                  <path d="M8 2v12M2 5v6M14 5v6M3 8h3m4 0h3" />
                {:else if item.id === "color"}
                  <circle cx="8" cy="8" r="6" />
                  <circle cx="6" cy="6" r="1" fill="currentColor" />
                  <circle cx="10" cy="5" r="1" fill="currentColor" />
                  <circle cx="5" cy="10" r="1" fill="currentColor" />
                {:else}
                  <path
                    d="M3 4h10v9H3z M1 2h3M1 2v3M15 2h-3M15 2v3M1 15h3M1 15v-3M15 15h-3M15 15v-3"
                  />
                {/if}
              </svg>
            {/snippet}
          </ToolRail>
        {:else if entry.id === "build"}
          <ToolRail
            bind:this={buildRail}
            items={buildTools}
            value={activeTool.id}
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
                {#if item.id === "curve-edge"}
                  <path d="M2 13Q3 2 14 3" />
                {:else if item.id === "split-edge"}
                  <path d="M2 12 14 4 M7 5l2 6" />
                  <circle cx="8" cy="8" r="1.5" fill="currentColor" />
                {:else}
                  <path
                    d={item.id === "remove-face"
                      ? "M2 13 8 3l6 10Z M6 9h4"
                      : "M2 13 8 3l6 10Z M8 7v4 M6 9h4"}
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
    <div role="status" class="design-status">
      {#if storageFailed}
        <p>Changes are not being saved in this browser.</p>
      {/if}
      {#each designEntries as entry (entry.id)}
        {#if entry.status === "unsupported"}
          <p>Design {entry.id} uses an unsupported format version.</p>
        {:else if entry.status === "unsafe-legacy"}
          <p>
            Design {entry.id} contains geometry that cannot be converted and
            cannot be edited.
          </p>
        {:else if entry.status === "invalid"}
          <p>Design {entry.id} contains invalid model data.</p>
        {:else if entry.status === "error"}
          <p>Design {entry.id} could not be read.</p>
        {/if}
      {/each}
      {#if incompleteArtwork}
        {#if incompleteDownloads}
          {#key incompleteDownloads}
            <p>
              Downloaded SVG artwork is incomplete. Its metadata preserves every
              layer.
            </p>
          {/key}
        {:else}
          <p>Some artwork cannot be displayed.</p>
        {/if}
      {/if}
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="editor"
      bind:this={stageElement}
      class:pan-armed={panArmed}
      class:panning={!!panDrag}
      onpointerdowncapture={(event) => {
        cancelledStagePointer = null;
        stagePointer = event.pointerId;
        startPan(event);
      }}
      onpointermovecapture={movePan}
      onpointerupcapture={endPan}
      onpointercancelcapture={endPan}
      onclickcapture={(event) => {
        if (
          event.detail > 0 &&
          (suppressClick ||
            (event instanceof PointerEvent &&
              event.pointerId === cancelledStagePointer))
        ) {
          suppressClick = false;
          cancelledStagePointer = null;
          event.stopPropagation();
          event.preventDefault();
        }
      }}
    >
      <BackdropLayers
        {backdrop}
        width={stageWidth}
        height={stageHeight}
        scale={editorScale}
        centre={view.centre}
      >
        {#snippet drawing()}
          <canvas bind:this={editorCanvas} aria-hidden="true"></canvas>
        {/snippet}
      </BackdropLayers>
      <div class="flight-previews" class:comparing={!!reference}>
        <label class="reference-control">
          Production reference
          <select bind:value={reference} aria-label="Production reference">
            <option value="">None</option>
            <option value="wasp">Wasp</option>
            <option value="fighter-mk2">Fighter Mk.2</option>
          </select>
        </label>
        {#if reference && visiblePreviews.length}
          <div class="legend">Bare artwork · length × beam</div>
        {/if}
        {#if visiblePreviews.includes("1x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            {reference}
            stabilizers={model.stabilizers ?? []}
            command={stabilizerPreview}
            items={previewItemsOrdered}
            zoom={0.5}
            height={80}
          />
        {/if}
        {#if visiblePreviews.includes("2x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            {reference}
            stabilizers={model.stabilizers ?? []}
            command={stabilizerPreview}
            items={previewItemsOrdered}
            zoom={1}
            height={104}
          />
        {/if}
        {#if visiblePreviews.includes("4x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            {reference}
            stabilizers={model.stabilizers ?? []}
            command={stabilizerPreview}
            items={previewItemsOrdered}
            zoom={2}
            height={128}
          />
        {/if}
        {#if visiblePreviews.includes("8x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            {reference}
            stabilizers={model.stabilizers ?? []}
            command={stabilizerPreview}
            items={previewItemsOrdered}
            zoom={4}
            height={208}
          />
        {/if}
      </div>
      <div class="bow" aria-hidden="true">BOW ↑</div>
      <div class="active-layer-status" role="status">
        {activeLayer
          ? `Active layer: ${layerLabels[model.parts.findIndex((part) => part.id === activeLayerId)]}`
          : "No active layer"}
      </div>
      <!-- biome-ignore lint/a11y/useSemanticElements: compact toolbar group -->
      <div class="view-controls" role="group" aria-label="View">
        <ToolButton
          label="Zoom out"
          disabled={view.level === 2}
          onActivate={() => zoomAtCentre(-1)}
          >−</ToolButton
        >
        <span aria-hidden="true">{view.level} px/u</span>
        <span class="sr-only" aria-live="polite"
          >Zoom {view.level} pixels per unit</span
        >
        <ToolButton
          label="Zoom in"
          disabled={view.level === 64}
          onActivate={() => zoomAtCentre(1)}
          >+</ToolButton
        >
        <ToolButton
          label="Fit to model"
          onActivate={() => {
            if (!dragging && !panDrag) {
              setView(
                fitView(model, { width: stageWidth, height: stageHeight }),
              );
            }
          }}
          >Fit</ToolButton
        >
      </div>
      {#if lighting}
        <LightHandle
          stage={stageElement}
          direction={model.light.direction}
          bind:handle={lightHandle}
          bind:pointer={lightPointer}
          onchange={(direction) => modelState.setLight({ direction })}
        />
      {:else}
        {#if selection.mode === "node" &&
          !stabilizing &&
          !addingFace &&
          !removingFace &&
          !curving &&
          !splittingEdge &&
          shoulderNode}
          <div
            class="shoulder-handle"
            bind:this={shoulderHandle}
            aria-keyshortcuts="Home End"
            class:dragging
            style:left={`calc(50% + ${(shoulderNode.x - view.centre.x) * editorScale}px)`}
            style:top={`calc(50% + ${(shoulderNode.y - view.centre.y) * editorScale + 32}px)`}
            tabindex="0"
            role="slider"
            aria-label="Shoulder half-width"
            aria-valuemin={MIRROR_X_MIN}
            aria-valuemax={X_MAX}
            aria-valuenow={shoulderWidth}
            aria-valuetext={`${shoulderWidth.toFixed(2)} CAD units from centreline`}
            onpointerenter={() => {
              if (!panDrag && !deferPanLeave) selection.clearHover();
            }}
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
          class:curving
          bind:this={selector}
          role="listbox"
          aria-label={stabilizing
            ? "Stabilizers stage"
            : curving
              ? "Curve Edge stage"
              : splittingEdge
                ? "Split Edge stage"
                : removingFace
                  ? "Remove Face stage"
                  : addingFace
                    ? "Add Face stage"
                    : selection.mode === "node"
                      ? "Model nodes"
                      : selection.mode === "surface"
                        ? "Model surfaces"
                        : "Layers on stage"}
          tabindex="0"
          aria-multiselectable={stabilizing ||
          addingFace ||
          removingFace ||
          splittingEdge ||
          curving
            ? undefined
            : "true"}
          aria-activedescendant={curving
            ? curveKeyboard && curveIndex >= 0
              ? `curve-edge-${curveIndex}`
              : undefined
            : stabilizing
              ? undefined
              : splittingEdge
                ? splitAim?.source === "keyboard"
                  ? `split-edge-${splitEdges.findIndex((edge) => edge[0] === splitAim?.edge[0] && edge[1] === splitAim?.edge[1])}`
                  : undefined
                : addingFace
                  ? undefined
                  : removingFace
                    ? removeAimSource === "keyboard" &&
                      removeAim &&
                      faces.some((face) => face.id === removeAim)
                      ? domId(removeAim)
                      : undefined
                    : selection.mode === "node"
                      ? activeNodeId
                        ? domId(activeNodeId)
                        : undefined
                      : selection.mode === "surface"
                        ? lastActiveFaceId
                          ? domId(lastActiveFaceId)
                          : undefined
                        : lastActiveMeshId
                          ? domId(lastActiveMeshId)
                          : undefined}
          aria-keyshortcuts={stabilizing
            ? "Escape"
            : splittingEdge || curving
              ? "ArrowLeft ArrowRight ArrowUp ArrowDown Enter Escape"
              : addingFace
                ? "ArrowLeft ArrowRight ArrowUp ArrowDown Enter Backspace Escape"
                : selection.mode === "node"
                  ? "ArrowLeft ArrowRight Escape"
                  : selection.mode === "surface"
                    ? "ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter Escape"
                    : "ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter Escape"}
          onclick={stageClick}
          onkeydown={stageKey}
          onpointerdown={(event) => {
            if (curving) startCurve(event);
            else if (stabilizing) startStabilizer(event);
            else startPlacedLayerDrag(event);
          }}
          onpointerup={(event) => {
            if (refinementPointer === event.pointerId) {
              moveCurve(event);
              finishCurve();
              return;
            }
            if (pull?.pointer === event.pointerId) {
              moveCurve(event);
              finishCurve();
              return;
            }
            endStabilizer(event);
            endPlacedLayerDrag(event);
          }}
          onpointercancel={(event) => {
            if (refinementPointer === event.pointerId) cancelActiveGesture();
            endStabilizer(event);
            endPlacedLayerDrag(event);
          }}
          onlostpointercapture={(event) => {
            if (refinementPointer === event.pointerId) cancelActiveGesture();
            endStabilizer(event);
            endPlacedLayerDrag(event);
          }}
          onpointermove={(event) => {
            if (stabilizerDrag) {
              moveStabilizer(event);
              return;
            }
            if (stabilizing) return;
            if (placedLayerDrag) {
              movePlacedLayerDrag(event);
              return;
            }
            deferPanLeave = false;
            pointerPosition = {
              clientX: event.clientX,
              clientY: event.clientY,
            };
            pointerCandidate = true;
            if (curving) {
              moveCurve(event);
              return;
            }
            const point = stagePoint(event);
            if (splittingEdge) {
              aimSplit(point);
              return;
            }
            if (removingFace) {
              const hit = point
                ? hitTestElement(
                    geometry,
                    point,
                    "surface",
                    nodePickRadius,
                    geometryFaces,
                  )
                : null;
              removeAim = hit?.id ?? null;
              removeAimSource = hit ? "pointer" : null;
              if (hit) selection.setHover(hit);
              else selection.clearHover();
              return;
            }
            if (addingFace) {
              setCandidate(point ? pointAt(point, event) : null);
              return;
            }
            const hit = point ? selectionHit(point) : null;
            if (hit) selection.setHover(hit);
            else selection.clearHover();
          }}
          onpointerleave={() => {
            if (panDrag || deferPanLeave) return;
            pointerCandidate = false;
            selection.clearHover();
            if (addingFace) candidate = null;
            leaveCurve();
            if (splittingEdge && splitAim?.source === "pointer")
              splitAim = null;
            if (removingFace && removeAimSource === "pointer") {
              removeAim = null;
              removeAimSource = null;
            }
          }}
          onblur={() => {
            if (curving && curveKeyboard && !curveSelected) {
              if (pull) cancelActiveGesture();
              else clearCurve();
            }
            if (splittingEdge && splitAim?.source === "keyboard")
              splitAim = null;
            if (removingFace && removeAimSource === "keyboard") {
              removeAim = null;
              removeAimSource = null;
              selection.clearHover();
            }
          }}
        >
          {#if stabilizing}
          {:else if curving}
            {#each curves as option, index}
              <div
                class="sr-only"
                id={`curve-edge-${index}`}
                role="option"
                tabindex="-1"
                aria-selected={curveKeyboard && curveIndex === index}
              >
                {option.curved ? "Straighten" : "Curve"}
                {option.target.smooth}
                to {option.target.corner}, guide
                {option.target.guide}
              </div>
            {/each}
          {:else if splittingEdge}
            {#each splitEdges as edge, index}
              <div
                class="sr-only"
                id={`split-edge-${index}`}
                role="option"
                tabindex="-1"
                aria-selected={splitAim?.source === "keyboard" &&
                  splitAim.edge[0] === edge[0] &&
                  splitAim.edge[1] === edge[1]}
              >
                Edge {edge[0]} to {edge[1]}
              </div>
            {/each}
          {:else if selection.mode === "node"}
            {#each geometry.nodes as node}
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
            {#each geometryFaces as face, i}
              <div
                class="sr-only"
                id={domId(face.id)}
                role="option"
                tabindex="-1"
                aria-selected={removingFace
                  ? removeSelectedUnit.has(face.id)
                  : selection.isSelected(surfaceRef(face.id))}
              >
                Face {i + 1}, {face.side}, LCH step {face.shade}
              </div>
            {/each}
          {:else}
            {#each model.parts as part, index (part.id)}
              {#if !coloring || part.kind !== "cockpit"}
                <div
                  class="sr-only"
                  id={domId(part.id)}
                  role="option"
                  tabindex="-1"
                  aria-selected={selection.isSelected(meshRef(part.id))}
                >
                  {layerLabels[index]}
                </div>
              {/if}
            {/each}
          {/if}
          <svg
            aria-hidden="true"
            width="100%"
            height="100%"
            viewBox={`${view.centre.x - stageWidth / editorScale / 2} ${view.centre.y - stageHeight / editorScale / 2} ${stageWidth / editorScale} ${stageHeight / editorScale}`}
          >
            <title>Model selection</title>
            {#if stabilizing}
              <StabilizerLayer
                pairs={model.stabilizers ?? []}
                selectedIndex={selectedStabilizer}
                preview={stabilizerPreview}
                scale={editorScale}
              />
            {:else}
              {#if curving}
                {#each curves as option}
                  <path
                    class="face-preview"
                    opacity={option.target.smooth === curveAim?.target.smooth &&
                    option.target.corner === curveAim.target.corner
                      ? 1
                      : 0.45}
                    d={curvePath(geometry, option)}
                  />
                {/each}
                {#if curveAim}
                  {#each curveEnds(curveAim.target) as end}
                    {@const s = nodeById.get(end.smooth)}
                    {@const g = nodeById.get(end.guide)}
                    {#if s && g}
                      {@const k = Math.max(
                        24 / editorScale / Math.hypot(s.x - g.x, s.y - g.y),
                        curveSelected ? end.reach : 0,
                      )}
                      <line
                        class="face-preview"
                        stroke-dasharray={4 / editorScale}
                        x1={g.x}
                        y1={g.y}
                        x2={s.x + (s.x - g.x) * k}
                        y2={s.y + (s.y - g.y) * k}
                      />
                      {#if curveSelected}
                        <circle
                          class="pending-point"
                          cx={s.x + (s.x - g.x) * end.reach}
                          cy={s.y + (s.y - g.y) * end.reach}
                          r={7 / editorScale}
                        />
                      {/if}
                      <circle
                        class="pending-point"
                        cx={s.x}
                        cy={s.y}
                        r={5 / editorScale}
                      />
                    {/if}
                  {/each}
                {/if}
              {:else if splittingEdge}
                {#if splitPreview}
                  {#each [
                    splitPreview.edge,
                    ...(splitPreview.mirrorEdge
                      ? [splitPreview.mirrorEdge]
                      : []),
                  ] as edge}
                    {@const a = nodeById.get(edge[0])}
                    {@const b = nodeById.get(edge[1])}
                    {#if a && b}
                      <line
                        class="face-preview"
                        class:invalid={!splitPreview.ok}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                      />
                    {/if}
                  {/each}
                  {#if splitPreview.ok}
                    {#each splitPreview.cuts as cut}
                      <line
                        class="face-preview"
                        x1={cut.from.x}
                        y1={cut.from.y}
                        x2={cut.to.x}
                        y2={cut.to.y}
                      />
                    {/each}
                    {#each [
                      splitPreview.point,
                      ...(splitPreview.mirrorPoint
                        ? [splitPreview.mirrorPoint]
                        : []),
                    ] as point}
                      <circle
                        class="candidate-point"
                        cx={point.x}
                        cy={point.y}
                        r={4 / editorScale}
                      />
                    {/each}
                  {/if}
                {/if}
              {:else if selection.mode === "node"}
                {#each geometry.nodes as node}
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
                {#if addingFace}
                  {#if candidate && pending.length}
                    {@const preview = [...pending, candidate].map(
                      pointPosition,
                    )}
                    <polyline
                      class="face-preview"
                      class:invalid={assessment !== null && !assessment.ok}
                      points={[
                        ...preview,
                        ...(preview.length === 3 ? [preview[0]] : []),
                      ]
                        .map((p) => `${p.x},${p.y}`)
                        .join(" ")}
                    />
                    <polyline
                      class="face-preview"
                      class:invalid={assessment !== null && !assessment.ok}
                      points={[
                        ...preview,
                        ...(preview.length === 3 ? [preview[0]] : []),
                      ]
                        .map((p) => `${-p.x},${p.y}`)
                        .join(" ")}
                    />
                  {/if}
                  {#each pending as point}
                    {@const p = pointPosition(point)}
                    <circle
                      class="pending-point"
                      cx={p.x}
                      cy={p.y}
                      r={6 / editorScale}
                    />
                  {/each}
                  {#if candidate}
                    {@const p = pointPosition(candidate)}
                    <circle
                      class="candidate-point"
                      cx={p.x}
                      cy={p.y}
                      r={3 / editorScale}
                    />
                  {/if}
                {/if}
              {:else if removingFace}
                {#each faces as face}
                  {#if removeAimUnit.has(face.id)}
                    <path
                      class="facet remove-aim"
                      d={outlineData(face.vertices)}
                    />
                  {/if}
                {/each}
                {#each faces as face}
                  {#if removeFootprint.has(face.id)}
                    <path
                      class="facet remove-footprint"
                      data-remove-face-id={face.id}
                      d={outlineData(face.vertices)}
                    />
                  {/if}
                {/each}
              {:else if selection.mode === "surface"}
                {#each geometryFaces as face}
                  {@const selected = selection.isSelected(surfaceRef(face.id))}
                  {@const active =
                    activeUnit.has(face.id) && selection.current.length === 0}
                  {@const hovered = hoveredUnit.has(face.id)}
                  {@const edges = panelFaceEdges.get(face.id)}
                  <path
                    class="facet"
                    data-face-id={face.id}
                    d={outlineData(face.vertices)}
                    class:in-panel={!!edges}
                    class:selected
                    class:active
                    class:hovered
                  />
                  {#if edges}
                    <path
                      class="edges"
                      d={edgePath(edges, face)}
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
                    r={2.8 / editorScale}
                  />
                {/if}
              {:else}
                {#each meshGeometry as mesh}
                  {#if !coloring || mesh.part.kind !== "cockpit"}
                    <g data-mesh-id={mesh.id}>
                      {#if mesh.part.kind === "circle"}
                        <circle
                          class="disc"
                          cx={mesh.part.x}
                          cy={mesh.part.y}
                          r={mesh.part.radius}
                          class:selected={selection.isSelected(
                            meshRef(mesh.id),
                          )}
                          class:hovered={selection.isHover(meshRef(mesh.id))}
                        />
                      {/if}
                      {#each mesh.shapes as shape}
                        <path
                          class="facet"
                          d={outlineData(shape)}
                          class:selected={selection.isSelected(
                            meshRef(mesh.id),
                          )}
                          class:hovered={selection.isHover(meshRef(mesh.id))}
                        />
                      {/each}
                      {#if selection.isSelected(meshRef(mesh.id)) &&
                        mesh.bounds}
                        <rect
                          class="frame"
                          x={mesh.bounds.minX}
                          y={mesh.bounds.minY}
                          width={mesh.bounds.width}
                          height={mesh.bounds.length}
                        />
                      {/if}
                    </g>
                  {/if}
                {/each}
                <!-- The empty mesh markers draw over every part. -->
                {#each meshGeometry as mesh}
                  {#if mesh.part.kind === "mesh" &&
                    !mesh.faces.length &&
                    selection.isSelected(meshRef(mesh.id))}
                    <path
                      class="empty-marker"
                      class:hovered={selection.isHover(meshRef(mesh.id))}
                      d="M-4,-4L4,4M-4,4L4,-4"
                    />
                  {/if}
                {/each}
              {/if}
            {/if}
          </svg>
        </div>
      {/if}
    </div>
  {/snippet}
  {#snippet sidesheets()}
    {#snippet toolOptionsContent()}
      <div bind:this={toolOptions}>
        {#key coloring}
          <SideSheetSection
            titleId={optionsHeadingId}
            title={selection.mode === "mesh" &&
            !lighting &&
            !stabilizing &&
            !coloring &&
            !addingFace &&
            !removingFace &&
            !splittingEdge
              ? "Layers"
              : activeTool.label}
          >
            {#if stabilizing}
              <p class="empty">
                Click the stage to place a pair. Drag a slit to move it or its
                handle to aim.
              </p>
              <SegmentedControl
                label="Turn preview"
                options={["Idle", "Left", "Right"]}
                bind:value={
                  () =>
                    stabilizerPreview === "idle"
                      ? "Idle"
                      : stabilizerPreview === "left"
                        ? "Left"
                        : "Right",
                  (value) => {
  stabilizerPreview = value.toLowerCase() as typeof stabilizerPreview;
}
                }
              />
              <div class="stabilizer-summary">
                <p>
                  Turn:
                  {Math.abs(stabilizerResult.turn) < 1e-9
                    ? "zero"
                    : `${stabilizerResult.turn > 0 ? "Left" : "Right"} ${Math.abs(stabilizerResult.turn).toFixed(2)}`}
                  u
                </p>
                <p>
                  Push: x {stabilizerResult.force.x.toFixed(2)}, y
                  {stabilizerResult.force.y.toFixed(2)}
                  u
                </p>
                <p class="stabilizer-legend">
                  <span class="exhaust-key"></span>
                  Exhaust <span class="force-key"></span> Force
                </p>
              </div>
              {#if stabilizerResult.outlets.length}
                <fieldset
                  class="stabilizer-pairs"
                  aria-label="Stabilizer pairs"
                >
                  {#each stabilizerResult.outlets as outlet, index}
                    <button
                      type="button"
                      class="stabilizer-pair"
                      class:selected={selectedStabilizer === index}
                      aria-pressed={selectedStabilizer === index}
                      onclick={() => (selectedStabilizer = index)}
                    >
                      <span>Pair {index + 1}</span>
                      <span
                        >{stabilizerResult.burn ? "Signed lever" : "Geometry"}:
                        {(stabilizerResult.burn
                          ? outlet.lever
                          : outlet.groupContribution
                        ).toFixed(2)}
                        u</span
                      >
                    </button>
                  {/each}
                </fieldset>
              {/if}
              {#if selectedPair && selectedStabilizer !== null}
                {#each [
                  ["x", "Distance from centreline", "u"],
                  ["y", "Fore/aft position", "u"],
                  ["aim", "Aim", "°"],
                ] as [axis, label, unit]}
                  <label class="stabilizer-field">
                    <span
                      >{label}
                      <span class="stabilizer-unit">({unit})</span></span
                    >
                    <input
                      type="number"
                      step="any"
                      min={axis === "x" ? 0 : undefined}
                      value={selectedPair[axis as "x" | "y" | "aim"]}
                      onkeydown={(event) => {
                        if (event.key === "Escape") {
                          event.currentTarget.value = String(
                            selectedPair[axis as "x" | "y" | "aim"],
                          );
                          event.stopPropagation();
                        }
                      }}
                      onchange={(event) => {
                        const value = event.currentTarget.valueAsNumber;
                        if (
                          Number.isFinite(value) &&
                          selectedStabilizer !== null
                        )
                          modelState.updateStabilizer(selectedStabilizer, {
                            [axis]: axis === "x" ? Math.max(0, value) : value,
                          });
                        event.currentTarget.value = String(
                          selectedPair[axis as "x" | "y" | "aim"],
                        );
                      }}
                    >
                  </label>
                {/each}
                {#if selectedStabilizer > 0}
                  <SegmentedControl
                    label="Firing relationship"
                    wrap
                    options={["Same side", "Opposite side"]}
                    bind:value={
                      () =>
                        selectedPair.side === model.stabilizers?.[0]?.side
                          ? "Same side"
                          : "Opposite side",
                      (value) => {
  if (selectedStabilizer !== null)
    modelState.updateStabilizer(selectedStabilizer, {
      side:
        value === "Same side"
          ? (model.stabilizers?.[0]?.side ?? 1)
          : (-(model.stabilizers?.[0]?.side ?? 1) as 1 | -1),
    });
}
                    }
                  />
                  <p class="empty">Relative to pair 1.</p>
                {/if}
                <ActionGroup label="Stabilizer options">
                  <button
                    type="button"
                    class="btn btn-normal"
                    onclick={() => {
                      if (selectedStabilizer !== null)
                        modelState.deleteStabilizer(selectedStabilizer);
                      selectedStabilizer = null;
                    }}
                  >
                    Delete pair
                  </button>
                </ActionGroup>
              {/if}
            {:else if lighting}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="option"
                onkeydowncapture={(event) => {
                  const direction = directionStep(event, model.light.direction);
                  if (direction === undefined) return;
                  event.preventDefault();
                  modelState.setLight({ direction });
                }}
              >
                <RingSlider
                  label="Direction"
                  min={0}
                  max={359}
                  step={1}
                  unit="°"
                  bind:value={
                    () => Math.round(model.light.direction) % 360,
                    (direction) => modelState.setLight({ direction })
                  }
                />
              </div>
              <RingSlider
                label="Elevation"
                min={0}
                max={90}
                step={1}
                unit="°"
                bind:value={
                  () => Math.round(model.light.elevation),
                  (elevation) => modelState.setLight({ elevation })
                }
              />
              <SegmentedControl
                label="Facet response"
                options={["Classic", "Balanced"]}
                bind:value={
                  () =>
                    model.light.response === "balanced"
                      ? "Balanced"
                      : "Classic",
                  setFacetResponse
                }
              />
              <RingSlider
                label="Facet contrast"
                min={50}
                max={200}
                step={10}
                unit="%"
                bind:value={
                  () => model.light.contrast ?? 100,
                  (contrast) => modelState.setLight({ contrast })
                }
              />
              <ActionGroup label="Facet contrast options">
                <button
                  type="button"
                  class="btn btn-normal"
                  onclick={() => modelState.setLight({ contrast: 100 })}
                >
                  Reset facet contrast
                </button>
              </ActionGroup>
              <ActionGroup label="Light options">
                <button
                  type="button"
                  class="btn btn-normal"
                  onclick={() => modelState.setLight(DEFAULT_LIGHT)}
                >
                  Reset light
                </button>
              </ActionGroup>
            {:else if addingFace}
              <p class="empty">
                {assessment && !assessment.ok
                  ? assessment.reason
                  : `${pending.length} of 3 points`}
              </p>
            {:else if removingFace}
              <p class="empty" role="status">
                {#if removeBlocked}
                  This cut would break a surviving curve or its straight guide.
                  Straighten the curve first.
                {:else}
                  Click a face or panel to mark the cut, then click the same
                  face or panel to remove it. Or aim with the arrow keys and
                  press Enter twice.
                {/if}
              </p>
            {:else if curving}
              <p class="empty" aria-live="polite">
                {curveReason ??
                  (pull
                    ? "Pull across the edge or use ↑ and ↓. Press Escape to cancel."
                    : curveSelected
                      ? "Curved edge selected."
                      : "Drag an edge to curve it, or aim with the arrow keys and press Enter. Select a curve to refine or straighten it.")}
              </p>
              {#if selectedCurve}
                {@const current = selectedCurve.target}
                <label>
                  Smooth end and guide
                  <select
                    aria-label="Smooth end and guide"
                    value={refinementChoices.findIndex(
                      (c) =>
                        c.smooth === current.smooth &&
                        c.guide === current.guide &&
                        c.second?.guide === current.second?.guide,
                    )}
                    onchange={(event) => {
                      const choice =
                        refinementChoices[Number(event.currentTarget.value)];
                      if (choice)
                        previewRefinement(
                          { target: choice, curved: true },
                          choice.reach,
                        );
                    }}
                    onkeydown={(event) => {
                      if (event.key === "Escape") cancelRefinement();
                    }}
                  >
                    {#each refinementChoices as choice, index}
                      <option value={index}>
                        {#if choice.second}
                          Both Smooth · {choice.smooth} via {choice.guide} ·
                          {choice.corner}
                          via {choice.second.guide}
                        {:else}
                          Smooth: {choice.smooth}; Corner: {choice.corner};
                          Guide: {choice.guide}
                        {/if}
                      </option>
                    {/each}
                  </select>
                </label>
                {#each curveEnds(current) as end, index}
                  {@const label = current.second
                    ? `${end.smooth} reach (%)`
                    : "Reach (%)"}
                  <label>
                    {label}
                    <input
                      aria-label={label}
                      type="number"
                      step="any"
                      value={refinement && !refinementValid
                        ? undefined
                        : end.reach * 100}
                      oninput={(event) => {
                        if (selectedCurve)
                          changeReach(
                            selectedCurve,
                            index,
                            event.currentTarget.valueAsNumber / 100,
                          );
                      }}
                      onkeydown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          cancelRefinement();
                        }
                      }}
                    >
                  </label>
                {/each}
                <ActionGroup label="Curve options">
                  <button
                    type="button"
                    class="btn btn-normal"
                    disabled={!refinement || !refinementValid}
                    onclick={() => {
                      modelState.finishGesture();
                      releaseGestureWaiters();
                      refinement = null;
                      clearCurve();
                      selector?.focus();
                    }}
                  >
                    Apply refinement
                  </button>
                  <button
                    type="button"
                    class="btn btn-normal"
                    disabled={!!refinement}
                    onclick={() => {
                      if (!curveSelected) return;
                      curveReason = modelState.straighten(curveSelected.target);
                      if (!curveReason) {
                        clearCurve();
                        selector?.focus();
                      }
                    }}
                  >
                    Straighten
                  </button>
                </ActionGroup>
              {/if}
            {:else if splittingEdge}
              <p class="empty">
                {splitPreview && !splitPreview.ok
                  ? splitPreview.reason
                  : "Click an edge to split it, or aim with the arrow keys and press Enter."}
              </p>
            {:else if selection.mode === "node"}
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
                    digits={2}
                    valueText={option.shown.kind === "none"
                      ? ""
                      : option.shown.kind === "mixed"
                        ? "Mixed"
                        : option.axis !== "z" &&
                            isOffStep(option.shown.value, option.step)
                          ? `${option.shown.value} u`
                          : undefined}
                    disabled={option.shown.kind === "none" || option.locked}
                  />
                </div>
                {#if option.axis === "z"}
                  <label class="stamp-field"
                    >Z height value
                    <input
                      type="number"
                      min={option.min}
                      max={option.max}
                      step={option.step}
                      value={option.shown.kind === "value"
                        ? option.shown.value
                        : ""}
                      disabled={option.shown.kind === "none" || option.locked}
                      onkeydown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                      }}
                      onchange={(event) => {
                        const value = event.currentTarget.valueAsNumber;
                        if (Number.isFinite(value)) setNodeOption("z", value);
                        const input = event.currentTarget;
                        queueMicrotask(() => {
                          const shown = nodeOptions.find(
                            (item) => item.axis === "z",
                          )?.shown;
                          input.value =
                            shown?.kind === "value" ? String(shown.value) : "";
                        });
                      }}
                    >
                  </label>
                {/if}
              {/each}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="option"
                onpointerdowncapture={(event) => {
                  if (
                    gesturePointer === event.pointerId &&
                    event.target instanceof HTMLInputElement &&
                    event.target.type === "range" &&
                    slideShown.kind !== "none"
                  ) {
                    slideDrag = {
                      start:
                        slideShown.kind === "value" ? slideShown.value : null,
                      x: event.clientX,
                      moved: 0,
                    };
                  }
                }}
                onkeydowncapture={(event) => {
                  if (
                    slideShown.kind !== "value" ||
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey
                  )
                    return;
                  const direction = ["ArrowUp", "ArrowRight"].includes(
                    event.key,
                  )
                    ? 1
                    : ["ArrowDown", "ArrowLeft"].includes(event.key)
                      ? -1
                      : 0;
                  if (direction && isOffStep(slideShown.value, 5)) {
                    event.preventDefault();
                    const next = boundedStepFrom(
                      slideShown.value,
                      5,
                      direction,
                      5,
                      95,
                    );
                    if (next !== null)
                      modelState.setNodeSlide(selectedNodeIds, next / 100);
                  }
                }}
              >
                <RingSlider
                  bind:value={
                    () => (slideShown.kind === "none" ? 5 : slideShown.value),
                    (value) => {
  const applied =
    slideDrag?.start != null
      ? dragFrom(slideDrag.start, 5, value, slideDrag.moved)
      : value;
  if (
    applied !== null &&
    !(
      slideDrag?.start != null &&
      ((slideDrag.start > 95 && slideDrag.moved > 0) ||
        (slideDrag.start < 5 && slideDrag.moved < 0))
    )
  )
    modelState.setNodeSlide(selectedNodeIds, applied / 100);
}
                  }
                  min={5}
                  max={95}
                  step={5}
                  label="Slide"
                  unit="%"
                  valueText={slideShown.kind === "none"
                    ? ""
                    : slideShown.kind === "mixed"
                      ? "Mixed"
                      : `${Number(slideShown.value.toFixed(10))} %`}
                  disabled={slideShown.kind === "none"}
                />
              </div>
              <ActionGroup label="Node options"
                ><button
                  type="button"
                  class="btn btn-normal"
                  aria-disabled={anyLocked ? undefined : "true"}
                  onclick={() => {
                    if (anyLocked) modelState.unlockNodes(selectedNodeIds);
                  }}
                >
                  Unlock
                </button></ActionGroup
              >
              <NodeProfiles {geometry} nodes={selectedNodes} />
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
              <ActionGroup label="Surface shade">
                {#each ["darker", "auto", "lighter"] as command}
                  <button
                    type="button"
                    class="btn btn-normal"
                    aria-disabled={surfaceReadouts.length === 1
                      ? undefined
                      : "true"}
                    onclick={() => {
                      if (surfaceReadouts.length === 1)
                        modelState.adjustSurfaceShade(
                          surfaceReadouts[0].id,
                          command as "darker" | "auto" | "lighter",
                        );
                    }}
                  >
                    {command === "darker"
                      ? "Darker"
                      : command === "auto"
                        ? "Auto"
                        : "Lighter"}
                  </button>
                {/each}
              </ActionGroup>
              {#each surfaceReadouts as surfaceReadout, index (surfaceReadout.id)}
                {@const label =
                  surfaceReadouts.length > 1
                    ? `Surface ${index + 1}`
                    : "Surface readout"}
                {#if surfaceReadouts.length > 1}
                  <strong>{label}</strong>
                {/if}
                <dl class="surface-readout" aria-label={label}>
                  <dt>Tilt</dt>
                  <dd>{surfaceReadout.tilt}°</dd>
                  <dt>Facing</dt>
                  <dd>{surfaceReadout.facing}</dd>
                  <dt>Material</dt>
                  <dd>{surfaceReadout.material}</dd>
                  <dt>Automatic</dt>
                  <dd>{surfaceReadout.automatic}</dd>
                  <dt>Adjustment</dt>
                  <dd>
                    {surfaceReadout.adjustment > 0
                      ? `+${surfaceReadout.adjustment}`
                      : surfaceReadout.adjustment}
                  </dd>
                  <dt>Ramp stop</dt>
                  <dd>
                    {surfaceReadout.stop}
                    <span
                      class="color-swatch"
                      style:background-color={surfaceReadout.color}
                      aria-hidden="true"
                    ></span>
                  </dd>
                </dl>
              {/each}
              {#if linkStatus === "refused"}
                <p class="refusal" id="ship-cad-link-refused">
                  These faces can't share a plane within the height range.
                </p>
              {/if}
            {:else if selection.mode === "mesh"}
              {#if !coloring}
                <CommandBar label="Layer commands" commands={layerCommands}>
                  {#snippet icon(id)}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                    >
                      {#if id === "add-mesh"}
                        <path d="M1 12 6 3l4 9Z M12 7v6 M9 10h6" />
                      {:else if id === "add-cockpit"}
                        <path
                          d="M1 12V9a5 5 0 0 1 10 0 M1 12h7 M12 8v6 M9 11h6"
                        />
                      {:else if id === "add-circle"}
                        <circle cx="6" cy="7" r="5" />
                        <path d="M12 9v6 M9 12h6" />
                      {:else if id === "raise"}
                        <path d="M8 13V3 M3 8l5-5 5 5" />
                      {:else if id === "lower"}
                        <path d="M8 3v10 M3 8l5 5 5-5" />
                      {:else}
                        <path
                          d="M2 4h12 M6 4V2h4v2 M4 4l1 10h6l1-10 M7 6v6 M9 6v6"
                        />
                      {/if}
                    </svg>
                  {/snippet}
                </CommandBar>
                <SideSheetList
                  entries={layers}
                  selectedIds={selectedLayerIds}
                  entryId={lastActiveMeshId}
                  labelledby={optionsHeadingId}
                  onactivate={selectMesh}
                  onrename={(id, text) => modelState.renamePart(id, text)}
                  renameMaxLength={NAME_MAX}
                />
              {:else}
                <div
                  class="layers"
                  role="listbox"
                  aria-label="Layers"
                  aria-multiselectable="true"
                  tabindex="0"
                  aria-activedescendant={lastActiveMeshId
                    ? layerId(lastActiveMeshId)
                    : undefined}
                  bind:this={layerList}
                  onkeydown={layerKey}
                  onfocus={revealLayerPosition}
                  onpointerleave={() => hoverLayer(null)}
                >
                  {#each layers as layer (layer.id)}
                    <!-- Keys belong to the listbox; a row only takes the pointer. -->
                    <!-- svelte-ignore a11y_click_events_have_key_events -->
                    <!-- biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the listbox -->
                    <div
                      class="layer"
                      id={layerId(layer.id)}
                      role="option"
                      tabindex="-1"
                      aria-selected={selection.isSelected(meshRef(layer.id))}
                      aria-disabled={layer.disabled || undefined}
                      class:unavailable={layer.disabled}
                      aria-label={layer.label}
                      aria-describedby={layer.trailing
                        ? layerEditingId(layer.id)
                        : undefined}
                      class:selected={selection.isSelected(meshRef(layer.id))}
                      class:hovered={selection.isHover(meshRef(layer.id))}
                      class:active={layer.id === lastActiveMeshId}
                      onpointerdown={(event) => {
                        if (layer.disabled) event.preventDefault();
                      }}
                      onclick={(event) => clickLayer(event, layer.id)}
                      onpointerenter={() => hoverLayer(layer.id)}
                    >
                      <span>{layer.label}</span>
                      {#if layer.trailing}
                        <span id={layerEditingId(layer.id)} class="editing"
                          >{layer.trailing}</span
                        >
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}
              {#if coloring}
                <h3>Colormap</h3>
                {#if selectedColorLayers.length && !selectedColorLabel}
                  <div>Mixed</div>
                {/if}
                <SegmentedControl
                  label="Colormap"
                  options={colorLabels}
                  stretch
                  wrap
                  disabledOptions={selectedColorLayers.length
                    ? []
                    : colorLabels}
                  bind:value={
                    () => selectedColorLabel,
                    (value) => {
  const choice = colorChoices.find((item) => item.label === value);
  if (choice && selectedColorLayers.length)
    modelState.setColormap(selectedLayerIds, choice.id);
}
                  }
                >
                  {#snippet optionSuffix(label)}
                    <span
                      class="color-swatch"
                      aria-hidden="true"
                      style:background={colorChoices.find(
                        (item) => item.label === label,
                      )?.colors[5]}
                    ></span>
                  {/snippet}
                </SegmentedControl>
              {:else}
                <h3>Artwork</h3>
                <label class="stamp-picker"
                  >Import PNG or SVG
                  <input
                    type="file"
                    accept="image/png,image/svg+xml,.png,.svg"
                    disabled={activeLayer?.kind !== "mesh" ||
                      !geometryFaces.length}
                    onchange={chooseStamp}
                  >
                </label>
                {#if stampError}
                  <p class="refusal" role="status">{stampError}</p>
                {/if}
                {#if activeLayer?.kind === "mesh" && activeLayer.stamps?.length}
                  <label class="stamp-field"
                    >Stamp
                    <select
                      value={selectedStampId ?? ""}
                      onchange={(event) =>
                        (selectedStampId = event.currentTarget.value || null)}
                    >
                      <option value="">Select artwork</option>
                      {#each activeLayer.stamps as stamp (stamp.id)}
                        <option value={stamp.id}>{stamp.name}</option>
                      {/each}
                    </select>
                  </label>
                {/if}
                {#if selectedStamp && activeLayer?.kind === "mesh"}
                  {#each [
                    ["x", "X"],
                    ["y", "Y"],
                    ["rotation", "Rotation (clockwise °)"],
                    ["width", "Width"],
                    ["height", "Height"],
                  ] as const as [key, label]}
                    <label class="stamp-field"
                      >{label}
                      <input
                        type="number"
                        step="any"
                        min={key === "width" || key === "height"
                          ? 0.01
                          : undefined}
                        value={selectedStamp[key]}
                        onkeydown={(event) => {
                          if (event.key === "Escape") {
                            event.currentTarget.value = String(
                              selectedStamp[key],
                            );
                            event.stopPropagation();
                          }
                        }}
                        onchange={(event) => {
                          const value = event.currentTarget.valueAsNumber;
                          if (
                            Number.isFinite(value) &&
                            activeLayer?.kind === "mesh"
                          )
                            modelState.updateMeshStamp(
                              activeLayer.id,
                              selectedStamp.id,
                              {
                                [key]: value,
                              },
                            );
                          event.currentTarget.value = String(
                            selectedStamp[key],
                          );
                        }}
                      >
                    </label>
                  {/each}
                  <ActionGroup label="Artwork options"
                    ><button
                      type="button"
                      class="btn btn-normal"
                      onclick={() => {
                        if (activeLayer?.kind === "mesh")
                          modelState.removeMeshStamp(
                            activeLayer.id,
                            selectedStamp.id,
                          );
                        selectedStampId = null;
                      }}
                    >
                      Remove artwork
                    </button></ActionGroup
                  >
                {/if}
                <fieldset class="placed-options" aria-label="Cockpit">
                  <h3>Cockpit</h3>
                  {#if canEditCockpits && !selectedCockpitLabel}
                    <div>Mixed</div>
                  {/if}
                  <SegmentedControl
                    label="Cockpit"
                    options={cockpitLabels}
                    stretch
                    wrap
                    disabledOptions={canEditCockpits ? [] : cockpitLabels}
                    bind:value={
                      () => selectedCockpitLabel,
                      (value) => {
  const choice = cockpitChoices.find((item) => item.label === value);
  if (canEditCockpits && choice)
    modelState.setCockpitType(selectedLayerIds, choice.id);
}
                    }
                  />
                  {#each ["x", "y"] as const as axis}
                    <PlacedLayerRange
                      {axis}
                      values={selectedCockpits.map((part) => part[axis])}
                      onedit={(value) =>
                        modelState.setCockpitAxis(
                          selectedLayerIds,
                          axis,
                          value,
                        )}
                    />
                  {/each}
                </fieldset>
                <fieldset class="placed-options" aria-label="Circle">
                  <h3>Circle</h3>
                  {#if canEditCircles && !selectedShadingLabel}
                    <div>Mixed</div>
                  {/if}
                  <SegmentedControl
                    label="Shading"
                    options={shadingLabels}
                    stretch
                    disabledOptions={canEditCircles ? [] : shadingLabels}
                    bind:value={() => selectedShadingLabel, setShading}
                  />
                  {#each ["x", "y", "radius"] as const as axis}
                    <PlacedLayerRange
                      {axis}
                      values={selectedCircles.map((part) => part[axis])}
                      onedit={(value) =>
                        modelState.setCircleAxis(selectedLayerIds, axis, value)}
                    />
                  {/each}
                </fieldset>
                <h3>Mesh</h3>
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                  class="option"
                  onpointerdowncapture={(event) =>
                    startMeshDrag(event, "scale")}
                  onlostpointercapture={cancelMeshDrag}
                >
                  <RingSlider
                    label="Scale"
                    min={MESH_SCALE_MIN}
                    max={MESH_SCALE_MAX}
                    step={MESH_SCALE_STEP}
                    unit="%"
                    disabled={!canTransformMeshes}
                    valueText={`${Number(meshScale.toFixed(8))} %`}
                    bind:value={
                      () => meshScale,
                      (value) => updateMeshTransform("scale", value)
                    }
                  />
                </div>
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                  class="option"
                  onpointerdowncapture={(event) => startMeshDrag(event, "move")}
                  onlostpointercapture={cancelMeshDrag}
                >
                  <RingSlider
                    label="Move Y"
                    min={MESH_MOVE_Y_MIN}
                    max={MESH_MOVE_Y_MAX}
                    step={MESH_MOVE_Y_STEP}
                    unit="u"
                    disabled={!canTransformMeshes}
                    valueText={`${Number(meshMove.toFixed(8))} u`}
                    bind:value={
                      () => meshMove,
                      (value) => updateMeshTransform("move", value)
                    }
                  />
                </div>
              {/if}
            {:else}
              <p class="empty">No options</p>
            {/if}
          </SideSheetSection>
        {/key}
      </div>
    {/snippet}
    {#snippet stageContent()}
      <BackdropSection {backdrop} />
    {/snippet}
    {#snippet designsContent()}
      <SideSheetSection title="Library">
        <ActionGroup label="Designs" navigation="directional">
          <button class="btn btn-normal" type="button" onclick={addDesign}>
            Add a Design
          </button>
          {#each designEntries as entry (entry.id)}
            <button
              class="btn btn-normal"
              type="button"
              aria-pressed={entry.id === activeDesign}
              disabled={entry.status !== "valid"}
              onclick={() => selectDesign(entry.id)}
            >
              Design {entry.id}
            </button>
          {/each}
        </ActionGroup>
      </SideSheetSection>
    {/snippet}
    <SideSheetDock
      bind:this={sheetDock}
      sheets={[
        {
          id: "tool-options",
          title: "Options",
          label: "Options",
          content: toolOptionsContent,
        },
        {
          id: "designs",
          title: "Designs",
          label: "Designs",
          content: designsContent,
        },
        {
          id: "stage",
          title: "Stage",
          label: "Stage",
          initialOpen: false,
          content: stageContent,
        },
      ]}
    />
  {/snippet}
</WorkbenchShell>
<style>
.stabilizer-summary,
.stabilizer-pairs {
  display: grid;
  gap: var(--spacing-xs);
  margin-block: var(--spacing-sm);
  font-size: var(--font-size-caption);
}
.stabilizer-summary p {
  margin: 0;
}
.stabilizer-legend {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}
.exhaust-key,
.force-key {
  width: 1.5em;
  border-top: 2px solid var(--color-brand);
}
.force-key {
  margin-left: var(--spacing-sm);
  border-top: 2px dashed var(--color-text);
}
.stabilizer-pair {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-sm);
  padding: var(--spacing-xs) var(--spacing-sm);
  color: var(--color-text);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.stabilizer-pair.selected {
  border-color: var(--color-selected);
}
.stabilizer-pair:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
}
.stabilizer-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  margin-block: var(--spacing-sm);
  font-size: var(--font-size-caption);
}
.stabilizer-field input {
  width: 5.5em;
  min-width: 0;
  padding: var(--spacing-xs);
  color: var(--color-text);
  background: var(--color-void);
  border: 1px solid var(--color-border);
  font: inherit;
}
.stabilizer-unit {
  color: var(--color-text-muted);
}
.surface-readout {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: var(--spacing-xs) var(--spacing-sm);
  margin: 0;
  font-size: var(--font-size-caption);
}
.surface-readout dt {
  color: var(--color-text-muted);
}
.surface-readout dd {
  margin: 0;
  text-align: right;
}
.color-swatch {
  display: inline-block;
  flex: none;
  width: 0.8em;
  height: 0.8em;
  margin-left: var(--spacing-xs);
  border: 1px solid currentColor;
}
.layer.unavailable {
  opacity: 0.45;
  cursor: not-allowed;
}
.stamp-picker,
.stamp-field {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  margin-block: var(--spacing-sm);
}
.stamp-field input,
.stamp-field select,
.stamp-picker input {
  max-width: 100%;
}
.design-status {
  position: absolute;
  z-index: 10;
  pointer-events: none;
}
.design-status p {
  margin: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
  color: var(--color-alert);
}

.face-preview {
  fill: none;
  stroke: var(--color-action);
  stroke-width: 1.5px;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.face-preview.invalid {
  stroke: var(--color-alert);
}
.pending-point {
  fill: none;
  stroke: var(--color-action);
  stroke-width: 2px;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.candidate-point {
  fill: var(--color-action);
  pointer-events: none;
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
.selector .facet.remove-aim:not(.in-panel) {
  fill: color-mix(in lch, var(--color-text) 12%, transparent);
  stroke: var(--color-text);
  stroke-width: 1.5px;
  vector-effect: non-scaling-stroke;
}
.selector .facet.remove-footprint:not(.in-panel) {
  fill: transparent;
  stroke: #ff6b6b;
  stroke-width: 2;
  stroke-dasharray: 5 3;
  vector-effect: non-scaling-stroke;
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
.selector.curving {
  touch-action: none;
}
.selector {
  user-select: none;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.selector:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.selector :is(.facet, .disc) {
  fill: transparent;
}
.selector :is(.facet, .disc).hovered {
  fill: color-mix(in lch, var(--color-text) 12%, transparent);
}
.selector :is(.facet, .disc).selected {
  fill: color-mix(in lch, var(--color-selected) 18%, transparent);
}
.selector :is(.facet, .disc).selected.hovered {
  fill: color-mix(in lch, var(--color-selected) 28%, transparent);
}
/* A shape's outline, or for a panel face its edges other than inner edges,
   which the panel draws dashed over every face in each state. */
.selector
  :is(
    .facet:not(.in-panel),
    .disc.hovered,
    .disc.selected,
    .edges,
    .inner-edge
  ) {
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
.selector :is(.facet:not(.in-panel), .disc, .edges, .inner-edge).selected {
  stroke: var(--color-selected);
  stroke-width: 1.5;
}
.selector
  :is(.facet:not(.in-panel), .disc, .edges, .inner-edge).selected.hovered {
  stroke: var(--color-text);
  stroke-width: 2px;
}
/* The keyboard position's unit, shown while nothing is selected: a heavier
   focus-ring stroke. Its outer edges stay solid and its inner edges keep
   their dash, so only inner edges are ever dashed. */
.selector:focus-visible :is(.facet:not(.in-panel), .edges, .inner-edge).active {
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
/* The empty mesh marker: the selection frame's selected styling. */
.empty-marker {
  fill: none;
  stroke: var(--color-selected);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.empty-marker.hovered {
  stroke: var(--color-text);
  stroke-width: 2px;
}
.layers {
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.layers:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.layer {
  display: flex;
  align-items: baseline;
  padding: var(--spacing-xs) var(--spacing-sm);
  border-left: 2px solid transparent;
  color: var(--color-text);
  font-size: var(--font-size-caption);
  cursor: default;
  user-select: none;
  overflow-wrap: anywhere;
}
.layer.hovered {
  background: color-mix(in lch, var(--color-text) 12%, transparent);
}
.layer.selected {
  background: color-mix(in lch, var(--color-selected) 18%, transparent);
  border-left-color: var(--color-selected);
}
.layer.selected.hovered {
  background: color-mix(in lch, var(--color-selected) 28%, transparent);
}
.layers:focus-visible .layer.active {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.placed-options {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-sm);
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
.editing {
  margin-inline-start: auto;
  padding-inline-start: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.active-layer-status {
  position: absolute;
  z-index: 3;
  left: 16px;
  bottom: 56px;
  padding: var(--spacing-xs);
  color: var(--color-text);
  background: var(--color-void);
  font-size: var(--font-size-caption);
  pointer-events: none;
}
.view-controls {
  position: absolute;
  z-index: 3;
  left: 16px;
  bottom: 16px;
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  color: var(--color-text);
  background: var(--color-void);
  font-size: var(--font-size-caption);
}
.editor.pan-armed,
.editor.pan-armed :global(*) {
  cursor: grab;
}
.editor.panning,
.editor.panning :global(*) {
  cursor: grabbing;
}
.flight-previews {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 2;
  max-width: calc(50% - 48px);
  max-height: calc(100% - 32px);
  overflow-y: auto;
  pointer-events: none;
}
.flight-previews.comparing,
.reference-control {
  pointer-events: auto;
}
.reference-control,
.legend {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--spacing-xs);
  padding: var(--spacing-xs);
  font-family: var(--font-family-ui);
  color: var(--color-text);
  background: var(--color-void);
  font-size: var(--font-size-caption);
}
.reference-control select {
  font: inherit;
  color: inherit;
  background: var(--color-elev-1);
  border: 1px solid var(--color-border);
  padding: var(--spacing-xs);
}
.preview-icon {
  font: 10px var(--font-family-ui);
}
</style>
