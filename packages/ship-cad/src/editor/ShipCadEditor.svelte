<script lang="ts">
import ActionGroup from "@void-drift/design-system/ActionGroup.svelte";
import type { CockpitId } from "@void-drift/design-system/cockpits";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheetDock from "@void-drift/design-system/SideSheetDock.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggleRail from "@void-drift/design-system/ToolToggleRail.svelte";
import type { ToolRailItem } from "@void-drift/design-system/tool-rail";
import { tick } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
import { activeGeometry } from "../lib/active-geometry";
import {
  type AddFacePoint,
  assessAddFace,
  snapAddFacePosition,
} from "../lib/add-face";
import { faceCentroid } from "../lib/body";
import { colormaps } from "../lib/colormaps";
import { canMove, type MeshMove } from "../lib/mesh-order";
import { projectMeshStamp } from "../lib/mesh-stamp-projection";
import { captureMeshBaseline, type MeshBaseline } from "../lib/mesh-transform";
import { fillGroups, meshesOf, resolveFaces } from "../lib/model";
import {
  type CockpitPart,
  type ColormapId,
  cockpitPartSchema,
  MESH_MOVE_Y_MAX,
  MESH_MOVE_Y_MIN,
  MESH_MOVE_Y_STEP,
  MESH_SCALE_MAX,
  MESH_SCALE_MIN,
  MESH_SCALE_REST,
  MESH_SCALE_STEP,
  MIRROR_X_MIN,
  type Model,
  type NodeAxis,
  X_MAX,
  X_MIN,
} from "../lib/model-schema";
import { AXIS_LIMITS, axisValue, readout } from "../lib/node-position";
import { canUnlink, linkState } from "../lib/panels";
import { removeFootprint as footprintOf } from "../lib/remove-face";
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
  boundedStepFrom,
  digitsFor,
  dragFrom,
  isOffStep,
  stepFrom,
} from "../lib/step-from";
import {
  innerEdges,
  outerEdgesOfPanelFaces,
  stepStop,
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
import { DesignStorage } from "./design-storage";
import FlightPreview from "./FlightPreview.svelte";
import { importStamp } from "./import-stamp";
import {
  type NodeDrag,
  SHOULDER_HANDLE_NODE,
  ShipCadModelState,
} from "./model-state.svelte";
import { ShipCadSelection, setSelection } from "./selection-state.svelte";
import { hitSplitEdge } from "./split-edge-placement";
import { intersects, stageGeometry } from "./stage-geometry";
import { StampImages } from "./stamp-images";

let {
  cockpits = [],
  draftEnabled = true,
}: { cockpits?: CockpitPart[]; draftEnabled?: boolean } = $props();
// Placed cockpits are external input: parse them before they join the model.
const initialCockpits = () =>
  cockpits.map((cockpit) => cockpitPartSchema.parse(cockpit));
type Tool = SelectionMode | "color" | "add-face" | "remove-face" | "split-edge";
const tools: readonly ToolRailItem<Tool>[] = [
  { id: "node", label: "Select Node", shortcut: "N" },
  { id: "surface", label: "Select Surface", shortcut: "S" },
  { id: "mesh", label: "Select Layer", shortcut: "M" },
  { id: "color", label: "Color" },
];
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
let cockpitDrag = $state<{
  id: string;
  pointer: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
} | null>(null);
function cancelCockpitDrag() {
  const pointer = cockpitDrag?.pointer;
  cockpitDrag = null;
  if (pointer !== undefined && selector?.hasPointerCapture(pointer))
    selector.releasePointerCapture(pointer);
}
function startCockpitDrag(event: PointerEvent) {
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
  if (!point || part?.kind !== "cockpit") return;
  selectMesh(part.id);
  selector?.focus();
  cockpitDrag = {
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
function moveCockpitDrag(event: PointerEvent) {
  if (!cockpitDrag || cockpitDrag.pointer !== event.pointerId) return;
  const point = stagePoint(event);
  if (!point) return;
  if (
    event.clientX !== cockpitDrag.startX ||
    event.clientY !== cockpitDrag.startY
  )
    cockpitDrag.moved = true;
  if (cockpitDrag.moved)
    modelState.moveCockpit(
      cockpitDrag.id,
      point.x + cockpitDrag.x,
      point.y + cockpitDrag.y,
    );
}
function endCockpitDrag(event: PointerEvent) {
  if (!cockpitDrag || cockpitDrag.pointer !== event.pointerId) return;
  suppressClick = event.type === "pointerup";
  cancelCockpitDrag();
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
let activeDesign = $state(library?.active ?? 1);
let designGeneration = 0;
let designEntries = $state(
  library?.entries.map((entry) => ({ ...entry })) ?? [],
);
let storageFailed = $state(library?.failed ?? false);
const unsupported = library?.unsupported ?? false;
const sessionModels = new Map<number, Model>();
for (const entry of designEntries)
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
let modelState = $state.raw(
  createModelState(activeDesign, sessionModels.get(activeDesign) ?? null),
);
sessionModels.set(activeDesign, modelState.model);
if (!designEntries.some((entry) => entry.id === activeDesign))
  designEntries = [
    ...designEntries,
    { id: activeDesign, model: modelState.model, status: "valid" },
  ];
const model = $derived(modelState.model);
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
const removeSelectedUnit = $derived(
  new Set(removeSelected ? surfaceUnit(geometry, removeSelected) : []),
);
const removeAimUnit = $derived(
  new Set(removeAim ? surfaceUnit(geometry, removeAim) : []),
);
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
  model.parts.map((part) =>
    part.kind === "cockpit"
      ? { kind: "cockpit" as const, part }
      : {
          kind: "mesh" as const,
          groups: previewGroups.filter((group) => group[0]?.mesh === part.id),
          stamps: projectedStamps.get(part.id) ?? [],
        },
  ),
);
const stampImages = new StampImages();
let stampVersion = $state(0);
let selectedStampId = $state<string | null>(null);
let stampError = $state("");
let importGeneration = 0;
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
    const xs = face.vertices.map((v) => v.x);
    const ys = face.vertices.map((v) => v.y);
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
const selection = new ShipCadSelection(() => model, openingSelection(model));
setSelection(selection);

const shoulderNode = $derived(
  geometry.nodes.find((node) => node.id === SHOULDER_HANDLE_NODE),
);
const dragging = $derived(
  cockpitDrag !== null ||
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
  coloring ? model.parts.filter((part) => part.kind === "mesh") : model.parts,
);
const lastActiveMeshId = $derived(
  selectableLayers.some((part) => part.id === lastMeshId)
    ? lastMeshId
    : selectableLayers[0]?.id,
);
// Each mesh's outlines and each cockpit's production shapes, in part order.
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
const edgePath = (edges: readonly { from: string; to: string }[]) =>
  edges
    .map(({ from, to }) => {
      const a = nodeById.get(from);
      const b = nodeById.get(to);
      return a && b ? `M${a.x},${a.y}L${b.x},${b.y}` : "";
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
const selectedColorMeshes = $derived(
  meshesOf(model).filter((part) =>
    selection.current.some((ref) => ref.id === part.id),
  ),
);
const selectedColorLabel = $derived(
  selectedColorMeshes.length &&
    selectedColorMeshes.every(
      (part) => part.colormap === selectedColorMeshes[0].colormap,
    )
    ? colormaps[selectedColorMeshes[0].colormap].label
    : "",
);
// Tool options: the active tool's name and, in Select Node, the X, Y and Z
// height of the selected nodes.
const activeTool = $derived(
  addingFace
    ? buildTools[0]
    : removingFace
      ? buildTools[1]
      : splittingEdge
        ? buildTools[2]
        : (tools.find(
            (tool) => tool.id === (coloring ? "color" : selection.mode),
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
// Mesh options: Add mesh, Raise and Lower act on the selected meshes and
// cockpits.
const selectedMeshIds = $derived(
  selection.mode === "mesh" ? selection.of("mesh").map((ref) => ref.id) : [],
);
const selectedCockpits = $derived(
  model.parts.filter(
    (part): part is CockpitPart =>
      part.kind === "cockpit" && selectedMeshIds.includes(part.id),
  ),
);
const canEditCockpits = $derived(
  selectedCockpits.length > 0 &&
    selectedCockpits.length === selectedMeshIds.length,
);
const canTransformMeshes = $derived(
  selectedMeshIds.length > 0 &&
    selectedCockpits.length === 0 &&
    model.nodes.some((node) => selectedMeshIds.includes(node.mesh)),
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
  meshDrag = {
    kind,
    base: captureMeshBaseline(model, selectedMeshIds),
    ids: [...selectedMeshIds],
    pointer: event.pointerId,
    input: event.target,
    cancelled: false,
  };
}
function updateMeshTransform(kind: "scale" | "move", value: number) {
  if (!canTransformMeshes || meshDrag?.cancelled) return;
  const drag = meshDrag?.kind === kind ? meshDrag : null;
  if (meshDrag && !drag) return;
  const ids = drag?.ids ?? selectedMeshIds;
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
  const signature = `${activeTool.id}:${selectedMeshIds.join("|")}`;
  void signature;
  cancelMeshDrag();
});
const cockpitChoices: { id: CockpitId; label: string }[] = [
  { id: "aegis", label: "Aegis" },
  { id: "aegis-advance-mk2", label: "Aegis/Advance Mk.2" },
  { id: "daehan", label: "Daehan" },
  { id: "lhi", label: "LHI" },
];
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
const cockpitOptions = $derived(
  (["x", "y"] as const).map((axis) => ({
    axis,
    shown: readout(
      canEditCockpits ? selectedCockpits.map((part) => part[axis]) : [],
      0.25,
    ),
    min: -64,
    max: 64,
  })),
);
function chooseRemoveCockpit() {
  if (!canEditCockpits) return;
  const removed = new Set(selectedMeshIds);
  const at = model.parts.findIndex((part) => part.id === lastActiveMeshId);
  const next =
    model.parts.slice(at + 1).find((part) => !removed.has(part.id)) ??
    model.parts
      .slice(0, at)
      .reverse()
      .find((part) => !removed.has(part.id));
  modelState.removeCockpits(selectedMeshIds);
  lastMeshId = next?.id ?? "";
  if (activeLayerId && removed.has(activeLayerId)) switchLayer(openingLayer());
  void revealLayerPosition();
}
const canRaise = $derived(canMove(model, selectedMeshIds, "raise"));
const canLower = $derived(canMove(model, selectedMeshIds, "lower"));
function chooseAddMesh() {
  const id = modelState.addMesh(selectedMeshIds);
  selectMesh(id);
}
function chooseMove(move: MeshMove) {
  if (canMove(model, selectedMeshIds, move))
    modelState.moveMeshes(selectedMeshIds, move);
}
function selectMesh(id: string) {
  selection.replace([meshRef(id)]);
  lastMeshId = id;
  switchLayer(id);
}
// The layer list: one row per mesh and cockpit, topmost first. It shares the
// Mesh stage selector's keyboard position and the shared selection.
let layerList = $state<HTMLElement>();
let renamingId = $state<string | null>(null);
const layers = $derived([...model.parts].reverse());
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
  if (coloring && !selectableLayers.some((part) => part.id === id)) return;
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
  if (id && (!coloring || selectableLayers.some((part) => part.id === id)))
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
  if (!coloring && (event.key === "Delete" || event.key === "Backspace")) {
    chooseRemoveCockpit();
    event.preventDefault();
    return;
  }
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
  if (!coloring && event.key === "Enter" && lastActiveMeshId)
    startRename(lastActiveMeshId);
  else if (target === null || !selectableLayers[target]) return;
  else {
    selectMesh(selectableLayers[target].id);
    void revealLayerPosition();
  }
  event.preventDefault();
}
// The rename field sits over its row, outside the listbox, so the listbox
// holds only options. It is placed from the row's own box.
let renameBox = $state({ top: 0, height: 0 });
function startRename(id: string) {
  const row = document.getElementById(layerId(id));
  if (!row) return;
  lastMeshId = id;
  renameBox = { top: row.offsetTop, height: row.offsetHeight };
  renamingId = id;
}
// Enter and Escape hand focus back to the list; a blur leaves it where the
// user moved it.
async function endRename(text: string | null, refocus: boolean) {
  const id = renamingId;
  if (id === null) return;
  renamingId = null;
  if (text !== null) modelState.renamePart(id, text);
  if (!refocus) return;
  const generation = designGeneration;
  await tick();
  if (generation === designGeneration) layerList?.focus();
}
function focusAndSelect(input: HTMLInputElement) {
  input.focus();
  input.select();
}
$effect(() => {
  if (selection.mode !== "mesh" || addingFace) renamingId = null;
});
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
  activeLayerId = id;
  importGeneration++;
  selectedStampId = null;
  stampError = "";
  selection.clearGeometry();
  lastNodeId = "";
  lastFaceId = "";
  cancelCockpitDrag();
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
  designGeneration++;
  importGeneration++;
  cancelledStagePointer = stagePointer;
  cancelCockpitDrag();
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
  renamingId = null;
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
  modelState = createModelState(id, incoming);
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
  designEntries = [...designEntries, { id, model: incoming, status: "valid" }];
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
  if (next === "color" && coloring) return;
  if (next !== "mesh") importGeneration++;
  if (next === "split-edge" && (buildTools[2].disabled || splittingEdge))
    return;
  if (next === "add-face" && buildTools[0].disabled) return;
  if (next === "add-face" && addingFace) return;
  if (next === "remove-face" && (buildTools[1].disabled || removingFace))
    return;
  cancelCockpitDrag();
  pointerCandidate = false;
  splittingEdge = false;
  splitAim = null;
  const focused = document.activeElement;
  const wasInRail = toolRail?.containsFocus() || buildRail?.containsFocus();
  const wasOnStage = focused === shoulderHandle || focused === selector;
  const wasInToolOptions = !!focused && !!toolOptions?.contains(focused);
  const wasRestore = sheetDock?.isRestoreFocused("tool-options");
  const wasColoring = coloring;
  coloring = next === "color";
  if (wasColoring !== coloring) selection.clearHover();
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
    if (next === "split-edge") {
      selection.setMode("node");
      selection.clearHover();
      splittingEdge = true;
    } else if (next === "remove-face") {
      selection.setMode("surface");
      selection.clearHover();
      removingFace = true;
    } else selection.setMode(next === "color" ? "mesh" : next);
  }
  if (coloring)
    selection.replace(
      selection.current.filter((ref) =>
        model.parts.some((part) => part.id === ref.id && part.kind === "mesh"),
      ),
    );
  await tick();
  if (generation !== designGeneration) return;
  if (wasInRail)
    (next === "add-face" || next === "remove-face" || next === "split-edge"
      ? buildRail
      : toolRail
    )?.focusSelected();
  else if (
    wasOnStage ||
    (wasInToolOptions && !focused?.isConnected) ||
    (next === "mesh" && wasRestore && !focused?.isConnected)
  )
    selector?.focus();
}
// Body editing reacts to the mode: any other mode than Node cancels a drag.
$effect(() => {
  if (addingFace && selection.mode !== "node") {
    addingFace = false;
    pending = [];
    candidate = null;
    selection.clearHover();
  }
  if (splittingEdge && (selection.mode !== "node" || !geometry.faces.length)) {
    splittingEdge = false;
    splitAim = null;
  }
  if (selection.mode !== "node" || addingFace || splittingEdge) {
    cancelShoulderDrag();
    optionDrag = null;
  }
});
function windowKey(event: KeyboardEvent) {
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
  if (!pointerPosition || !pointerCandidate || panDrag) return;
  const point = stagePoint(pointerPosition);
  if (!point) return;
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
    (event.target instanceof Element && event.target.closest(".view-controls"))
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
  if (!inside) pointerCandidate = false;
  else if ((addingFace || splittingEdge) && pointerCandidate) refreshPointer();
  event.stopPropagation();
}
function activateRemoveFace(id: string, keyboard: boolean) {
  if (!geometry.faces.some((face) => face.id === id)) return;
  const stop = unitStop(geometry, id);
  if (removeSelected !== stop) {
    removeSelected = stop;
    return;
  }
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
function stageClick(event: MouseEvent) {
  const point = stagePoint(event);
  if (!point) return;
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
  if (
    event.target !== selector ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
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
      chooseRemoveCockpit();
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
function outlinePath(geometry: (typeof meshGeometry)[number]) {
  let path = outlinePaths.get(geometry);
  if (!path) {
    path = new Path2D();
    for (const loop of geometry.shapes) {
      if (!loop.length) continue;
      path.moveTo(loop[0].x, loop[0].y);
      for (const point of loop.slice(1)) path.lineTo(point.x, point.y);
      path.closePath();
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
  // Parts draw in model order: later parts over earlier ones.
  for (const geometry of meshGeometry) {
    const { part, bounds } = geometry;
    if (!bounds || !intersects(bounds, visible)) continue;
    if (part.kind === "cockpit") {
      drawCockpit(ctx, part);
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
      ctx.moveTo(face.vertices[0].x, face.vertices[0].y);
      for (const vertex of face.vertices.slice(1))
        ctx.lineTo(vertex.x, vertex.y);
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.strokeStyle = face.color;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    stampImages.draw(ctx, projectedStamps.get(part.id) ?? []);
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
  onkeydown={windowKey}
  onkeyup={(event) => {
    if (event.code === "Space") panArmed = false;
  }}
  onblur={() => {
    panArmed = false;
    buttonsDown = 0;
    stagePointer = null;
    cancelledStagePointer = null;
    cancelMeshDrag();
  }}
  onpointerdown={(event) => {
    cancelledStagePointer = null;
    buttonsDown = event.buttons;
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
    if (stagePointer === event.pointerId) stagePointer = null;
    if (meshDrag?.pointer === event.pointerId) endMeshDrag();
    buttonsDown = event.buttons;
    optionDrag = null;
    slideDrag = null;
  }}
  onpointercancel={(event) => {
    if (stagePointer === event.pointerId) stagePointer = null;
    if (cancelledStagePointer === event.pointerId) cancelledStagePointer = null;
    endMeshDrag();
    buttonsDown = 0;
    optionDrag = null;
    slideDrag = null;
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
            value={addingFace
              ? "add-face"
              : removingFace
                ? "remove-face"
                : splittingEdge
                  ? "split-edge"
                  : coloring
                    ? "color"
                    : selection.mode}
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
            value={addingFace
              ? "add-face"
              : removingFace
                ? "remove-face"
                : splittingEdge
                  ? "split-edge"
                  : selection.mode}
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
                {#if item.id === "split-edge"}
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
    <div role="status" class="storage-status">
      {#if storageFailed || unsupported}
        <p class="storage-warning">
          {#if storageFailed}
            Changes are not being saved in this browser.
          {/if}
          {#if unsupported}
            A saved design's format version is unsupported.
          {/if}
        </p>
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
      />
      <canvas bind:this={editorCanvas} aria-hidden="true"></canvas>
      <div class="flight-previews">
        {#if visiblePreviews.includes("1x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            items={previewItemsOrdered}
            zoom={0.5}
            height={80}
          />
        {/if}
        {#if visiblePreviews.includes("2x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            items={previewItemsOrdered}
            zoom={1}
            height={104}
          />
        {/if}
        {#if visiblePreviews.includes("4x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            items={previewItemsOrdered}
            zoom={2}
            height={128}
          />
        {/if}
        {#if visiblePreviews.includes("8x")}
          <FlightPreview
            {stampImages}
            {stampVersion}
            items={previewItemsOrdered}
            zoom={4}
            height={152}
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
      {#if selection.mode === "node" &&
        !addingFace &&
        !removingFace &&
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
        bind:this={selector}
        role="listbox"
        aria-label={splittingEdge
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
        aria-multiselectable={addingFace || removingFace || splittingEdge
          ? undefined
          : "true"}
        aria-activedescendant={splittingEdge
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
        aria-keyshortcuts={splittingEdge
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
        onpointerdown={startCockpitDrag}
        onpointerup={endCockpitDrag}
        onpointercancel={endCockpitDrag}
        onlostpointercapture={endCockpitDrag}
        onpointermove={(event) => {
          if (cockpitDrag) {
            moveCockpitDrag(event);
            return;
          }
          deferPanLeave = false;
          pointerPosition = { clientX: event.clientX, clientY: event.clientY };
          pointerCandidate = true;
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
          if (splittingEdge && splitAim?.source === "pointer") splitAim = null;
          if (removingFace && removeAimSource === "pointer") {
            removeAim = null;
            removeAimSource = null;
          }
        }}
        onblur={() => {
          if (splittingEdge && splitAim?.source === "keyboard") splitAim = null;
          if (removingFace && removeAimSource === "keyboard") {
            removeAim = null;
            removeAimSource = null;
            selection.clearHover();
          }
        }}
      >
        {#if splittingEdge}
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
            {#if !coloring || part.kind === "mesh"}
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
          {#if splittingEdge}
            {#if splitPreview}
              {#each [
                splitPreview.edge,
                ...(splitPreview.mirrorEdge ? [splitPreview.mirrorEdge] : []),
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
                {@const preview = [...pending, candidate].map(pointPosition)}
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
                <polygon
                  class="remove-aim"
                  points={face.vertices.map((v) => `${v.x},${v.y}`).join(" ")}
                />
              {/if}
            {/each}
            {#each faces as face}
              {#if removeFootprint.has(face.id)}
                <polygon
                  class="remove-footprint"
                  data-remove-face-id={face.id}
                  points={face.vertices.map((v) => `${v.x},${v.y}`).join(" ")}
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
                r={2.8 / editorScale}
              />
            {/if}
          {:else}
            {#each meshGeometry as mesh}
              {#if !coloring || mesh.part.kind === "mesh"}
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
        </svg>
      </div>
    </div>
  {/snippet}
  {#snippet sidesheets()}
    {#snippet toolOptionsContent()}
      <div class="sheet-layout" bind:this={toolOptions}>
        <div class="tool-pane">
          {#key coloring}
            <SideSheetSection
              title={selection.mode === "mesh" &&
              !coloring &&
              !addingFace &&
              !removingFace &&
              !splittingEdge
                ? "Layers"
                : activeTool.label}
            >
              {#if addingFace}
                <p class="empty">
                  {assessment && !assessment.ok
                    ? assessment.reason
                    : `${pending.length} of 3 points`}
                </p>
              {:else if removingFace}
                <p class="empty">
                  Click a face or panel to mark the cut, then click the same
                  face or panel to remove it. Or aim with the arrow keys and
                  press Enter twice.
                </p>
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
                      digits={digitsFor(
                        option.shown.kind === "none" ? 0 : option.shown.value,
                        option.step,
                        option.axis === "z" ? 1 : 2,
                      )}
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
                {/each}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                  class="option"
                  onpointerdowncapture={(event) => {
                    if (
                      event.target instanceof HTMLInputElement &&
                      event.target.type === "range" &&
                      slideShown.kind !== "none"
                    )
                      slideDrag = {
                        start:
                          slideShown.kind === "value" ? slideShown.value : null,
                        x: event.clientX,
                        moved: 0,
                      };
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
              {:else if selection.mode === "mesh"}
                {#if !coloring}
                  <ActionGroup label="Layers">
                    <button
                      type="button"
                      class="btn btn-normal"
                      onclick={chooseAddMesh}
                    >
                      Add mesh
                    </button>
                    <button
                      type="button"
                      class="btn btn-normal"
                      onclick={() =>
                        selectMesh(modelState.addCockpit(selectedMeshIds))}
                    >
                      Add cockpit
                    </button>
                    <button
                      type="button"
                      class="btn btn-normal"
                      aria-disabled={canRaise ? undefined : "true"}
                      onclick={() => chooseMove("raise")}
                    >
                      Raise
                    </button>
                    <button
                      type="button"
                      class="btn btn-normal"
                      aria-disabled={canLower ? undefined : "true"}
                      onclick={() => chooseMove("lower")}
                    >
                      Lower
                    </button>
                    <button
                      type="button"
                      class="btn btn-normal"
                      aria-disabled={canEditCockpits ? undefined : "true"}
                      onclick={chooseRemoveCockpit}
                    >
                      Remove cockpit
                    </button>
                  </ActionGroup>
                {/if}
                <!-- The list is a single Tab stop; rows are its options. -->
                <div class="layers-wrap">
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
                    {#each layers as part (part.id)}
                      <!-- Keys belong to the listbox; a row only takes the pointer. -->
                      <!-- svelte-ignore a11y_click_events_have_key_events -->
                      <!-- biome-ignore lint/a11y/useKeyWithClickEvents: keys are handled by the listbox -->
                      <div
                        class="layer"
                        id={layerId(part.id)}
                        role="option"
                        tabindex="-1"
                        aria-selected={selection.isSelected(meshRef(part.id))}
                        aria-disabled={coloring && part.kind === "cockpit"
                          ? "true"
                          : undefined}
                        class:unavailable={coloring && part.kind === "cockpit"}
                        aria-label={layerLabels[
                          model.parts.findIndex((item) => item.id === part.id)
                        ]}
                        aria-describedby={part.id === activeLayerId
                          ? layerEditingId(part.id)
                          : undefined}
                        class:selected={selection.isSelected(meshRef(part.id))}
                        class:hovered={selection.isHover(meshRef(part.id))}
                        class:active={part.id === lastActiveMeshId}
                        onpointerdown={(event) => {
                          if (coloring && part.kind === "cockpit")
                            event.preventDefault();
                        }}
                        onclick={(event) => clickLayer(event, part.id)}
                        ondblclick={() => {
                          if (!coloring) startRename(part.id);
                        }}
                        onpointerenter={() => hoverLayer(part.id)}
                      >
                        <span
                          >{layerLabels[
                            model.parts.findIndex((item) => item.id === part.id)
                          ]}</span
                        >
                        {#if part.id === activeLayerId}
                          <span id={layerEditingId(part.id)} class="editing"
                            >Editing</span
                          >
                        {/if}
                      </div>
                    {/each}
                  </div>
                  {#if renamingId}
                    <input
                      class="rename"
                      type="text"
                      maxlength="32"
                      aria-label="Name"
                      style:top="{renameBox.top}px"
                      style:height="{renameBox.height}px"
                      value={model.parts.find((part) => part.id === renamingId)
                        ?.name}
                      {@attach focusAndSelect}
                      onkeydown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          endRename(event.currentTarget.value, true);
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          endRename(null, true);
                        }
                        event.stopPropagation();
                      }}
                      onblur={(event) =>
                        endRename(event.currentTarget.value, false)}
                    >
                  {/if}
                </div>
                {#if coloring}
                  <h3>Colormap</h3>
                  {#if selectedColorMeshes.length && !selectedColorLabel}
                    <div>Mixed</div>
                  {/if}
                  <SegmentedControl
                    label="Colormap"
                    options={colorLabels}
                    stretch
                    wrap
                    disabledOptions={selectedColorMeshes.length
                      ? []
                      : colorLabels}
                    bind:value={
                      () => selectedColorLabel,
                      (value) => {
  const choice = colorChoices.find((item) => item.label === value);
  if (choice && selectedColorMeshes.length)
    modelState.setColormap(selectedMeshIds, choice.id);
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
                  {#if activeLayer?.kind === "mesh" &&
                    activeLayer.stamps?.length}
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
    modelState.setCockpitType(selectedMeshIds, choice.id);
}
                    }
                  />
                  {#each cockpitOptions as option (option.axis)}
                    <div
                      class="option"
                      onkeydowncapture={(event) => {
                        if (
                          option.shown.kind !== "value" ||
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
                        if (
                          direction &&
                          (option.shown.value < option.min ||
                            option.shown.value > option.max)
                        ) {
                          event.preventDefault();
                          if (
                            (option.shown.value > option.max &&
                              direction < 0) ||
                            (option.shown.value < option.min && direction > 0)
                          )
                            modelState.setCockpitAxis(
                              selectedMeshIds,
                              option.axis,
                              option.shown.value > option.max
                                ? option.max
                                : option.min,
                            );
                        } else if (
                          direction &&
                          isOffStep(option.shown.value, 0.25)
                        ) {
                          event.preventDefault();
                          modelState.setCockpitAxis(
                            selectedMeshIds,
                            option.axis,
                            Math.min(
                              option.max,
                              Math.max(
                                option.min,
                                stepFrom(option.shown.value, 0.25, direction),
                              ),
                            ),
                          );
                        }
                      }}
                    >
                      <RingSlider
                        label={option.axis.toUpperCase()}
                        min={option.min}
                        max={option.max}
                        step={0.25}
                        unit="u"
                        digits={2}
                        disabled={option.shown.kind === "none"}
                        valueText={option.shown.kind === "none"
                          ? ""
                          : option.shown.kind === "mixed"
                            ? "Mixed"
                            : option.shown.value < option.min ||
                                option.shown.value > option.max ||
                                isOffStep(option.shown.value, 0.25)
                              ? `${option.shown.value} u`
                              : undefined}
                        bind:value={
                          () =>
                            option.shown.kind === "none"
                              ? 0
                              : option.shown.value,
                          (value) => modelState.setCockpitAxis(selectedMeshIds, option.axis, value)
                        }
                      />
                    </div>
                  {/each}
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
                    onpointerdowncapture={(event) =>
                      startMeshDrag(event, "move")}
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
        <BackdropSection
          {backdrop}
          stage={() => ({
            width: stageWidth,
            height: stageHeight,
            scale: 8,
          })}
        />
      </div>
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
      ]}
    />
  {/snippet}
</WorkbenchShell>
<style>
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
.storage-status {
  position: absolute;
  z-index: 10;
  pointer-events: none;
}
.storage-warning {
  margin: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
  color: var(--color-alert);
}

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
.selector polygon.remove-aim:not(.in-panel) {
  fill: color-mix(in lch, var(--color-text) 12%, transparent);
  stroke: var(--color-text);
  stroke-width: 1.5px;
  vector-effect: non-scaling-stroke;
}
.selector polygon.remove-footprint:not(.in-panel) {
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
.layers-wrap {
  position: relative;
  margin: var(--spacing-sm) 0 0;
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
.rename {
  position: absolute;
  left: 0;
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  color: var(--color-text);
  background: var(--color-void);
  border: 1px solid var(--color-border);
  padding: 0 var(--spacing-xs);
}
.rename:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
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
  pointer-events: none;
}
.preview-icon {
  font: 10px var(--font-family-ui);
}
</style>
