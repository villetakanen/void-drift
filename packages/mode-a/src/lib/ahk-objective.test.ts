import { describe, expect, it } from "vitest";
import {
  type AhkObjectiveInput,
  AhkObjectiveSchema,
  ahkAllowsLaunch,
  updateAhkObjective,
} from "./ahk-objective";
import { DRONE_LAUNCHER, WEAPONS } from "./schemas/salvage";

const base: AhkObjectiveInput = {
  priorObjective: "attack",
  energy: 100,
  capacity: 100,
  airborneDrones: 0,
  inPlanetaryWell: false,
};
const update = (changes: Partial<AhkObjectiveInput>) =>
  updateAhkObjective({ ...base, ...changes });

describe("A/H-K objective policy", () => {
  it("validates its objective vocabulary", () => {
    expect(AhkObjectiveSchema.safeParse("recover").success).toBe(false);
    expect(AhkObjectiveSchema.parse("salvo-retreat")).toBe("salvo-retreat");
  });

  it("latches departure at zero even after energy returns", () => {
    expect(update({ priorObjective: "energy-retreat", energy: 0 })).toBe(
      "depart",
    );
    expect(update({ priorObjective: "depart" })).toBe("depart");
  });

  it("latches a full-salvo retreat until in a well with all slots and full funding", () => {
    const cost =
      WEAPONS.energyFloor +
      DRONE_LAUNCHER.energy * DRONE_LAUNCHER.airborneLimit;
    expect(update({ airborneDrones: DRONE_LAUNCHER.airborneLimit })).toBe(
      "salvo-retreat",
    );
    const retreat = { priorObjective: "salvo-retreat" as const, energy: cost };
    expect(update(retreat)).toBe("salvo-retreat");
    expect(
      update({ ...retreat, inPlanetaryWell: true, airborneDrones: 1 }),
    ).toBe("salvo-retreat");
    expect(
      update({ ...retreat, inPlanetaryWell: true, energy: cost - 0.01 }),
    ).toBe("salvo-retreat");
    expect(update({ ...retreat, inPlanetaryWell: true })).toBe("attack");
  });

  it("supersedes salvo retreat at the reserve and releases only in a well at 30%", () => {
    expect(
      update({ priorObjective: "salvo-retreat", energy: WEAPONS.energyFloor }),
    ).toBe("energy-retreat");
    const retreat = { priorObjective: "energy-retreat" as const, energy: 30 };
    expect(update(retreat)).toBe("energy-retreat");
    expect(update({ ...retreat, energy: 29.99, inPlanetaryWell: true })).toBe(
      "energy-retreat",
    );
    expect(update({ ...retreat, inPlanetaryWell: true })).toBe("attack");
  });

  it("separates launch permission from ordinary launcher gates", () => {
    expect(ahkAllowsLaunch("attack", WEAPONS.energyFloor + 0.01, 0)).toBe(true);
    expect(ahkAllowsLaunch("attack", WEAPONS.energyFloor, 0)).toBe(false);
    expect(ahkAllowsLaunch("attack", 100, DRONE_LAUNCHER.airborneLimit)).toBe(
      false,
    );
    expect(ahkAllowsLaunch("salvo-retreat", 100, 0)).toBe(false);
    expect(ahkAllowsLaunch("energy-retreat", 100, 0)).toBe(false);
    expect(ahkAllowsLaunch("depart", 100, 0)).toBe(false);
  });
});
