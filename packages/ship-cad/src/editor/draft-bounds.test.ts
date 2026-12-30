import { expect, it } from "vitest";
import { seedModel } from "../lib/body";
import { resolveFaces } from "../lib/model";
import type { CirclePart } from "../lib/model-schema";
import { draftBounds } from "./draft-bounds";

it("measures an off-centre hull in WU and includes protruding artwork", () => {
  const model = seedModel(12);
  const nose = model.nodes[0];
  nose.y = -30;
  const mesh = { kind: "mesh" as const, groups: [resolveFaces(model)] };
  expect(draftBounds([mesh], [])).toEqual({
    length: 50,
    beam: 24,
    cx: 0,
    cy: -5,
  });

  const part: CirclePart = {
    kind: "circle",
    id: "pod",
    name: "Pod",
    x: 12,
    y: 20,
    radius: 4,
    colormap: "chrome",
    appearance: "raised",
  };
  expect(draftBounds([mesh, { kind: "circle", part }], [])).toEqual({
    length: 54,
    beam: 28,
    cx: 2,
    cy: -3,
  });
});
