import { Vec2 } from "@void-drift/core";
import {
  AHK_LOADOUT,
  AHK_STABILIZERS,
  defaultLoadout,
  type FlightLoadout,
  type Loadout,
  LoadoutSchema,
  stabilizerMount,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  BURN_IDS,
  calculate,
  DT,
  inputAt,
  TOTAL_TICKS,
} from "../../../lib/instrument";
import {
  chassisSide,
  FIGHTER_INERTIA_PER_MASS,
  FIGHTER_OUTLET,
  flyFitting,
  mk2Stepper,
  type Outlet,
  outletGeometry,
  sideLever,
  slotsSide,
} from "./mk2-flight";
import { SELECTED_SLOTS } from "./mk2-slots";

// The study model must agree with the game where the game can fly the same
// thing: the Fighter with its one pair, and the A/H-K Mk.1 with its two.
function fighter(aft: "ion" | null): Loadout {
  return LoadoutSchema.parse({
    ...defaultLoadout("fighter"),
    aft: [aft, aft],
  });
}
function expectSame(loadout: FlightLoadout, outlets: Outlet[], ipm: number) {
  for (const burn of BURN_IDS) {
    const game = // The instrument types its vehicles as player loadouts; the A/H-K Mk.1 flies
      // through the same function.
      calculate({ label: "game", loadout: loadout as Loadout }, burn);
    const study = flyFitting(
      { loadout, side: chassisSide(loadout), outlets, inertiaPerMass: ipm },
      burn,
    );
    expect(study).toHaveLength(game.length);
    for (const [i, s] of study.entries()) {
      expect(Math.abs(s.x - game[i].x)).toBeLessThan(1e-9);
      expect(Math.abs(s.y - game[i].y)).toBeLessThan(1e-9);
      expect(Math.abs(s.vx - game[i].vx)).toBeLessThan(1e-9);
      expect(Math.abs(s.vy - game[i].vy)).toBeLessThan(1e-9);
      expect(Math.abs(s.spin - game[i].spin)).toBeLessThan(1e-9);
      expect(Math.abs(s.heading - game[i].heading)).toBeLessThan(1e-9);
    }
  }
}

describe("Mk.2 study flight model", () => {
  it("the Fighter's outlet has the game's force and lever", () => {
    const m = stabilizerMount("fighter");
    const g = outletGeometry(FIGHTER_OUTLET);
    expect(g.fx).toBeCloseTo(m.fx, 12);
    expect(g.fy).toBeCloseTo(m.fy, 12);
    expect(g.lever).toBeCloseTo(m.lever, 12);
    expect(FIGHTER_INERTIA_PER_MASS).toBeCloseTo(m.inertiaPerMass, 9);
  });
  for (const [name, aft] of [
    ["side engines only", null],
    ["side and aft engines", "ion"],
  ] as const)
    it(`matches the game for a Fighter with ${name}`, () =>
      expectSame(fighter(aft), [FIGHTER_OUTLET], FIGHTER_INERTIA_PER_MASS));
  it("matches the game for the A/H-K Mk.1's two pairs acting together", () => {
    const m = stabilizerMount("ahk-mk1");
    const toOutlet = (p: { x: number; y: number }): Outlet => ({
      ...p,
      angle: 68,
    });
    expectSame(
      AHK_LOADOUT,
      [toOutlet(AHK_STABILIZERS.front), toOutlet(AHK_STABILIZERS.rear)],
      m.inertiaPerMass,
    );
  });
  it("the selected side engines have a shorter turning lever than the Fighter's", () => {
    const fighterLever = sideLever(chassisSide(fighter(null) as FlightLoadout));
    const selected = sideLever(slotsSide(SELECTED_SLOTS));
    expect(selected).toBeLessThan(fighterLever);
    // Out 10.075 at x -8.775 against out 9.75 at x -7.8: the engine sits further
    // aft, and aft of the origin the sine term takes more away than the longer
    // arm adds.
    const a = (26 * Math.PI) / 180;
    expect(selected).toBeCloseTo(
      Math.cos(a) * 10.075 + Math.sin(a) * -8.775,
      6,
    );
  });
  it("the Mk.2 tracks turn differently from the same fitting on the Fighter's mounts", () => {
    const loadout = fighter(null) as FlightLoadout;
    const base = {
      loadout,
      outlets: [],
      inertiaPerMass: FIGHTER_INERTIA_PER_MASS,
    };
    const heading = (side: ReturnType<typeof chassisSide>) =>
      flyFitting({ ...base, side }, "turn").at(-1)?.heading ?? 0;
    expect(heading(slotsSide(SELECTED_SLOTS))).not.toBeCloseTo(
      heading(chassisSide(loadout)),
      3,
    );
  });
  it("the stepper driven tick by tick reproduces the flown samples", () => {
    const fitting = {
      loadout: fighter("ion"),
      side: chassisSide(fighter("ion") as FlightLoadout),
      outlets: [FIGHTER_OUTLET, { x: 35.5, y: 3.5, angle: 73 }],
      inertiaPerMass: FIGHTER_INERTIA_PER_MASS,
    };
    const burn = BURN_IDS[0];
    const flown = flyFitting(fitting, burn);
    const stepper = mk2Stepper(fitting);
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 16,
    };
    for (let tick = 0; tick < TOTAL_TICKS; tick++) {
      for (let sub = 0; sub < 4; sub++) {
        stepper.substep(ship, inputAt(burn, tick), DT / 4);
        ship.pos.x += (ship.vel.x * DT) / 4;
        ship.pos.y += (ship.vel.y * DT) / 4;
      }
      expect(ship.pos.x).toBeCloseTo(flown[tick + 1].x, 9);
      expect(ship.pos.y).toBeCloseTo(flown[tick + 1].y, 9);
      expect((ship.rotation * 180) / Math.PI).toBeCloseTo(
        flown[tick + 1].heading,
        9,
      );
    }
  });
});
