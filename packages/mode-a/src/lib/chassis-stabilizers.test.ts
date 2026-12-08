import {
  AHK_MK1_STABILIZERS,
  CORVETTE_STABILIZERS,
  FIDDLER_STABILIZERS,
  FIGHTER_MK1_STABILIZERS,
  SCOUT_STABILIZERS,
  WASP_STABILIZERS,
} from "@void-drift/core";
import { expect, it } from "vitest";
import { AHK_CHASSIS, CHASSIS, ChassisSchema } from "./schemas/loadout";
import { stabilizerGroup } from "./stabilizers";

it("validates roster stabilizers and resolves the parsed chassis data", () => {
  const declarations = {
    fighter: FIGHTER_MK1_STABILIZERS,
    scout: SCOUT_STABILIZERS,
    corvette: CORVETTE_STABILIZERS,
    wasp: WASP_STABILIZERS,
    fiddler: FIDDLER_STABILIZERS,
    "ahk-mk1": AHK_MK1_STABILIZERS,
  } as const;
  for (const id of Object.keys(declarations) as (keyof typeof declarations)[]) {
    const chassis = id === "ahk-mk1" ? AHK_CHASSIS : CHASSIS[id];
    expect(chassis.stabilizers).toEqual(declarations[id]);
    expect(stabilizerGroup(id)).toBe(chassis.stabilizers);
    expect(
      ChassisSchema.safeParse({ ...chassis, stabilizers: {} }).success,
    ).toBe(false);
  }
});
