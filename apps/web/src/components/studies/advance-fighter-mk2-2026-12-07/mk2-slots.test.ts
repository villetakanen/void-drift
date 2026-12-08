import {
  buildMounts,
  type FlightLoadout,
  starterLoadout,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { mk2EngineMounts, mk2EnginePlumes } from "./mk2-experiment";
import {
  AFT_PARTS,
  FIGHTER_SLOTS,
  HULL_PARTS,
  mk2Mounts,
  SELECTED_SLOTS,
} from "./mk2-slots";

describe("Mk.2 slot placement", () => {
  it("builds the game's Fighter mounts at the defaults", () => {
    const game = buildMounts(starterLoadout("fighter") as FlightLoadout);
    const ours = mk2Mounts(FIGHTER_SLOTS);
    expect(ours).toHaveLength(game.length);
    for (const want of game) {
      const got = ours.find((m) => m.key === want.key);
      expect(got, want.key).toBeDefined();
      expect(got?.x, want.key).toBeCloseTo(want.x);
      expect(got?.y, want.key).toBeCloseTo(want.y);
      expect(got?.angle, want.key).toBeCloseTo(want.angle);
      expect(got?.part, want.key).toBe(want.part);
      expect(got?.group, want.key).toBe(want.group);
      expect(got?.type, want.key).toBe(want.type);
      expect(got?.underHull ?? want.group === "side", want.key).toBe(
        want.underHull ?? want.group === "side",
      );
    }
  });
  it("keeps the selected side engines at the Fighter's angle", () => {
    expect(SELECTED_SLOTS.sideAngle).toBe(FIGHTER_SLOTS.sideAngle);
  });
  it("mirrors each pair about the centreline", () => {
    const m = mk2Mounts({ ...FIGHTER_SLOTS, sideY: 12, hullY: 9, aftY: 7 });
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
    ]) {
      expect(m[a].y).toBe(-m[b].y);
      expect(m[a].x).toBe(m[b].x);
    }
    expect(m[0].angle).toBe(-m[1].angle);
  });
  it("offers empty first and no engine in the hull mounts", () => {
    expect(AFT_PARTS[0].id).toBe("");
    expect(HULL_PARTS[0].id).toBe("");
    expect(HULL_PARTS.map((p) => p.id)).toContain("battery");
    expect(HULL_PARTS.map((p) => p.id)).not.toContain("ion");
  });
  it("places the Flight scene's engines and nozzles at the selected slots", () => {
    for (const aft of [false, true]) {
      const mounts = mk2EngineMounts({ pairs: 1, aft });
      const plumes = mk2EnginePlumes({ pairs: 1, aft });
      expect(mounts.map((m) => m.key)).toEqual(
        aft ? ["left", "right", "aft-0", "aft-1"] : ["left", "right"],
      );
      expect(plumes).toHaveLength(mounts.length);
      const [left, right] = mounts;
      expect(left.x).toBe(SELECTED_SLOTS.sideX);
      expect(left.y).toBe(-SELECTED_SLOTS.sideY);
      expect(right.y).toBe(SELECTED_SLOTS.sideY);
      expect(left.angle).toBeCloseTo(
        (SELECTED_SLOTS.sideAngle * Math.PI) / 180,
      );
      if (aft) {
        expect(mounts[2].x).toBe(SELECTED_SLOTS.aftX);
        expect(mounts[3].y).toBe(SELECTED_SLOTS.aftY);
      }
      // Each nozzle sits on its engine's axis through the mount.
      for (const [i, plume] of plumes.entries()) {
        expect(plume.angle).toBe(mounts[i].angle);
        const dx = plume.x / 0.65 - mounts[i].x;
        const dy = plume.y / 0.65 - mounts[i].y;
        expect(
          dx * Math.sin(mounts[i].angle) - dy * Math.cos(mounts[i].angle),
        ).toBeCloseTo(0, 6);
      }
    }
  });
});
