import { describe, expect, it } from "vitest";
import { sweptFront } from "./drone-contact";
import type { SalvageBody } from "./salvage";

describe("drone wave ship material", () => {
  it("reaches the chassis rather than its bounding circle", () => {
    const body = {
      id: 1,
      group: 1,
      vx: 0,
      vy: 0,
      kind: "ship",
      x: 20,
      y: 0,
      previousX: 20,
      previousY: 0,
      rotation: 0,
      radius: 10,
      hull: 10,
      collisionShape: {
        radius: 10,
        pieces: [
          [
            [-2, -2],
            [2, -2],
            [2, 2],
            [-2, 2],
          ],
        ],
      },
    } as SalvageBody;
    expect(sweptFront(body, { x: 0, y: 0 }, 0, 1, 0, 15, true)).toBeUndefined();
    expect(sweptFront(body, { x: 0, y: 0 }, 0, 1, 0, 19, true)).toBeDefined();
  });
});
