import { expect, it } from "vitest";
import { seedModel } from "./body";
import {
  hitsStabilizerHousing,
  stabilizerSlit,
  stabilizerTransform,
} from "./stabilizer-art";
import { toSvgMaster } from "./svg-master";

it("draws mirrored slits perpendicular to the authored bearing in the SVG master", () => {
  const pair = { x: 8, y: -10, aim: 90, side: 1 as const };
  const starboard = stabilizerSlit(pair, 1);
  const port = stabilizerSlit(pair, -1);
  expect(starboard.x1).toBeCloseTo(8.455);
  expect(starboard.y1).toBeCloseTo(-8.505);
  expect(port.x1).toBeCloseTo(-8.455);
  expect(port.y1).toBeCloseTo(-8.505);
  const svg = toSvgMaster({ ...seedModel(), stabilizers: [pair] });
  expect(svg.match(/<line /g)).toHaveLength(4);
});

it("hits the whole transformed housing and its tolerance on either side", () => {
  for (const aim of [0, 37, 90, 215]) {
    const pair = { x: 8, y: -10, aim, side: 1 as const };
    for (const side of [-1, 1] as const) {
      const t = stabilizerTransform(pair, side);
      const world = (x: number, y: number) => ({
        x: t.x + t.a * x + t.c * y,
        y: t.y + t.b * x + t.d * y,
      });
      expect(hitsStabilizerHousing(pair, side, world(0, 0), 9 / 16)).toBe(true);
      expect(hitsStabilizerHousing(pair, side, world(0.585, 1.625), 0)).toBe(
        true,
      );
      expect(hitsStabilizerHousing(pair, side, world(0.91, 0), 9 / 16)).toBe(
        true,
      );
      expect(hitsStabilizerHousing(pair, side, world(1.3, 0), 9 / 16)).toBe(
        false,
      );
      expect(hitsStabilizerHousing(pair, side, world(0.585, 2.015), 0)).toBe(
        false,
      );
    }
  }
});
