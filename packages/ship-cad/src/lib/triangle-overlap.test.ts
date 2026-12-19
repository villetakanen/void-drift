import { expect, it } from "vitest";
import { trianglesOverlap } from "./triangle-overlap";

it("distinguishes a shared edge from a tiny positive overlap", () => {
  const edge = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  const above = [...edge, { x: 0, y: 1 }];
  expect(trianglesOverlap(above, [...edge, { x: 0, y: -1 }])).toBe(false);
  expect(
    trianglesOverlap(above, [{ x: 0, y: 1e-15 }, edge[1], { x: 0, y: -1 }]),
  ).toBe(true);
});
