import {
  ASSEMBLED_ION_DEFAULTS,
  ION_REFERENCE_MASS,
  PARTS,
  STEP,
  SUBSTEP_COUNT,
  SUBSTEP_DT,
} from "@void-drift/mode-a";
import { expect, it } from "vitest";
import { movementBurnTimes } from "../../../lib/movement-comparison";
import { CORVETTE_BASE_SPEED, corvetteIonReference } from "./balance";
import { corvetteStepper } from "./corvette-flight";
import { defaultCorvetteSlots, fittedMass } from "./corvette-slots";
import { CORVETTE_DEFAULT } from "./propulsion";

it("uses the selected study mass and speed for fittings and ceilings", () => {
  expect(CORVETTE_DEFAULT.bareMass).toBe(127);
  expect(fittedMass(defaultCorvetteSlots())).toBe(258.5);
  expect(127 + 2 * PARTS["service-ion"].mass).toBe(141);
  expect(127 + 4 * PARTS.plasma.mass + 6 * PARTS["heavy-well"].mass).toBe(439);
  expect(CORVETTE_BASE_SPEED + 6 * PARTS.ion.speedContribution).toBe(360);
  expect(CORVETTE_BASE_SPEED + 6 * PARTS.fusion.speedContribution).toBe(564);
  expect(
    corvetteStepper({
      engines: ["ion", "ion"],
      stabilizerPairs: 3,
      bareMass: 127,
    }).ceiling,
  ).toBe(344);
});

it("measures the synthetic ion at production substeps", () => {
  const { initialAcceleration, burnSpeeds } = corvetteIonReference();
  const acceleration =
    (ASSEMBLED_ION_DEFAULTS.acceleration *
      ION_REFERENCE_MASS *
      (PARTS.ion.ion?.strength ?? 0)) /
    (127 + PARTS.ion.mass);
  const ceiling = 312 + PARTS.ion.speedContribution;
  expect(initialAcceleration).toBeCloseTo(acceleration, 8);
  expect(Number(initialAcceleration.toFixed(1))).toBe(184.7);
  expect(burnSpeeds.map((speed) => Number(speed.toFixed(1)))).toEqual([
    43, 80.3, 140.4, 219.2,
  ]);
  expect(burnSpeeds).toHaveLength(movementBurnTimes.length);
  movementBurnTimes.forEach((time, i) => {
    const steps = Math.round(time / STEP) * SUBSTEP_COUNT;
    expect(burnSpeeds[i]).toBeCloseTo(
      ceiling * (1 - (1 - (acceleration * SUBSTEP_DT) / ceiling) ** steps),
      8,
    );
  });
});
