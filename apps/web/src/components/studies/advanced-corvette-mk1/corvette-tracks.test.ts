import {
  buildDrain,
  defaultLoadout,
  flightChassis,
  LoadoutSchema,
  PARTS,
  STABILIZER_ENERGY,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  BURN_IDS,
  DT,
  inputAt,
  TOTAL_TICKS,
  TRACK_COLORS,
} from "../../../lib/instrument";
import { corvetteTracks } from "./corvette-tracks";

const loadout = (aft: boolean) =>
  LoadoutSchema.parse({
    ...defaultLoadout("fighter-mk2"),
    aft: aft ? ["ion", "ion"] : [null, null],
    linkedEngines: false,
  });
describe("Corvette motion tracks", () => {
  it("orders full burn tracks with all shared measures and independent Fighter references", () => {
    for (const burn of BURN_IDS) {
      const tracks = corvetteTracks(burn, 130, 3);
      expect(tracks.map((t) => t.label)).toEqual([
        "Fighter · side",
        "Fighter · side + aft",
        "Corvette · Light",
        "Corvette · Heavy",
      ]);
      expect(tracks.map((t) => t.color)).toEqual(TRACK_COLORS.slice(0, 4));
      for (const track of tracks) {
        expect(track.samples).toHaveLength(TOTAL_TICKS + 1);
        for (const key of [
          "speed",
          "acceleration",
          "turn",
          "collection",
          "consumption",
          "netPower",
          "batteryChange",
        ] as const) {
          expect(track.traces[key]).toHaveLength(TOTAL_TICKS + 1);
          expect(track.traces[key]?.every(Number.isFinite)).toBe(true);
        }
        expect(track.traces.batteryChange?.[0]).toBe(0);
      }
      const changed = corvetteTracks(burn, 200, 1);
      expect(changed.slice(0, 2)).toEqual(tracks.slice(0, 2));
      expect(changed[2].samples).not.toEqual(tracks[2].samples);
    }
  });
  it("matches production Fighter drain and counts Corvette engines and each stabilizer", () => {
    const tracks = corvetteTracks("turn", 130, 3);
    for (const index of [1, 361, 481, 541]) {
      const input = inputAt("turn", index - 1);
      for (const i of [0, 1]) {
        const spin = (tracks[i].samples[index].spin * Math.PI) / 180;
        expect(tracks[i].traces.consumption?.[index]).toBeCloseTo(
          buildDrain(
            loadout(i === 1),
            {
              leftThruster: input.left,
              rightThruster: input.right,
              fire: false,
            },
            spin,
            DT / 4,
          ),
        );
      }
    }
    const life = flightChassis(loadout(false)).lifeSupportDrain;
    for (const i of [2, 3]) {
      const draw = PARTS[i === 2 ? "ion" : "heavy-ion"].draw;
      expect(tracks[i].traces.consumption?.[1]).toBeCloseTo(life + 4 * draw);
      expect(tracks[i].traces.consumption?.[361]).toBeCloseTo(
        life + 2 * draw + 3 * STABILIZER_ENERGY * PARTS.ion.draw,
      );
      expect(tracks[i].traces.consumption?.[481]).toBeGreaterThan(life);
      expect(tracks[i].traces.batteryChange?.[361]).toBeCloseTo(
        (tracks[i].traces.batteryChange?.[360] ?? NaN) -
          (tracks[i].traces.consumption?.[361] ?? NaN) * DT,
      );
    }
  });
  it("rejects out-of-range controls", () => {
    for (const [mass, pairs] of [
      [49, 2],
      [251, 2],
      [NaN, 2],
      [130, 0],
      [130, 4],
      [130, 1.5],
    ])
      expect(() => corvetteTracks("course", mass, pairs)).toThrow();
  });
});
