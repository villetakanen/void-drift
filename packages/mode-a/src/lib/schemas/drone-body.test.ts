import { describe, expect, it } from "vitest";
import { DRONE_BODY, DroneBodySchema } from "./drone-body";
import { STABILIZER_STRENGTH } from "./ion";
import { PARTS } from "./loadout";

describe("drone body", () => {
  it("defines a built-in centred drive and geometrically sized stabilizer", () => {
    expect(DRONE_BODY.engine.thrust / DRONE_BODY.mass).toBeCloseTo(618, 0);
    expect(DRONE_BODY.baseSpeed + DRONE_BODY.engine.speedContribution).toBe(
      362,
    );
    const s = DRONE_BODY.stabilizer;
    expect(s.x).toBeGreaterThan(0);
    expect(s.x * s.fy + s.y * s.fx).toBeCloseTo(s.lever);
    expect(
      (((PARTS.ion.thrust * STABILIZER_STRENGTH * s.standardShare * s.lever) /
        DRONE_BODY.inertia) *
        180) /
        Math.PI,
    ).toBeCloseTo(610);
    expect(
      Object.keys(PARTS).some(
        (id) => id.toLowerCase().includes("drone") && id !== "drone-launcher",
      ),
    ).toBe(false);
  });
  it("rejects unknown properties and non-centred engines", () => {
    expect(DroneBodySchema.safeParse({ ...DRONE_BODY, extra: 1 }).success).toBe(
      false,
    );
    expect(
      DroneBodySchema.safeParse({
        ...DRONE_BODY,
        engine: { ...DRONE_BODY.engine, position: "side" },
      }).success,
    ).toBe(false);
  });
});
