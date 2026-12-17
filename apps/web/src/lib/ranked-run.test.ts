import { defaultLoadout, gameSettings, Simulation } from "@void-drift/mode-a";
import { expect, it } from "vitest";
import { isRankedRun, rankedRunRecord } from "./ranked-run";

const fittedMk2 = () => {
  const loadout = defaultLoadout("fighter-mk2");
  loadout.side = "service-ion";
  loadout.hull[0] = "drone-launcher";
  loadout.aft[0] = "fusion";
  loadout.stabilizers = true;
  return loadout;
};

function finishSurvival(experimental: "On" | "Off") {
  const sim = new Simulation({
    ...gameSettings("fighter-mk2"),
    loadout: fittedMk2(),
    experimental,
  });
  const idle = { leftThruster: false, rightThruster: false, fire: false };
  sim.start();
  for (let tick = 0; tick < 29; tick++) sim.step(idle);
  sim.state.resources.hull = 0;
  sim.step(idle);
  expect(sim.state.status).toBe("GAME_OVER");
  return sim;
}

it("keeps ranked play disabled for Survival on the larger-world PoC branch", () => {
  expect(isRankedRun("survival", fittedMk2(), "Off")).toBe(false);
  expect(isRankedRun("survival", fittedMk2(), "On")).toBe(false);
  expect(rankedRunRecord(finishSurvival("Off"))).toBeUndefined();
  expect(rankedRunRecord(finishSurvival("On"))).toBeUndefined();
});

it("keeps Practice and other modes and fittings unranked", () => {
  expect(isRankedRun("practice", fittedMk2(), "Off")).toBe(false);
  expect(isRankedRun("practice", fittedMk2(), "On")).toBe(false);
  expect(isRankedRun("gauntlet", fittedMk2(), "Off")).toBe(false);
  expect(isRankedRun("derelicts", fittedMk2(), "Off")).toBe(false);
  expect(isRankedRun("survival", defaultLoadout("fighter"), "Off")).toBe(false);
  expect(isRankedRun("survival", undefined, "Off")).toBe(false);
});
