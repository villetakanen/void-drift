import { describe, expect, it } from "vitest";
import { cockpitShapes } from "./cockpit";
import { DEFAULT_LIGHT, type Model } from "./model-schema";
import {
  cadToScreen,
  dragView,
  emptyWheelZoom,
  fitView,
  screenToCad,
  scrollView,
  type View,
  wheelZoomStep,
  zoomView,
} from "./view";

const stage = { width: 1200, height: 800 };
const view: View = { level: 8, centre: { x: 0, y: 0 } };
const empty: Model = {
  light: DEFAULT_LIGHT,
  parts: [{ kind: "mesh", id: "body", name: "Mesh", colormap: "ship" }],
  nodes: [],
  faces: [],
  panels: [],
};
const node = (x: number, y: number) => ({
  id: `${x},${y}`,
  mesh: "body",
  x,
  y,
  z: 0,
  mirror: null,
});

describe("view transforms and input", () => {
  it("round trips screen and CAD points at every level", () => {
    for (const level of [2, 4, 8, 16, 32, 64] as const) {
      const current = { level, centre: { x: -7, y: 11 } };
      expect(
        screenToCad(
          current,
          stage,
          cadToScreen(current, stage, { x: 10, y: -4 }),
        ),
      ).toEqual({ x: 10, y: -4 });
    }
  });
  it("anchors zoom, clamps each axis, and leaves the view untouched at the endpoints", () => {
    const anchor = cadToScreen(view, stage, { x: 10, y: -4 });
    const zoomed = zoomView(view, stage, 1, anchor);
    expect(zoomed.level).toBe(16);
    expect(screenToCad(zoomed, stage, anchor)).toEqual({ x: 10, y: -4 });
    expect(zoomView(view, stage, -1, { x: 1200, y: 800 }).centre).toEqual({
      x: -64,
      y: -50,
    });
    const max: View = { level: 64, centre: { x: 3, y: 4 } };
    expect(zoomView(max, stage, 1, anchor)).toBe(max);
    expect(zoomView({ ...view, level: 2 }, stage, -1, anchor).level).toBe(2);
    expect(zoomView(view, stage, 1, { x: 600, y: 400 }).centre).toEqual(
      view.centre,
    );
  });
  it("pans with scroll and drag in opposite directions and bounds each axis", () => {
    expect(
      scrollView({ ...view, level: 16 }, { x: 160, y: 80 }).centre,
    ).toEqual({ x: 10, y: 5 });
    expect(
      scrollView({ ...view, centre: { x: 0, y: 30 } }, { x: -400, y: 400 })
        .centre,
    ).toEqual({ x: -50, y: 64 });
    expect(dragView(view, { x: -80, y: 16 }).centre).toEqual({ x: 10, y: -2 });
    expect(dragView(view, { x: -800, y: 0 }).centre.x).toBe(64);
    expect(dragView(view, { x: -80, y: 0 }).centre.x).toBe(10);
  });
  it("accumulates pixel wheel events, resets on reversal or pause, and caps each event", () => {
    let state = emptyWheelZoom();
    for (let i = 1; i <= 10; i++) {
      const result = wheelZoomStep(state, -10, 0, i * 10);
      expect(result.direction).toBe(i % 5 === 0 ? 1 : 0);
      state = result.state;
    }
    state = wheelZoomStep(state, -40, 0, 110).state;
    expect(wheelZoomStep(state, -20, 0, 310).direction).toBe(0);
    expect(wheelZoomStep(state, 20, 0, 120).state.delta).toBe(20);
    expect(wheelZoomStep(state, -120, 0, 120)).toEqual({
      state: emptyWheelZoom(),
      direction: 1,
    });
    expect(wheelZoomStep(state, 1, 1, 120)).toEqual({
      state: emptyWheelZoom(),
      direction: -1,
    });
    expect(wheelZoomStep(state, -1, 2, 120).direction).toBe(1);
  });
});

describe("fit", () => {
  it.each([
    [20, -30, 26, 8, -2],
    [64, -64, 64, 4, 0],
    [10, -15, 15, 16, 0],
    [10, -11.5, 11.5, 32, 0],
  ])("fits nodes with padding", (x, minY, maxY, level, y) => {
    expect(
      fitView({ ...empty, nodes: [node(-x, minY), node(x, maxY)] }, stage),
    ).toEqual({ level, centre: { x: 0, y } });
  });
  it("fits exact disc edges together with loose nodes", () => {
    const model: Model = {
      ...empty,
      nodes: [node(-10, -15)],
      parts: [
        ...empty.parts,
        {
          kind: "circle",
          id: "base",
          name: "Base",
          x: 7,
          y: 4,
          radius: 4,
          colormap: "weapon",
          appearance: "raised",
        },
      ],
    };
    expect(fitView(model, stage)).toEqual({
      level: 32,
      centre: { x: 0.5, y: -3.5 },
    });
    expect(fitView(model, { ...stage, height: stage.height - 1 }).level).toBe(
      16,
    );
  });
  it("handles empty, single-point and too-small stages", () => {
    expect(fitView(empty, stage)).toEqual(view);
    expect(fitView({ ...empty, nodes: [node(3, 4)] }, stage)).toEqual({
      level: 64,
      centre: { x: 3, y: 4 },
    });
    expect(
      fitView(
        { ...empty, nodes: [node(-28, -32), node(28, 32)] },
        { width: 10, height: 10 },
      ).level,
    ).toBe(2);
  });
  it("clamps the bounding box centre to the node bounds", () => {
    const cockpit = {
      kind: "cockpit" as const,
      id: "cockpit",
      name: "Cockpit",
      cockpit: "aegis" as const,
      x: 100,
      y: -100,
    };
    expect(fitView({ ...empty, parts: [cockpit] }, stage).centre).toEqual({
      x: 64,
      y: -64,
    });
  });
  it("tests padding against the clamped centre and falls back when necessary", () => {
    const model = { ...empty, nodes: [node(76, 0), node(86, 0)] };
    expect(fitView(model, { width: 300, height: 300 })).toEqual({
      level: 4,
      centre: { x: 64, y: 0 },
    });
    expect(fitView(model, { width: 100, height: 100 }).level).toBe(2);
  });
  it.each(["aegis", "daehan", "lhi"] as const)(
    "includes the drawn %s cockpit and unused nodes",
    (cockpitId) => {
      const cockpit = {
        kind: "cockpit" as const,
        id: "cockpit",
        name: "Cockpit",
        cockpit: cockpitId,
        x: 12,
        y: 8,
      };
      const points = [...cockpitShapes(cockpit).flat(), node(-20, -25)];
      const minX = Math.min(...points.map((p) => p.x));
      const maxX = Math.max(...points.map((p) => p.x));
      const minY = Math.min(...points.map((p) => p.y));
      const maxY = Math.max(...points.map((p) => p.y));
      const fitted = fitView(
        { ...empty, parts: [...empty.parts, cockpit], nodes: [node(-20, -25)] },
        stage,
      );
      expect(fitted.centre).toEqual({
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
      });
      for (const point of points) {
        const screen = cadToScreen(fitted, stage, point);
        expect(screen.x).toBeGreaterThanOrEqual(32);
        expect(screen.x).toBeLessThanOrEqual(stage.width - 32);
        expect(screen.y).toBeGreaterThanOrEqual(32);
        expect(screen.y).toBeLessThanOrEqual(stage.height - 32);
      }
    },
  );
});
