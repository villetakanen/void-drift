import { describe, expect, it } from "vitest";
import {
  type StabilizerGroup,
  stabilizerEnergyMultiplier,
  stabilizerGroupLever,
} from "./stabilizers";

const group: StabilizerGroup = {
  installation: "built-in",
  energy: "per-pair",
  inertiaPerMass: 1,
  pairs: [
    { x: 2, y: 3, fx: 4, fy: 5, side: 1, forceYSide: 1 },
    { x: -2, y: 3, fx: 4, fy: 5, side: -1, forceYSide: -1 },
  ],
};

describe("stabilizer group calculations", () => {
  it("sums signed leverage for each selected outlet", () => {
    expect(stabilizerGroupLever(group)).toBe(-4);
    expect(stabilizerGroupLever({ ...group, pairs: [group.pairs[0]] })).toBe(
      -2,
    );
  });

  it("prices a group or each pair at the same duty", () => {
    expect(stabilizerEnergyMultiplier(group)).toBe(2);
    expect(stabilizerEnergyMultiplier({ ...group, energy: "group" })).toBe(1);
    expect(
      stabilizerEnergyMultiplier({ ...group, pairs: [group.pairs[0]] }),
    ).toBe(1);
  });
});
