import { expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import { resolveFaces } from "../lib/model";
import { aimAt, curveOptions, pullAxis } from "./curve-placement";
import { ShipCadModelState } from "./model-state.svelte";
import { hitSplitEdge } from "./split-edge-placement";

const model = seedModel(14);
const bow = ["body/starboard-shoulder", "body/nose"] as const;
const options = curveOptions(model);
const target = aimAt(options, bow, 0.5)?.target;
if (!target) throw new Error("Missing shoulder");

it("resolves the midpoint without substituting the shoulder for a nose hit", () => {
  expect(target.smooth).toBe(bow[0]);
  expect(aimAt(options, bow, 0.51)).toBeNull();
  expect(aimAt(options, [bow[1], bow[0]], 0.5)?.target).toEqual(target);
});

it("projects only movement normal to the chord and steps by a quarter unit", () => {
  const s = model.nodes.find((n) => n.id === bow[0]);
  const c = model.nodes.find((n) => n.id === bow[1]);
  if (!s || !c) throw new Error("Missing bow");
  const axis = pullAxis(model, target);
  expect(axis.project(s, c)).toBe(0);
  const length = Math.hypot(s.x - c.x, s.y - c.y);
  expect(
    Math.abs(
      axis.project(s, {
        x: s.x + (c.y - s.y) / length / 4,
        y: s.y + (s.x - c.x) / length / 4,
      }),
    ),
  ).toBeCloseTo(axis.step);
});

it("cancels, saves a limited pull once, hits the displayed curve and restores the chords", () => {
  const saved = vi.fn();
  const state = new ShipCadModelState(vi.fn(), [], model, saved);
  state.beginGesture();
  state.previewCurve(target, 0.5);
  state.cancelGesture();
  expect(state.model).toBe(model);
  state.beginGesture();
  state.previewCurve(target, 0.5);
  state.previewCurve(target, -1);
  state.finishGesture();
  expect(saved).not.toHaveBeenCalled();
  state.beginGesture();
  state.previewCurve(target, 0.5);
  expect(state.previewCurve(target, 3)).toMatch(/pointed/);
  state.finishGesture();
  expect(saved).toHaveBeenCalledTimes(1);
  const curved = state.model;
  const s = curved.nodes.find((n) => n.id === target.smooth);
  const c = curved.nodes.find((n) => n.id === target.corner);
  const g = curved.nodes.find((n) => n.id === target.guide);
  if (!s || !c || !g) throw new Error("Missing curve nodes");
  const reach = curved.faces.flatMap((f) => f.curves ?? [])[0].reach;
  const hit = hitSplitEdge(
    curved,
    resolveFaces(curved),
    {
      x: (3 * s.x + c.x + 2 * reach * (s.x - g.x)) / 4,
      y: (3 * s.y + c.y + 2 * reach * (s.y - g.y)) / 4,
    },
    0.01,
  );
  expect(hit?.edge).toEqual(expect.arrayContaining([...bow]));
  expect(state.straighten(target)).toBeNull();
  expect(state.model).toEqual(model);
  state.undo();
  expect(state.model).toBe(curved);
  state.undo();
  expect(state.model).toBe(model);
});
