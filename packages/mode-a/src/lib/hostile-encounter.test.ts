import { describe, expect, it } from "vitest";
import {
  GAUNTLET_ROSTER,
  GauntletRosterSchema,
  HostileArrivalConfigSchema,
  PLAYGROUND_HOSTILE_ARRIVALS,
  playgroundHostileType,
  RANKED_08_HOSTILE_ARRIVALS,
  RANKED_HOSTILE_ARRIVALS,
  selectHostileType,
} from "./hostile-encounter";
import {
  GauntletActorIdSchema,
  GauntletLifecycleSchema,
  GauntletResultSchema,
} from "./schemas/gauntlet";

describe("hostile encounter contracts", () => {
  it("schedules the carrier at FIGHT and stable Scout IDs at ten-second intervals", () => {
    expect(GAUNTLET_ROSTER).toEqual([
      { id: "ahk-mk1", type: "ahk-mk1", arrivalSeconds: 0 },
      ...Array.from({ length: 7 }, (_, i) => ({
        id: `pirate-${i + 1}`,
        type: "scout",
        arrivalSeconds: (i + 1) * 10,
      })),
    ]);
    expect(
      GauntletRosterSchema.safeParse([GAUNTLET_ROSTER[0], GAUNTLET_ROSTER[0]])
        .success,
    ).toBe(false);
    expect(GauntletActorIdSchema.parse("ahk-mk1")).toBe("ahk-mk1");
    expect(GauntletLifecycleSchema.parse("departed")).toBe("departed");
  });

  it("requires a whole Scout tally from zero through seven", () => {
    const result = { winner: "player", cause: "combat" };
    for (const scoutsDestroyed of [0, 1, 7])
      expect(
        GauntletResultSchema.safeParse({ ...result, scoutsDestroyed }).success,
      ).toBe(true);
    for (const scoutsDestroyed of [-1, 1.5, 8, undefined])
      expect(
        GauntletResultSchema.safeParse({ ...result, scoutsDestroyed }).success,
      ).toBe(false);
  });

  it("keeps independently configured arrival windows", () => {
    expect(PLAYGROUND_HOSTILE_ARRIVALS).toEqual({
      firstArrivalSeconds: 45,
      replacementMinSeconds: 45,
      replacementMaxSeconds: 60,
      roster: [
        { type: "scout", weight: 1 },
        { type: "ahk-mk1", weight: 1 },
      ],
    });
    expect(RANKED_HOSTILE_ARRIVALS.roster).toEqual([
      { type: "scout", weight: 1 },
    ]);
    expect(RANKED_HOSTILE_ARRIVALS).not.toBe(PLAYGROUND_HOSTILE_ARRIVALS);
    expect(RANKED_08_HOSTILE_ARRIVALS).toEqual({
      firstArrivalSeconds: 45,
      replacementMinSeconds: 45,
      replacementMaxSeconds: 60,
      roster: [
        { type: "scout", weight: 1 },
        { type: "ahk-mk1", weight: 1 },
      ],
    });
    expect(RANKED_08_HOSTILE_ARRIVALS.roster).not.toBe(
      PLAYGROUND_HOSTILE_ARRIVALS.roster,
    );
    const invalid = HostileArrivalConfigSchema.safeParse({
      firstArrivalSeconds: 45,
      replacementMinSeconds: 60,
      replacementMaxSeconds: 45,
      roster: [{ type: "scout", weight: 1 }],
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success)
      expect(invalid.error.issues.map((issue) => issue.path)).toEqual([
        ["replacementMaxSeconds"],
      ]);
    for (const roster of [
      [],
      [{ type: "unknown", weight: 1 }],
      [{ type: "scout", weight: 0 }],
      [{ type: "scout", weight: Infinity }],
      [
        { type: "scout", weight: Number.MAX_VALUE },
        { type: "scout", weight: Number.MAX_VALUE },
      ],
    ])
      expect(
        HostileArrivalConfigSchema.safeParse({
          ...RANKED_08_HOSTILE_ARRIVALS,
          roster,
        }).success,
      ).toBe(false);
  });

  it("selects reproducible types independently by seed and arrival index", () => {
    const types = Array.from({ length: 1000 }, (_, i) =>
      playgroundHostileType(2026, i),
    );
    expect(types).toEqual(
      Array.from({ length: 1000 }, (_, i) => playgroundHostileType(2026, i)),
    );
    expect(types).not.toEqual(
      Array.from({ length: 1000 }, (_, i) => playgroundHostileType(2027, i)),
    );
    expect(types).toEqual(
      Array.from({ length: 1000 }, (_, i) =>
        selectHostileType(RANKED_08_HOSTILE_ARRIVALS, 2026, i),
      ),
    );
    expect(types).toEqual(
      Array.from({ length: 1000 }, (_, i) =>
        selectHostileType(PLAYGROUND_HOSTILE_ARRIVALS, 2026, i),
      ),
    );
    expect(
      Array.from({ length: 1000 }, (_, i) =>
        selectHostileType(RANKED_HOSTILE_ARRIVALS, 2026, i),
      ).every((type) => type === "scout"),
    ).toBe(true);
    const scouts = types.filter((type) => type === "scout").length;
    expect(scouts).toBeGreaterThan(400);
    expect(scouts).toBeLessThan(600);
  });
});
