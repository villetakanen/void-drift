import { expect, it } from "vitest";
import { seedModel } from "./body";
import { stabilizerSlit } from "./stabilizer-art";
import { toSvgMaster } from "./svg-master";

it("draws mirrored slits perpendicular to the authored bearing in the SVG master", () => {
  const pair = { x: 8, y: -10, aim: 90, side: 1 as const };
  const starboard = stabilizerSlit(pair, 1);
  const port = stabilizerSlit(pair, -1);
  expect(starboard.x1).toBeCloseTo(8);
  expect(starboard.y1).toBeCloseTo(-12);
  expect(port.x1).toBeCloseTo(-8);
  expect(port.y1).toBeCloseTo(-8);
  const svg = toSvgMaster({ ...seedModel(), stabilizers: [pair] });
  expect(svg.match(/<line /g)).toHaveLength(2);
});
