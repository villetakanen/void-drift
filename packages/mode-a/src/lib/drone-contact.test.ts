import { describe, expect, it } from "vitest";
import { positionAt, sweptFront } from "./drone-contact";
import type { SalvageBody } from "./salvage";

const ship: SalvageBody = {
  id: 1,
  group: 1,
  kind: "ship",
  x: 700,
  y: 0,
  previousX: -700,
  previousY: 0,
  vx: 0,
  vy: 0,
  radius: 5,
  hull: 100,
  rotation: 0,
};

describe("arena-aware ship sweeps", () => {
  it("uses each selected radius to distinguish travel from a wrap", () => {
    expect(positionAt(ship, 0.5, 1200).x).toBe(700);
    expect(positionAt(ship, 0.5, 1600).x).toBe(0);
    expect(
      sweptFront(ship, { x: 0, y: 0 }, 0, 1, 10, 10, true, 1200),
    ).toBeUndefined();
    expect(
      sweptFront(ship, { x: 0, y: 0 }, 0, 1, 10, 10, true, 1600),
    ).toBeDefined();
  });
});
