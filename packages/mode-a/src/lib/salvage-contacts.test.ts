import { type CollisionBody, Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { type SalvageBody, SalvageSystem } from "./salvage";
import { salvageContacts } from "./salvage-contacts";
import { defaultLoadout } from "./schemas/loadout";
import { PLAYER_BODY_ID } from "./targeting";

function scene(kind: "cell" | "wreck") {
  const system = new SalvageSystem(defaultLoadout("fighter"), 42);
  system.nextPass = Infinity;
  const salvage: SalvageBody = {
    id: 1,
    group: 1,
    kind,
    x: 1000,
    y: 540,
    previousX: 1000,
    previousY: 540,
    vx: 0,
    vy: 0,
    radius: 6,
    hull: kind === "cell" ? 1 : 85,
    life: 20,
    rotation: 0,
  };
  system.bodies = [salvage];
  const star = createStar("G", 960, 540);
  star.radius = 0;
  const pose = { x: 1000, y: 540, rotation: 0 };
  const body: CollisionBody = {
    id: "ship",
    kind: "dynamic",
    shape: { radius: 5 },
    start: pose,
    end: pose,
    vx: 0,
    vy: 0,
    spin: 0,
    mass: 100,
    inertia: 100,
  };
  const resources = { hull: 100, power: 50 };
  const ship = {
    body,
    id: PLAYER_BODY_ID,
    resources,
    capacity: 100,
    damage: (amount: number) => {
      resources.hull -= amount;
    },
    ship: {
      pos: new Vec2(1000, 540),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 5,
    },
  };
  const bodies = [body];
  const contacts = salvageContacts(
    system,
    new Set([salvage]),
    0.1,
    star,
    [],
    [ship],
    bodies,
  );
  return { system, salvage, resources, body, bodies, contacts };
}
describe("shared salvage contacts", () => {
  it("collects a cell once and removes it from the solver", () => {
    const s = scene("cell");
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    s.contacts.finish();
    expect(s.resources.power).toBe(80);
    expect(s.system.cellsCollected).toBe(1);
    expect(s.system.bodies).toHaveLength(0);
    expect(s.bodies[1].removed).toBe(true);
  });
  it("breaks a player-rammed wreck and inserts its newborns", () => {
    const s = scene("wreck");
    s.contacts.impact(s.body, s.bodies[1], 0.5, { x: 1000, y: 540 });
    expect(s.resources.hull).toBe(70);
    expect(s.bodies[1].removed).toBe(true);
    expect(s.system.playerKills).toBe(1);
    expect(s.bodies.length).toBeGreaterThan(2);
    expect(
      s.system.bodies
        .filter((body) => body.kind === "fragment")
        .every((body) => body.suppressShipContact),
    ).toBe(true);
  });
});
