import {
  type CollisionBody,
  CollisionWorld,
  type GameObject,
  Vec2,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { type ContactShip, shipContactImpact } from "./flight-contacts";

function ship(id: number, x: number, vx: number, hull = 100): ContactShip {
  const body: CollisionBody = {
    id: `ship:${id}`,
    kind: "dynamic",
    shape: { radius: 2 },
    start: { x, y: 0, rotation: 0 },
    end: { x: x + vx, y: 0, rotation: 0 },
    vx,
    vy: 0,
    spin: 0,
    mass: 1,
    inertia: 2,
  };
  const object: GameObject = {
    pos: new Vec2(x, 0),
    vel: new Vec2(vx, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 2,
  };
  const resources = { hull, power: 100 };
  return {
    body,
    ship: object,
    id,
    resources,
    capacity: 100,
    damage(amount) {
      resources.hull -= amount;
    },
  };
}

describe("flight ship contacts", () => {
  it("damages both ships before responding and skips impulse after a fatal hit", () => {
    const a = ship(1, 0, 10, 5),
      b = ship(2, 10, -10);
    new CollisionWorld().resolve([a.body, b.body], 1, (left, right) =>
      shipContactImpact([a, b], left, right),
    );
    expect(a.resources.hull).toBe(0);
    expect(b.resources.hull).toBe(95);
    expect(a.body.removed).toBe(true);
    expect(b.body.vx).toBe(-10);
  });
  it("protects a practice player while damaging the other ship", () => {
    const a = ship(1, 0, 10),
      b = ship(2, 10, -10);
    new CollisionWorld().resolve([a.body, b.body], 1, (left, right) =>
      shipContactImpact([a, b], left, right, 1),
    );
    expect(a.resources.hull).toBe(100);
    expect(b.resources.hull).toBe(95);
  });
});
