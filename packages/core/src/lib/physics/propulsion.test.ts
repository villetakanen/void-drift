import { describe, expect, it } from "vitest";
import type { GameObject } from "./Physics";
import { Vec2 } from "./Physics";
import { engineImpulse } from "./propulsion";

function ship(vx: number, vy: number): GameObject {
  return {
    pos: new Vec2(0, 0),
    vel: new Vec2(vx, vy),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 1,
  };
}

describe("engineImpulse", () => {
  it("accelerates from rest and tapers forward thrust", () => {
    const body = ship(0, 0);
    expect(engineImpulse(body, 0, 10, 20, 1)).toBe(1);
    expect(body.vel.x).toBe(10);
    expect(engineImpulse(body, 0, 10, 20, 1)).toBe(0.5);
    expect(body.vel.x).toBe(15);
  });

  it("preserves overspeed while returning the pre-normalization fraction", () => {
    const body = ship(30, 0);
    expect(engineImpulse(body, Math.PI / 2, 10, 20, 1)).toBeCloseTo(1);
    expect(body.vel.mag()).toBeCloseTo(30);
  });
});
