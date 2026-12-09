import {
  defaultBuildStore,
  defaultLoadout,
  isScoredEligible,
  LoadoutSchema,
  starterLoadout,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  initializeShipSetup,
  recoverShipSetup,
  resetShipSetupForTests,
  saveFitting,
  setActiveChassis,
  setExperimentalSetting,
  shipSetup,
  shipSetupStatus,
} from "./ship-setup";

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("shared ship setup persistence", () => {
  it("migrates v3 fittings, defaults the active ship, and stores Experimental separately", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const wasp = starterLoadout("wasp");
    wasp.hull[0] = "laser";
    storage.setItem(
      "void-drift-builds-v3",
      JSON.stringify({
        wasp,
        scout: defaultLoadout("scout"),
        fighter: defaultLoadout("fighter"),
        corvette: defaultLoadout("corvette"),
      }),
    );

    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("wasp");
    expect(shipSetup.get().builds.wasp).toEqual(wasp);
    expect(shipSetup.get().experimental).toBe("Off");
    expect(
      JSON.parse(storage.getItem("void-drift-builds-v3") ?? "null")
        .activeChassis,
    ).toBe("wasp");

    setActiveChassis("scout");
    setExperimentalSetting("On");
    expect(storage.getItem("void-drift:experimental")).toBe("On");
    expect(
      JSON.parse(storage.getItem("void-drift-builds-v3") ?? "null")
        .activeChassis,
    ).toBe("scout");
  });

  it("recovers each corrupt value independently and retains valid fittings", () => {
    const validFighter = defaultLoadout("fighter");
    validFighter.hull[0] = "laser";
    const recovered = recoverShipSetup({
      activeChassis: "not-a-ship",
      wasp: { broken: true },
      fighter: validFighter,
    });
    expect(recovered.recovered).toBe(true);
    expect(recovered.setup.builds.activeChassis).toBe("wasp");
    expect(recovered.setup.builds.wasp).toEqual(starterLoadout("wasp"));
    expect(recovered.setup.builds.fighter).toEqual(validFighter);
    expect(recovered.setup.builds.scout).toEqual(defaultBuildStore().scout);
  });

  it("recovers an invalid Experimental setting without losing saved builds", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const wasp = starterLoadout("wasp");
    storage.setItem(
      "void-drift-builds-v3",
      JSON.stringify({
        ...defaultBuildStore(),
        wasp,
        activeChassis: "fighter",
      }),
    );
    storage.setItem("void-drift:experimental", "broken");
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter");
    expect(shipSetup.get().builds.wasp).toEqual(wasp);
    expect(shipSetup.get().experimental).toBe("Off");
  });

  it("carries the active Fighter fitting through refits, swaps and reload", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    initializeShipSetup(storage);
    setActiveChassis("fighter");
    const mk1 = LoadoutSchema.parse({
      ...shipSetup.get().builds.fighter,
      hull: ["plasma-rifle", null],
      stabilizers: true,
    });
    saveFitting(mk1);
    setExperimentalSetting("On");
    expect(shipSetup.get().builds["fighter-mk2"]).toEqual({
      ...mk1,
      chassis: "fighter-mk2",
    });
    const mk2 = LoadoutSchema.parse({
      ...shipSetup.get().builds["fighter-mk2"],
      hull: ["laser", null],
      stabilizers: false,
      linkedEngines: true,
    });
    saveFitting(mk2);
    setExperimentalSetting("Off");
    expect(shipSetup.get().builds.fighter).toEqual({
      ...mk2,
      chassis: "fighter",
    });
    resetShipSetupForTests();
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter");
    expect(shipSetup.get().builds.fighter).toEqual({
      ...mk2,
      chassis: "fighter",
    });
  });

  it("normalizes an inconsistent saved Fighter using its active fitting", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const mk2 = LoadoutSchema.parse({
      ...defaultLoadout("fighter-mk2"),
      hull: ["rail", null],
    });
    storage.setItem(
      "void-drift-builds-v3",
      JSON.stringify({
        ...defaultBuildStore(),
        "fighter-mk2": mk2,
        activeChassis: "fighter-mk2",
      }),
    );
    storage.setItem("void-drift:experimental", "Off");
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter");
    expect(shipSetup.get().builds.fighter).toEqual({
      ...mk2,
      chassis: "fighter",
    });
    expect(isScoredEligible(shipSetup.get().builds.fighter)).toBe(false);
    expect(
      JSON.parse(storage.getItem("void-drift-builds-v3") ?? "null").fighter,
    ).toEqual(shipSetup.get().builds.fighter);
  });

  it("keeps an unsanctioned fitting on a live swap and blocks scored eligibility", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    setExperimentalSetting("On");
    setActiveChassis("fighter-mk2");
    const fitted = LoadoutSchema.parse({
      ...shipSetup.get().builds["fighter-mk2"],
      hull: ["rail", null],
    });
    saveFitting(fitted);
    setExperimentalSetting("Off");
    expect(shipSetup.get().builds.fighter.hull[0]).toBe("rail");
    expect(isScoredEligible(shipSetup.get().builds.fighter)).toBe(false);
  });

  it("restores a chassis fitting on ordinary selection", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const fighter = shipSetup.get().builds.fighter;
    setActiveChassis("fighter");
    setActiveChassis("scout");
    saveFitting(
      LoadoutSchema.parse({
        ...shipSetup.get().builds.scout,
        linkedEngines: true,
      }),
    );
    setActiveChassis("fighter");
    expect(shipSetup.get().builds.fighter).toEqual(fighter);
  });

  it("leaves another active chassis and saved Fighter fittings alone", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const before = shipSetup.get().builds;
    setExperimentalSetting("On");
    setExperimentalSetting("Off");
    expect(shipSetup.get().builds).toEqual(before);
  });

  it("keeps the game usable in memory when browser storage is unavailable", () => {
    resetShipSetupForTests();
    initializeShipSetup({
      getItem() {
        throw new Error("blocked");
      },
      setItem() {},
    });
    expect(shipSetupStatus.get().persistent).toBe(false);
    setActiveChassis("scout");
    expect(shipSetup.get().builds.activeChassis).toBe("scout");
  });

  it("keeps readable fittings when only the Experimental setting cannot be read", () => {
    resetShipSetupForTests();
    const savedBuilds = {
      ...defaultBuildStore(),
      activeChassis: "fighter" as const,
    };
    const storage = {
      getItem(key: string) {
        if (key === "void-drift:experimental") throw new Error("blocked key");
        return JSON.stringify(savedBuilds);
      },
      setItem() {},
    };
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter");
    expect(shipSetup.get().experimental).toBe("Off");
    expect(shipSetupStatus.get().persistent).toBe(false);
  });
});
