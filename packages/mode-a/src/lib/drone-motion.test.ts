import { Vec2 } from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { advanceDroneAngle, applyDroneForwardImpulse } from "./drone-motion";

function drone() {
  return {
    pos: new Vec2(0, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 3,
  };
}
describe("drone motion", () => {
  it("fades straight thrust at cruise without clipping overspeed", () => {
    const d = drone();
    applyDroneForwardImpulse(d, 1 / 60);
    expect(d.vel.x * 60).toBeCloseTo(618.44, 1);
    d.vel.set(362, 0);
    expect(applyDroneForwardImpulse(d, 1 / 60)).toBeCloseTo(0);
    d.vel.set(400, 0);
    applyDroneForwardImpulse(d, 1 / 60);
    expect(d.vel.x).toBeCloseTo(400);
  });
  it("turns at full centred thrust and brakes spin without translation", () => {
    const dt = 1 / 60;
    const d = drone();
    let state = advanceDroneAngle(0, 0, 1, dt);
    expect(((state.velocity / dt) * 180) / Math.PI).toBeCloseTo(610);
    d.rotation = state.angle;
    applyDroneForwardImpulse(d, dt);
    expect(d.vel.mag() / dt).toBeCloseTo(618.44, 1);
    for (let i = 0; i < 120; i++)
      state = advanceDroneAngle(state.angle, state.velocity, 1, dt);
    expect((state.velocity * 180) / Math.PI).toBeCloseTo(195);
    const before = d.vel.mag();
    for (let i = 0; i < 120; i++)
      state = advanceDroneAngle(state.angle, state.velocity, 0, dt);
    expect(state.velocity).toBe(0);
    expect(d.vel.mag()).toBe(before);
  });
});
