import { z } from "zod";
import { circleCorners } from "./circle-art";
import { cockpitShapes } from "./cockpit";
import { type CadPoint2D, cadPoint2DSchema } from "./model";
import { type Model, X_MAX, Y_MAX, Y_MIN } from "./model-schema";

export const viewLevelSchema = z.union([
  z.literal(2),
  z.literal(4),
  z.literal(8),
  z.literal(16),
  z.literal(32),
  z.literal(64),
]);
export const viewSchema = z.object({
  level: viewLevelSchema,
  centre: cadPoint2DSchema,
});
export type ViewLevel = z.infer<typeof viewLevelSchema>;
export type View = z.infer<typeof viewSchema>;
export type StageSize = { width: number; height: number };
export const VIEW_LEVELS: readonly ViewLevel[] = [2, 4, 8, 16, 32, 64];

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
const boundedCentre = (point: CadPoint2D): CadPoint2D => ({
  x: clamp(point.x, -X_MAX, X_MAX),
  y: clamp(point.y, Y_MIN, Y_MAX),
});

// Screen coordinates are CSS pixels relative to the stage's top-left corner.
export function cadToScreen(
  view: View,
  stage: StageSize,
  point: CadPoint2D,
): CadPoint2D {
  return {
    x: stage.width / 2 + (point.x - view.centre.x) * view.level,
    y: stage.height / 2 + (point.y - view.centre.y) * view.level,
  };
}

export function screenToCad(
  view: View,
  stage: StageSize,
  point: CadPoint2D,
): CadPoint2D {
  return {
    x: view.centre.x + (point.x - stage.width / 2) / view.level,
    y: view.centre.y + (point.y - stage.height / 2) / view.level,
  };
}

export function zoomView(
  view: View,
  stage: StageSize,
  direction: -1 | 1,
  anchor: CadPoint2D,
): View {
  const index = VIEW_LEVELS.indexOf(view.level);
  const level =
    VIEW_LEVELS[clamp(index + direction, 0, VIEW_LEVELS.length - 1)];
  if (level === view.level) return view;
  const point = screenToCad(view, stage, anchor);
  return {
    level,
    centre: boundedCentre({
      x: point.x - (anchor.x - stage.width / 2) / level,
      y: point.y - (anchor.y - stage.height / 2) / level,
    }),
  };
}

// Scroll deltas move the view; drag deltas move the contents with the pointer.
export function scrollView(view: View, delta: CadPoint2D): View {
  return {
    ...view,
    centre: boundedCentre({
      x: view.centre.x + delta.x / view.level,
      y: view.centre.y + delta.y / view.level,
    }),
  };
}
export function dragView(viewAtPress: View, deltaFromPress: CadPoint2D): View {
  return scrollView(viewAtPress, {
    x: -deltaFromPress.x,
    y: -deltaFromPress.y,
  });
}

export type WheelZoomState = { delta: number; time: number | null };
export const emptyWheelZoom = (): WheelZoomState => ({ delta: 0, time: null });
// deltaMode uses the DOM wheel convention: 0 pixels, 1 lines, 2 pages.
export function wheelZoomStep(
  state: WheelZoomState,
  delta: number,
  deltaMode: number,
  time: number,
): { state: WheelZoomState; direction: -1 | 1 | 0 } {
  if (delta === 0) return { state, direction: 0 };
  if (deltaMode !== 0)
    return { state: emptyWheelZoom(), direction: delta < 0 ? 1 : -1 };
  const reset =
    state.time === null ||
    time - state.time >= 200 ||
    Math.sign(delta) !== Math.sign(state.delta);
  const total = (reset ? 0 : state.delta) + delta;
  if (Math.abs(total) >= 50)
    return { state: emptyWheelZoom(), direction: total < 0 ? 1 : -1 };
  return { state: { delta: total, time }, direction: 0 };
}

export function fitView(model: Model, stage: StageSize): View {
  const points: CadPoint2D[] = [...model.nodes];
  for (const part of model.parts) {
    if (part.kind === "cockpit") points.push(...cockpitShapes(part).flat());
    if (part.kind === "circle") points.push(...circleCorners(part));
  }
  if (!points.length) return { level: 8, centre: { x: 0, y: 0 } };
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const centre = boundedCentre({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 });
  const level =
    [...VIEW_LEVELS]
      .reverse()
      .find(
        (candidate) =>
          Math.max(centre.x - minX, maxX - centre.x) * candidate <=
            stage.width / 2 - 32 &&
          Math.max(centre.y - minY, maxY - centre.y) * candidate <=
            stage.height / 2 - 32,
      ) ?? 2;
  return {
    level,
    centre,
  };
}
