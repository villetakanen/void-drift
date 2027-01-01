import {
  defaultBuildStore,
  defaultLoadout,
  isScoredEligible,
  LoadoutSchema,
  starterLoadout,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import {
  fittingFor,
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
  it("migrates a missing Bug and preserves its fitting and Playground across reloads", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const { bug: _, ...old } = defaultBuildStore();
    storage.setItem("void-drift-builds-v3", JSON.stringify(old));
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.bug).toEqual(defaultLoadout("bug"));
    setExperimentalSetting("On");
    setActiveChassis("bug");
    saveFitting({ ...defaultLoadout("bug"), hull: ["battery"] });
    resetShipSetupForTests();
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("bug");
    expect(shipSetup.get().builds.bug.hull).toEqual(["battery"]);
    expect(shipSetup.get().experimental).toBe("On");
  });

  it("keeps the parsed fitting independent of the caller's object", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const fitting = defaultLoadout("scout");
    saveFitting(fitting);
    fitting.hull[0] = "battery";
    expect(shipSetup.get().builds.scout.hull[0]).toBeNull();
  });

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
        corvette: {
          version: 2,
          chassis: "corvette",
          side: "ion",
          aft: [null, null, null],
          hull: [null, null, null],
          stabilizers: true,
          linkedEngines: false,
        },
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

  it("falls back from a saved Corvette to the saved Wasp without transferring its fitting", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const builds = defaultBuildStore();
    builds.wasp.hull[0] = "laser";
    storage.setItem(
      "void-drift-builds-v3",
      JSON.stringify({
        ...builds,
        corvette: {
          version: 2,
          chassis: "corvette",
          side: "ion",
          aft: ["ion", null, null],
          hull: ["battery", null, null],
          stabilizers: false,
          linkedEngines: true,
        },
        activeChassis: "corvette",
      }),
    );
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("wasp");
    expect(shipSetup.get().builds.wasp).toEqual(builds.wasp);
    expect(shipSetup.get().builds["corvette-mk1"]).toEqual(
      defaultLoadout("corvette-mk1"),
    );
  });

  it("recovers each corrupt value independently and retains valid fittings", () => {
    const validFighter = defaultLoadout("fighter-mk2");
    validFighter.hull[0] = "laser";
    const recovered = recoverShipSetup({
      activeChassis: "not-a-ship",
      wasp: { broken: true },
      "fighter-mk2": validFighter,
    });
    expect(recovered.recovered).toBe(true);
    expect(recovered.setup.builds.activeChassis).toBe("wasp");
    expect(recovered.setup.builds.wasp).toEqual(starterLoadout("wasp"));
    expect(recovered.setup.builds["fighter-mk2"]).toEqual(validFighter);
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
        activeChassis: "fighter-mk2",
      }),
    );
    storage.setItem("void-drift:experimental", "broken");
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
    expect(shipSetup.get().builds.wasp).toEqual(wasp);
    expect(shipSetup.get().experimental).toBe("Off");
  });

  it("preserves an unsanctioned Mk.2 fitting when turning Playground off and reloading", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    initializeShipSetup(storage);
    setExperimentalSetting("On");
    setActiveChassis("fighter-mk2");
    const fitted = LoadoutSchema.parse({
      ...fittingFor(shipSetup.get().builds, "fighter-mk2"),
      hull: ["rail", null],
      stabilizers: false,
      linkedEngines: true,
    });
    saveFitting(fitted);
    setExperimentalSetting("Off");
    resetShipSetupForTests();
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
    expect(fittingFor(shipSetup.get().builds, "fighter-mk2")).toEqual(fitted);
    expect(isScoredEligible(fitted)).toBe(false);
  });

  it("restores a chassis fitting on ordinary selection", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const fighter = fittingFor(shipSetup.get().builds, "fighter-mk2");
    setActiveChassis("fighter-mk2");
    setActiveChassis("scout");
    saveFitting(
      LoadoutSchema.parse({
        ...shipSetup.get().builds.scout,
        linkedEngines: true,
      }),
    );
    setActiveChassis("fighter-mk2");
    expect(fittingFor(shipSetup.get().builds, "fighter-mk2")).toEqual(fighter);
  });

  it("leaves another active chassis and saved Fighter fittings alone", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const before = shipSetup.get().builds;
    setExperimentalSetting("On");
    setExperimentalSetting("Off");
    expect(shipSetup.get().builds).toEqual(before);
  });

  it("imports on startup and writes no unrelated fitting", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    const builds = {
      ...defaultBuildStore(),
      activeChassis: "fighter-mk2" as const,
    };
    builds.fighter.hull[0] = "laser";
    builds["fighter-mk2"].hull[0] = "rail";
    builds.scout.stabilizers = true;
    storage.setItem("void-drift-builds-v3", JSON.stringify(builds));
    storage.setItem("void-drift:experimental", "Off");
    const writes: string[] = [];
    const tracked = {
      getItem: storage.getItem.bind(storage),
      setItem(key: string, value: string) {
        if (key === "void-drift-builds-v3") writes.push(value);
        storage.setItem(key, value);
      },
    };
    expect(
      initializeShipSetup(
        tracked,
        "?v=1&ship=scout&parts=ion,-,battery&playground=on",
      ),
    ).toBe("valid");
    expect(writes).toHaveLength(1);
    expect(shipSetup.get().builds).not.toHaveProperty("fighter");
    expect(shipSetup.get().builds["fighter-mk2"]).toEqual(
      builds["fighter-mk2"],
    );
    expect(shipSetup.get().builds.scout.stabilizers).toBe(true);
    expect(shipSetup.get().builds.scout.aft[0]).toBe("battery");
    expect(shipSetup.get().experimental).toBe("On");
    resetShipSetupForTests();
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("scout");
    expect(shipSetup.get().builds.scout.aft[0]).toBe("battery");
  });

  it("handles malformed and already-initialized imports without enabling Playground", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    const before = shipSetup.get();
    expect(initializeShipSetup(undefined, "?v=1&playground=on")).toBe(
      "malformed",
    );
    expect(shipSetup.get()).toEqual(before);
    expect(
      initializeShipSetup(undefined, "?v=1&ship=wasp&parts=fusion,-,-"),
    ).toBe("valid");
    expect(shipSetup.get().experimental).toBe("Off");
    expect(shipSetup.get().builds.wasp.side).toBe("fusion");
  });

  it("imports the offered Fighter with its own settings when storage cannot be written", () => {
    resetShipSetupForTests();
    const builds = defaultBuildStore();
    builds["fighter-mk2"].stabilizers = true;
    const storage = {
      getItem(key: string) {
        return key === "void-drift-builds-v3" ? JSON.stringify(builds) : "Off";
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(
      initializeShipSetup(
        storage,
        "?v=1&ship=fighter-mk2&parts=ion,battery,-,-,-&playground=on",
      ),
    ).toBe("valid");
    expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
    expect(shipSetup.get().builds["fighter-mk2"].stabilizers).toBe(true);
    expect(shipSetupStatus.get().persistent).toBe(false);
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
      activeChassis: "fighter-mk2" as const,
    };
    const storage = {
      getItem(key: string) {
        if (key === "void-drift:experimental") throw new Error("blocked key");
        return JSON.stringify(savedBuilds);
      },
      setItem() {},
    };
    initializeShipSetup(storage);
    expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
    expect(shipSetup.get().experimental).toBe("Off");
    expect(shipSetupStatus.get().persistent).toBe(false);
  });
});
