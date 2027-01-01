import { describe, expect, it } from "vitest";
import { advanceAngularMotion, angularBurn } from "./angular-motion";

describe("angular motion", () => {
  it("commands full burn and brakes without reversing", () => {
    expect(angularBurn(1, -2, 4, 0.5)).toEqual({ direction: 1, duty: 1 });
    expect(angularBurn(0, -0.5, 4, 0.5)).toEqual({ direction: 1, duty: 0.25 });
    expect(angularBurn(0, 0, 4, 0.5)).toEqual({ direction: 0, duty: 0 });
  });

  it("caps spin, integrates without normalizing angle, and snaps braking to zero", () => {
    expect(advanceAngularMotion(7, 2, 2, 3, 0.5, false)).toEqual({
      angle: 8.5,
      velocity: 3,
    });
    expect(advanceAngularMotion(1, 0, 1e-11, 3, 1, true)).toEqual({
      angle: 1,
      velocity: 0,
    });
  });
});
