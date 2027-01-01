import { describe, expect, it } from "vitest";
import { liveShipBody, type SalvageBody } from "./salvage";
import { defaultLoadout, type Loadout } from "./schemas/loadout";
import { gameSettings, Simulation, stockSettings } from "./simulation";

const still = { leftThruster: false, rightThruster: false, fire: false };

describe("run-local weapons choice", () => {
  it("toggles in Practice, ignores commands in an emergency, and resets on retry", () => {
    const loadout = defaultLoadout("wasp");
    loadout.hull[0] = "plasma-rifle";
    const settings = { ...stockSettings("wasp"), mode: "practice", loadout };
    const sim = new Simulation(settings);
    expect(sim.toggleWeapons()).toBe(false);
    sim.start();
    expect(sim.weaponsChoice).toBe("auto");
    expect(sim.toggleWeapons()).toBe(true);
    sim.state.resources.power = 10;
    expect(sim.weaponsEnergyEmergency).toBe(true);
    expect(sim.toggleWeapons()).toBe(false);
    sim.state.resources.power = 11;
    expect(sim.weaponsEnergyEmergency).toBe(false);
    expect(sim.weaponsChoice).toBe("off");
    expect(sim.toggleWeapons()).toBe(true);
    expect(sim.toggleWeapons()).toBe(true);
    expect(sim.weaponsChoice).toBe("off");
    const retry = new Simulation(settings);
    retry.start();
    expect(retry.weaponsChoice).toBe("auto");
  });

  it.each(["On", "Off"] as const)(
    "allows Survival weapons commands on approach with Playground %s",
    (experimental) => {
      const sim = new Simulation({
        ...gameSettings("wasp"),
        arrival: true,
        experimental,
      });
      sim.start();
      expect(sim.toggleWeapons()).toBe(true);
      expect(sim.weaponsChoice).toBe("off");
      expect(sim.toggleWeapons()).toBe(true);
      expect(sim.weaponsChoice).toBe("auto");
    },
  );

  it.each<[Loadout["hull"], number]>([
    [["plasma-rifle", null, "battery"], 10.001],
    [["ion-point-defence", null, "battery"], 10.1],
    [["plasma-rifle", "light-ion-cannon", "battery"], 10.001],
    [["rail", null, "battery"], 10],
  ])("derives emergency from the next debit for %j", (hull, funded) => {
    const loadout = defaultLoadout("corvette-mk1");
    loadout.hull = [...hull, null];
    const sim = new Simulation({
      ...stockSettings("corvette-mk1"),
      mode: "practice",
      loadout,
    });
    sim.start();
    sim.state.resources.power = 10;
    expect(sim.weaponsEnergyEmergency).toBe(hull[0] !== "rail");
    sim.state.resources.power = funded;
    expect(sim.weaponsEnergyEmergency).toBe(false);
  });

  it("checks a fully charged rifle's release even when Off or not ready", () => {
    const loadout = defaultLoadout("wasp");
    loadout.hull = ["plasma-rifle", null];
    const sim = new Simulation({
      ...stockSettings("wasp"),
      mode: "derelicts",
      loadout,
    });
    sim.start();
    const rifle = sim.salvage?.weapons[0];
    if (!rifle?.plasma) throw new Error("Missing rifle");
    rifle.plasma.phase = "charging";
    rifle.plasma.charge = 1;
    rifle.readyAt = Infinity;
    expect(sim.toggleWeapons()).toBe(true);
    sim.state.resources.power = 13.499;
    expect(sim.weaponsEnergyEmergency).toBe(true);
    expect(sim.toggleWeapons()).toBe(false);
    sim.state.resources.power = 13.5;
    expect(sim.weaponsEnergyEmergency).toBe(false);
    expect(sim.toggleWeapons()).toBe(true);
    sim.state.resources.power = 10.001;
    for (const phase of ["firing", "venting"] as const) {
      rifle.plasma.phase = phase;
      expect(sim.weaponsEnergyEmergency).toBe(false);
    }
    sim.state.resources.power = 10;
    expect(sim.weaponsEnergyEmergency).toBe(true);
  });

  it.each(["ion-point-defence", "laser"] as const)(
    "fires on the first Derelicts approach tick and keeps the %s target while crossing in Off",
    (kind) => {
      const loadout = defaultLoadout("wasp");
      loadout.hull = [kind, "light-ion-cannon"];
      const sim = new Simulation({
        ...stockSettings("wasp"),
        mode: "derelicts",
        arrival: true,
        loadout,
      });
      const combat = sim.salvage;
      if (!combat) throw new Error("Missing salvage system");
      sim.star.pos.set(10000, 10000);
      sim.planets.splice(0);
      combat.nextPass = Infinity;
      sim.ship.vel.set(0, 0);
      sim.ship.rotation = Math.PI;
      sim.ship.pos.set(2140, 540);
      const target: SalvageBody = {
        ...liveShipBody(1, sim.ship, 10000, () => {}),
        kind: "wreck",
        x: 2070,
        previousX: 2070,
        radius: 20,
      };
      combat.bodies.push(target);
      sim.start();
      sim.step(still);
      expect(combat.ionDischarges).toBeGreaterThan(0);
      expect(sim.toggleWeapons()).toBe(true);
      sim.ship.pos.set(2070, 540);
      target.x = 2000;
      target.previousX = 2000;
      for (const weapon of combat.weapons) weapon.readyAt = 0;
      const spent = combat.energySpent;
      for (let i = 0; i < 40; i++) sim.step(still);
      expect(combat.energySpent).toBe(spent);
      expect(combat.weapons.map((weapon) => weapon.readyAt)).toEqual([0, 0]);
      expect(
        combat.weapons.find((weapon) => weapon.kind === kind)?.target,
      ).toBe(target.id);
      const turretShots = () =>
        kind === "laser" ? combat.laserPulses : combat.pointDefenceDischarges;
      const before = turretShots();
      const cannonShots = combat.ionDischarges;
      expect(sim.toggleWeapons()).toBe(true);
      sim.step(still);
      expect(turretShots()).toBeGreaterThan(before);
      expect(combat.ionDischarges).toBeGreaterThan(cannonShots);
    },
  );
});
