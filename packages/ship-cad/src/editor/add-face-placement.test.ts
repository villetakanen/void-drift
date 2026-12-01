import { describe, expect, it } from "vitest";
import type { ModelNode } from "../lib/model-schema";
import { cadToScreen, screenToCad } from "../lib/view";
import { addFacePointAt, centrelineDistanceCss } from "./add-face-placement";

const node = (id: string, mesh: string, x: number, y: number): ModelNode => ({
  id,
  mesh,
  x,
  y,
  z: 0,
  mirror: null,
});

describe("Add Face placement", () => {
  it.each([16, 32, 64])(
    "uses an inclusive 8 CSS px radius at %i px/u on both sides",
    (level) => {
      for (const sign of [-1, 1]) {
        for (const distance of [7.9, 8]) {
          expect(
            addFacePointAt(
              { x: (sign * distance) / level, y: 32.4 },
              [],
              null,
              level,
              distance,
            ),
          ).toEqual({ kind: "position", x: 0, y: 32 });
        }
        const x = (sign * 8.1) / level;
        expect(addFacePointAt({ x, y: 0 }, [], null, level, 8.1)).toEqual({
          kind: "position",
          x: Math.round(x / 0.25) * 0.25 + 0,
          y: 0,
        });
      }
    },
  );

  it("uses the inclusive screen boundary with a fractional view centre", () => {
    const view = { centre: { x: 0.1, y: 0 }, level: 32 as const };
    const stage = { width: 960, height: 640 };
    const centre = cadToScreen(view, stage, { x: 0, y: 0 }).x;
    const pointer = { x: centre + 8, y: 600 };
    const point = screenToCad(view, stage, pointer);
    expect(Math.abs(point.x) * view.level).toBeGreaterThan(8);
    const distance = (x: number) =>
      centrelineDistanceCss(
        x + 120,
        { left: 120, width: 960 },
        stage.width,
        view,
      );
    expect(
      addFacePointAt(point, [], null, view.level, distance(pointer.x)),
    ).toMatchObject({ x: 0 });
    const outside = { ...pointer, x: centre + 8.001 };
    expect(
      addFacePointAt(
        screenToCad(view, stage, outside),
        [],
        null,
        view.level,
        distance(outside.x),
      ),
    ).toMatchObject({ x: 0.25 });
  });

  it("prefers the topmost eligible direct hit, then reuses exact snapped coordinates", () => {
    const nodes = [
      node("centre", "a", 0, 20),
      node("centre-top", "b", 0, 20),
      node("near", "a", 0.25, 0),
      node("top", "b", 0.25, 0),
    ];
    expect(addFacePointAt({ x: 0.25, y: 0 }, nodes, null, 32, 8)).toEqual({
      kind: "node",
      id: "top",
    });
    expect(addFacePointAt({ x: 0.25, y: 0 }, nodes, "a", 32, 8)).toEqual({
      kind: "node",
      id: "near",
    });
    expect(addFacePointAt({ x: 0.5, y: 20.1 }, nodes, "a", 16, 8)).toEqual({
      kind: "node",
      id: "centre",
    });
    expect(addFacePointAt({ x: 0.5, y: 20.1 }, nodes, null, 16, 8)).toEqual({
      kind: "node",
      id: "centre-top",
    });
  });

  it("keeps keyboard steps and exact-coordinate reuse without pointer snapping", () => {
    const nodes = [node("near", "a", 0.25, 0)];
    expect(addFacePointAt({ x: 0.25, y: 0 }, [], "a", 16, null)).toEqual({
      kind: "position",
      x: 0.25,
      y: 0,
    });
    expect(addFacePointAt({ x: 0.25, y: 0 }, nodes, "a", 16, null)).toEqual({
      kind: "node",
      id: "near",
    });
  });
});
