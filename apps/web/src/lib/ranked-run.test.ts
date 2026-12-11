import {
  createPlayerRoster,
  defaultLoadout,
  starterLoadout,
} from "@void-drift/mode-a";
import { expect, it, vi } from "vitest";
import { isRankedRun } from "./ranked-run";

it("inhibits the managed preview independently of roster identity", () => {
  const candidate = createPlayerRoster("mk2");
  const shipped = createPlayerRoster("shipped");
  vi.stubGlobal("__ROSTER_CANDIDATE__", true);
  try {
    for (const roster of [candidate, shipped]) {
      expect(
        isRankedRun("survival", starterLoadout("wasp"), "Off", roster),
      ).toBe(false);
    }
    expect(
      isRankedRun("survival", defaultLoadout("fighter-mk2"), "On", candidate),
    ).toBe(false);
    expect(
      isRankedRun("survival", defaultLoadout("fighter-mk2"), "Off", candidate),
    ).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
  expect(
    isRankedRun("survival", starterLoadout("wasp"), "Off", shipped, false),
  ).toBe(true);
  expect(
    isRankedRun("survival", starterLoadout("wasp"), "Off", candidate, false),
  ).toBe(true);
  expect(
    isRankedRun("survival", starterLoadout("wasp"), "On", shipped, false),
  ).toBe(false);
  expect(
    isRankedRun("practice", starterLoadout("wasp"), "Off", shipped, false),
  ).toBe(false);
  expect(isRankedRun("survival", undefined, "Off", shipped, false)).toBe(false);
});
