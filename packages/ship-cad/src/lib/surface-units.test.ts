import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { colormaps } from "./colormaps";
import {
  fillGroups,
  lightVector,
  panelPlane,
  resolveFaces,
  shadeOf,
} from "./model";
import type { Model } from "./model-schema";
import { link } from "./panels";
import { decodeModel, serializeModel } from "./saved-model";
import {
  adjustSurfaceShade,
  innerEdges,
  outerEdgesOfPanelFaces,
  stepStop,
  surfaceOrientation,
  surfaceStops,
  surfaceUnit,
  unitStop,
} from "./surface-units";

const id = (local: string) => `body/${local}`;
const face = (a: string, b: string) => id(`face:${a}:${b}`);
const seed = seedModel();
const faceIds = seed.faces.map((f) => f.id);
const NOSE = face("nose", "port-shoulder");
const TIP = face("port-shoulder", "port-wing-tip");
const STARBOARD_TIP = face("starboard-wing-tip", "starboard-shoulder");
const STARBOARD_NOSE = face("starboard-shoulder", "nose");
// The second and fourth faces in model face order, with their twin panel.
const apart: Model = {
  ...seed,
  panels: [
    { faces: [faceIds[3], faceIds[1]] },
    { faces: [faceIds[6], faceIds[8]] },
  ],
};

describe("surface units", () => {
  it("are single faces without panels", () => {
    expect(surfaceUnit(seed, NOSE)).toEqual([NOSE]);
    expect(surfaceStops(seed)).toEqual(faceIds);
  });

  it("hold a panel's faces in model face order, apart from its twin panel", () => {
    expect(surfaceUnit(apart, faceIds[1])).toEqual([faceIds[1], faceIds[3]]);
    expect(surfaceUnit(apart, faceIds[3])).toEqual([faceIds[1], faceIds[3]]);
    expect(surfaceUnit(apart, faceIds[8])).toEqual([faceIds[6], faceIds[8]]);
    expect(unitStop(apart, faceIds[3])).toBe(faceIds[1]);
  });

  it("hold both sides of a panel that is its own twin", () => {
    const { model } = link(seed, [TIP, STARBOARD_TIP]);
    expect(surfaceUnit(model, STARBOARD_TIP)).toEqual([TIP, STARBOARD_TIP]);
  });

  it("make a panel one keyboard stop at its first face", () => {
    const stops = surfaceStops(apart);
    expect(stops).toEqual(faceIds.filter((_, i) => i !== 3 && i !== 8));
    expect(stepStop(apart, faceIds[0], 1)).toBe(faceIds[1]);
    expect(stepStop(apart, faceIds[1], 1)).toBe(faceIds[2]);
    expect(stepStop(apart, faceIds[2], 1)).toBe(faceIds[4]);
    expect(stepStop(apart, faceIds[4], -1)).toBe(faceIds[2]);
    // From the panel's other face, the stop is the panel's.
    expect(stepStop(apart, faceIds[3], -1)).toBe(faceIds[0]);
    // Wrapping at both ends.
    expect(stepStop(apart, faceIds[9], 1)).toBe(faceIds[0]);
    expect(stepStop(apart, faceIds[0], -1)).toBe(faceIds[9]);
  });
});

describe("inner edges", () => {
  it("are the edges two faces of one panel share, each once", () => {
    const { model } = link(seed, [NOSE, TIP]);
    const edges = innerEdges(model).map((edge) => ({
      nodes: [edge.from, edge.to].sort(),
      faces: edge.faces,
    }));
    expect(edges).toEqual([
      { nodes: [id("port-shoulder"), id("spine")], faces: [NOSE, TIP] },
      {
        nodes: [id("spine"), id("starboard-shoulder")],
        faces: [STARBOARD_TIP, STARBOARD_NOSE],
      },
    ]);
    // Faces of one panel that share no edge have no inner edge.
    expect(innerEdges(apart)).toEqual([]);
    expect(innerEdges(seed)).toEqual([]);
  });

  it("leave each panel face its other edges", () => {
    const { model } = link(seed, [NOSE, TIP]);
    const outer = outerEdgesOfPanelFaces(model);
    expect([...outer.keys()].sort()).toEqual(
      [NOSE, TIP, STARBOARD_TIP, STARBOARD_NOSE].sort(),
    );
    expect(outer.get(NOSE)).toEqual([
      { from: id("port-shoulder"), to: id("nose") },
      { from: id("nose"), to: id("spine") },
    ]);
  });
});

describe("panel shading", () => {
  // A tilted plane whose heights carry rounding noise that differs from node
  // to node, well inside the flatness tolerance.
  const plane = (x: number, y: number) => 0.1 * x - 0.3 * y + 0.7;
  const noisy = (panels: Model["panels"]): Model => ({
    ...seed,
    nodes: seed.nodes.map((node, i) => ({
      ...node,
      z: plane(node.x, node.y) + (i % 2 ? 1e-9 : -2e-9),
    })),
    panels,
  });

  it("gives a panel's faces one normal and shade step despite float noise", () => {
    const tilted = noisy([{ faces: [NOSE, TIP] }]);
    tilted.light = { direction: 0, elevation: 0 };
    tilted.parts = tilted.parts.map((part) => ({
      ...part,
      colormap: "weapon",
    }));
    const light = lightVector(tilted.light);
    const faces = resolveFaces(tilted);
    const [nose, tip] = [NOSE, TIP].map((f) =>
      faces.find((resolved) => resolved.id === f),
    );
    if (!nose || !tip) throw new Error("faces not resolved");
    // The faces' own triangles disagree; the panel's plane overrides them.
    expect(shadeOf(tip.vertices, light).normal).not.toEqual(
      shadeOf(nose.vertices, light).normal,
    );
    expect(tip.normal).toEqual(nose.normal);
    expect(tip.shade).toBe(nose.shade);
    expect(tip.color).toBe(colormaps.weapon.colors[nose.shade]);
  });

  it("does not depend on the order a panel lists its faces in", () => {
    const forward = noisy([{ faces: [NOSE, TIP] }]);
    const backward = noisy([{ faces: [TIP, NOSE] }]);
    expect(panelPlane(backward, backward.panels[0])).toEqual(
      panelPlane(forward, forward.panels[0]),
    );
    expect(resolveFaces(backward)).toEqual(resolveFaces(forward));
  });
});

describe("fill groups", () => {
  it("fill each panel as one shape at its first face's place", () => {
    const groups = fillGroups(apart, resolveFaces(apart)).map((group) =>
      group.map((f) => faceIds.indexOf(f.id)),
    );
    expect(groups).toEqual([[0], [1, 3], [2], [4], [5], [6, 8], [7], [9]]);
  });
});

describe("surface orientation", () => {
  it.each([
    [-1, 0, 3, 18.4, "port (270°)"],
    [1, 0, 3, 18.4, "starboard (90°)"],
    [0, -1, 1, 45, "bow (0°)"],
    [0, 0, 1, 0, "level"],
    [0.0001, 0, 1, "<0.1", "starboard (90°)"],
  ] as const)("reads normal (%s, %s, %s)", (x, y, z, tilt, facing) => {
    expect(surfaceOrientation({ x, y, z })).toEqual({ tilt, facing });
  });
});

describe("surface shade adjustments", () => {
  it("keeps the signed offset when a changed surface moves off a clamped shade", () => {
    const model = adjustSurfaceShade(seed, NOSE, "lighter");
    model.nodes = model.nodes.map((node) => ({ ...node, z: node.x }));
    model.light = { direction: 270, elevation: 0, contrast: 200 };
    const nose = () => resolveFaces(model).find((f) => f.id === NOSE);
    expect(nose()).toMatchObject({ automaticShade: 0, shade: 0 });

    model.light.contrast = 100;
    expect(nose()).toMatchObject({ automaticShade: 1, shade: 0 });
    model.light.direction = 90;
    expect(nose()).toMatchObject({ automaticShade: 9, shade: 8 });
    model.nodes = model.nodes.map((node) => ({ ...node, z: node.x / 2 }));
    model.parts = model.parts.map((part) => ({ ...part, colormap: "weapon" }));
    expect(nose()).toMatchObject({
      automaticShade: 7,
      shade: 6,
      color: colormaps.weapon.colors[6],
    });
  });

  it("saves a panel independently of its twin and restores Auto", () => {
    const { model } = link(seed, [NOSE, TIP]);
    const once = adjustSurfaceShade(model, NOSE, "darker");
    const twice = adjustSurfaceShade(once, TIP, "darker");
    const reopened = decodeModel(serializeModel(twice) ?? "");
    if (reopened.kind !== "valid") throw new Error("Cannot reopen panel");
    for (const face of resolveFaces(reopened.model)) {
      const shade = [NOSE, TIP].includes(face.id) ? 7 : 5;
      expect(face).toMatchObject({
        automaticShade: 5,
        shade,
        color: colormaps.ship.colors[shade],
      });
    }
    expect(adjustSurfaceShade(reopened.model, NOSE, "auto")).toStrictEqual(
      model,
    );
    expect(adjustSurfaceShade(once, TIP, "lighter")).toStrictEqual(model);
  });

  it.each([
    ["lighter", -10, 0],
    ["darker", 10, 10],
  ] as const)(
    "bounds %s independently of the visible stop",
    (command, offset, shade) => {
      let model = seed;
      for (let i = 0; i < 11; i++)
        model = adjustSurfaceShade(model, NOSE, command);
      expect(model.faces.find((f) => f.id === NOSE)?.shadeAdjustment).toBe(
        offset,
      );
      expect(resolveFaces(model).find((f) => f.id === NOSE)?.shade).toBe(shade);
    },
  );
});
