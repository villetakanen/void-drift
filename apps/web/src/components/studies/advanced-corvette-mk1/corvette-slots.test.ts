import { PARTS } from "@void-drift/mode-a";
import { expect, it } from "vitest";
import {
  activeGroups,
  allowedParts,
  CorvetteSlotsSchema,
  changeSlotType,
  corvetteEngineMounts,
  defaultCorvetteSlots,
  fittedMass,
  physicalMounts,
} from "./corvette-slots";
import { CORVETTE_DEFAULT } from "./propulsion";

it("returns the confirmed configuration as fresh validated state", () => {
  const state = defaultCorvetteSlots();
  expect(state).toEqual({
    total: 10,
    forward: {
      x: 26.325,
      y: 4.55,
      layer: "below",
      type: "equipment",
      port: "light-ion-cannon",
      starboard: "light-ion-cannon",
    },
    aft: {
      x: 0.975,
      y: 9.75,
      layer: "above",
      type: "equipment",
      port: "ion-point-defence",
      starboard: "ion-point-defence",
    },
    third: {
      x: -6.825,
      y: 4.225,
      layer: "above",
      type: "universal",
      port: "drone-launcher",
      starboard: "heavy-well",
    },
    centre: { x: -5.2, layer: "above", type: "support", part: "gravity-coil" },
  });
  state.forward.x = 0;
  expect(defaultCorvetteSlots().forward.x).toBe(26.325);
  expect(CORVETTE_DEFAULT.sidePairs).toHaveLength(2);
  expect(CORVETTE_DEFAULT.stabilizerPairs).toHaveLength(3);
});

it("retains shared and hidden groups across all physical slot counts", () => {
  const initial = defaultCorvetteSlots();
  expect(physicalMounts(initial)).toHaveLength(6);
  expect(activeGroups(initial)).toEqual(["forward", "aft", "third"]);
  const nine = CorvetteSlotsSchema.parse({ ...initial, total: 9 });
  expect(activeGroups(nine)).toEqual(["forward", "aft", "centre"]);
  expect(physicalMounts(nine)).toHaveLength(5);
  const eight = CorvetteSlotsSchema.parse({ ...nine, total: 8 });
  expect(physicalMounts(eight)).toHaveLength(4);
  const ten = CorvetteSlotsSchema.parse({ ...eight, total: 10 });
  expect(ten.centre).toEqual(initial.centre);
  expect(ten.forward).toEqual(initial.forward);
  expect(ten.aft).toEqual(initial.aft);
  expect(ten.third).toEqual(initial.third);
  expect(physicalMounts(ten).map((m) => m.y)).toEqual([
    -ten.forward.y,
    ten.forward.y,
    -ten.aft.y,
    ten.aft.y,
    -ten.third.y,
    ten.third.y,
  ]);
});

it("enforces ranked compatibility and clears only incompatible fittings", () => {
  const state = defaultCorvetteSlots();
  expect(allowedParts("equipment")).not.toContain("ion");
  expect(allowedParts("universal")).toContain("ion");
  expect(allowedParts("universal")).not.toContain("rail");
  expect(
    CorvetteSlotsSchema.safeParse({
      ...state,
      centre: { ...state.centre, part: "ion" },
    }).success,
  ).toBe(false);
  const mixed = CorvetteSlotsSchema.parse({
    ...state,
    third: { ...state.third, port: "battery", starboard: "ion" },
  });
  const changed = changeSlotType(mixed, "third", "support");
  expect(changed.third.port).toBe("battery");
  expect(changed.third.starboard).toBeNull();
  expect(changed.forward).toEqual(state.forward);
});

it("shares physical engine mounts with selected artwork and layers", () => {
  const mounts = corvetteEngineMounts(["plasma", "fusion"]);
  expect(mounts.map((m) => m.part)).toEqual([
    "plasma",
    "plasma",
    "fusion",
    "fusion",
  ]);
  expect(mounts.map((m) => m.underHull)).toEqual([true, true, false, false]);
});

it("counts four fixed engines and only active physical fittings", () => {
  const state = defaultCorvetteSlots();
  expect(fittedMass(state)).toBe(258.5);
  expect(fittedMass(state)).toBe(
    CORVETTE_DEFAULT.bareMass +
      4 * PARTS.ion.mass +
      2 * PARTS["light-ion-cannon"].mass +
      2 * PARTS["ion-point-defence"].mass +
      PARTS["drone-launcher"].mass +
      PARTS["heavy-well"].mass,
  );
  expect(fittedMass({ ...state, total: 8 })).toBe(
    fittedMass(state) - PARTS["drone-launcher"].mass - PARTS["heavy-well"].mass,
  );
  expect(fittedMass({ ...state, total: 9 })).toBe(
    fittedMass({ ...state, total: 8 }) + PARTS["gravity-coil"].mass,
  );
});
