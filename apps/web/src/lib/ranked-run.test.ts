import {
  defaultLoadout,
  gameSettings,
  HighScoreSchema,
  Simulation,
} from "@void-drift/mode-a";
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

it("offers the finished ranked Mk.2 run on the Nuclear Family board", () => {
  const sim = finishSurvival("Off");
  const ranked = rankedRunRecord(sim);
  if (!ranked?.success) throw new Error("Expected a ranked submission");
  const record = HighScoreSchema.parse({
    ...ranked.data,
    initials: "ACE",
    userId: "pilot",
  });
  expect(record).toEqual({
    initials: "ACE",
    userId: "pilot",
    challenge: "the-nuclear-family",
    shipId: "fighter-mk2",
    fitting: ["service-ion", "service-ion", "drone-launcher", "fusion"],
    seconds: 0.5,
    score: 0,
    deathCause: "HULL",
    stabilizers: true,
    linkedEngines: false,
  });
});

it("does not offer a score for the same fitting in Playground", () => {
  expect(rankedRunRecord(finishSurvival("On"))).toBeUndefined();
});

it("keeps other modes and unsanctioned fittings off the ranked board", () => {
  expect(isRankedRun("practice", fittedMk2(), "Off")).toBe(false);
  expect(isRankedRun("survival", defaultLoadout("fighter"), "Off")).toBe(false);
  expect(isRankedRun("survival", undefined, "Off")).toBe(false);
});
