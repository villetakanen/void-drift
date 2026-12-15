import { expect, it } from "vitest";
import { Vec2 } from "../physics/Physics";
import { FxPass } from "./arcade-fx";
import { EnginePlume } from "./engine-plume";

function ship() {
  return {
    pos: new Vec2(960, 540),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 16,
  };
}
it("mounted emission stays bounded independently of elapsed time or source overload", () => {
  const plume = new EnginePlume(),
    body = ship();
  const emitters = Array.from({ length: 5 }, (_, i) => ({
    x: -10,
    y: i * 5,
    angle: i * 0.1,
    output: 1,
  }));
  plume.stepMounted(1 / 60, body, emitters);
  const steady = plume.activeCount;
  for (let i = 0; i < 1000; i++) plume.stepMounted(1 / 60, body, emitters);
  expect(plume.activeCount).toBe(steady);
  plume.stepMounted(
    1 / 60,
    body,
    Array.from({ length: 1000 }, () => emitters[0]),
  );
  const saturated = plume.activeCount;
  expect(saturated).toBeGreaterThan(0);
  expect(saturated).toBeLessThan(1000);
  plume.stepMounted(
    1 / 60,
    body,
    Array.from({ length: 2000 }, () => emitters[0]),
  );
  expect(plume.activeCount).toBe(saturated);
  for (const emitter of emitters) emitter.output = 0;
  const count = plume.activeCount;
  plume.stepMounted(0, body, emitters);
  expect(plume.activeCount).toBe(count);
  plume.stepMounted(10, body, emitters);
  expect(plume.activeCount).toBe(0);
});

it("includes all active Corvette outlets even when other mounts are idle", () => {
  const plume = new EnginePlume();
  const emitters = Array.from({ length: 12 }, (_, i) => ({
    x: -i,
    y: i,
    angle: 0,
    output: i < 6 || i % 2 === 0 ? 1 : 0,
  }));
  plume.stepMounted(1 / 60, ship(), emitters);
  const positions: number[] = [];
  plume.inspect((outlet) => positions.push(outlet.y));
  expect(positions).toEqual([540, 541, 542, 543, 544, 545, 546, 548, 550]);
});

it("a charging outlet neither paints nor takes budget beside a thrusting one", () => {
  const plume = new EnginePlume();
  const charging = {
    x: 0,
    y: 0,
    angle: 0,
    output: 0,
    charge: 0.5,
    thrustSeconds: 0,
  };
  const thrusting = { x: -3, y: 2, angle: 0.2, output: 0.7 };
  const render = (
    emitters: (typeof charging)[] | (typeof charging | typeof thrusting)[],
  ) => {
    plume.stepMounted(1 / 60, ship(), emitters);
    const calls: unknown[] = [];
    const ctx = {
      save: () => calls.push("save"),
      restore: () => calls.push("restore"),
      translate: (...args: number[]) => calls.push(["translate", ...args]),
      rotate: (angle: number) => calls.push(["rotate", angle]),
      scale: (...args: number[]) => calls.push(["scale", ...args]),
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;
    const pass = new FxPass();
    pass.visible = () => true;
    plume.stamp(ctx, pass, undefined, (_ctx, size) =>
      calls.push(["paint", size]),
    );
    return { calls, budget: pass.budget.essential };
  };
  const alone = render([thrusting]);
  const together = render([charging, thrusting]);
  expect(together.calls).toEqual(alone.calls);
  expect(together.budget).toBe(alone.budget);
});
