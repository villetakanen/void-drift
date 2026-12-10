import {
  applyBuildLink,
  type ExperimentalSetting,
  ExperimentalSettingSchema,
  type Loadout,
  LoadoutSchema,
  PLAYER_ROSTER,
  parseBuildLink,
  type ShipProfileId,
} from "@void-drift/mode-a";
import { atom } from "nanostores";

const STORAGE_KEY = "void-drift-builds-v3";
const EXPERIMENTAL_STORAGE_KEY = "void-drift:experimental";
type BuildStore = ReturnType<typeof PLAYER_ROSTER.defaultBuildStore> & {
  fighter?: Loadout;
};

export type ShipSetup = {
  builds: BuildStore;
  experimental: ExperimentalSetting;
};
export type ShipSetupStatus = {
  ready: boolean;
  persistent: boolean;
  message: string;
};

function defaultSetup(): ShipSetup {
  return { builds: PLAYER_ROSTER.defaultBuildStore(), experimental: "Off" };
}

/** Retrieve a fitting guaranteed by the selected roster and store invariant. */
export function fittingFor(builds: BuildStore, id: ShipProfileId): Loadout {
  const fitting = builds[id];
  if (!fitting || fitting.chassis !== id)
    throw new Error(`Missing fitting for ${id}`);
  return fitting;
}

/** Shared web owner for ship fittings, the active chassis, and the player setting. */
export const shipSetup = atom<ShipSetup>(defaultSetup());
export const shipSetupStatus = atom<ShipSetupStatus>({
  ready: false,
  persistent: true,
  message: "Loading saved ships",
});

type StorageLike = Pick<Storage, "getItem" | "setItem">;
let activeStorage: StorageLike | undefined;
let initialized = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse each saved value independently so one damaged fitting cannot erase another. */
export function recoverShipSetup(value: unknown): {
  setup: ShipSetup;
  recovered: boolean;
} {
  const defaults = defaultSetup().builds;
  const source = isRecord(value) ? value : {};
  let recovered = !isRecord(value);
  const fittings: BuildStore = { ...defaults };
  let validFittings = 0;

  for (const id of PLAYER_ROSTER.ids) {
    const candidate = source[id];
    const parsed = PLAYER_ROSTER.PlayerLoadoutSchema.safeParse(candidate);
    if (parsed.success && parsed.data.chassis === id) {
      fittings[id] = parsed.data;
      validFittings++;
    } else {
      fittings[id] = fittingFor(defaults, id);
      if (candidate !== undefined) recovered = true;
    }
  }

  const active = PLAYER_ROSTER.PlayerIdSchema.safeParse(source.activeChassis);
  if (active.success) fittings.activeChassis = active.data;
  else {
    fittings.activeChassis = defaults.activeChassis;
    if (source.activeChassis !== undefined) recovered = true;
  }

  if (Object.keys(source).length > 0 && validFittings === 0) recovered = true;

  return {
    setup: {
      builds: fittings,
      experimental: "Off",
    },
    recovered,
  };
}

function persist(setup = shipSetup.get()) {
  if (!initialized || !activeStorage) return;
  try {
    const builds = PLAYER_ROSTER.BuildStoreSchema.parse(setup.builds);
    activeStorage.setItem(STORAGE_KEY, JSON.stringify(builds));
    activeStorage.setItem(EXPERIMENTAL_STORAGE_KEY, setup.experimental);
  } catch {
    activeStorage = undefined;
    shipSetupStatus.set({
      ready: true,
      persistent: false,
      message:
        "Storage is unavailable. Choices are kept until this page closes.",
    });
  }
}

function normalizeFighter(setup: ShipSetup): ShipSetup {
  if (PLAYER_ROSTER.release !== "shipped") return setup;
  const active = setup.builds.activeChassis;
  if (active !== "fighter" && active !== "fighter-mk2") return setup;
  const target = setup.experimental === "On" ? "fighter-mk2" : "fighter";
  if (active === target) return setup;
  const fitting = LoadoutSchema.parse({
    ...fittingFor(setup.builds, active),
    chassis: target,
  });
  return {
    ...setup,
    builds: { ...setup.builds, [target]: fitting, activeChassis: target },
  };
}

function setupFromQuery(setup: ShipSetup, query: string) {
  const result = parseBuildLink(
    query,
    setup.experimental === "On",
    PLAYER_ROSTER,
  );
  if (result.kind !== "valid")
    return { setup: normalizeFighter(setup), kind: result.kind };
  const { link } = result;
  return {
    kind: result.kind,
    setup: {
      experimental: link.playgroundOn ? ("On" as const) : ("Off" as const),
      builds: {
        ...setup.builds,
        [link.chassis]: applyBuildLink(
          link,
          fittingFor(setup.builds, link.chassis),
        ),
        activeChassis: link.chassis,
      },
    },
  };
}

/** Load once from browser storage, optionally importing a Hangar query before migration. */
export function initializeShipSetup(storage?: StorageLike, query = "") {
  if (initialized) {
    const result = parseBuildLink(
      query,
      shipSetup.get().experimental === "On",
      PLAYER_ROSTER,
    );
    if (result.kind === "valid") {
      shipSetup.set(setupFromQuery(shipSetup.get(), query).setup);
      persist();
    }
    return result.kind;
  }
  initialized = true;
  let target = storage;
  if (!target && typeof window !== "undefined") {
    try {
      target = window.localStorage;
    } catch {
      target = undefined;
    }
  }
  activeStorage = target;
  if (!target) {
    const result = setupFromQuery(defaultSetup(), query);
    shipSetup.set(result.setup);
    shipSetupStatus.set({
      ready: true,
      persistent: false,
      message:
        "Storage is unavailable. Choices are kept until this page closes.",
    });
    return result.kind;
  }

  try {
    let raw: string | null = null;
    let storedExperimental: string | null = null;
    let storageReadFailed = false;
    try {
      raw = target.getItem(STORAGE_KEY);
    } catch {
      storageReadFailed = true;
    }
    try {
      storedExperimental = target.getItem(EXPERIMENTAL_STORAGE_KEY);
    } catch {
      storageReadFailed = true;
    }
    let buildsValue: unknown;
    let buildJsonCorrupt = false;
    if (raw) {
      try {
        buildsValue = JSON.parse(raw);
      } catch {
        buildJsonCorrupt = true;
      }
    }
    const recovered = raw
      ? recoverShipSetup(buildJsonCorrupt ? undefined : buildsValue)
      : {
          setup: defaultSetup(),
          recovered: false,
        };
    const experimental =
      ExperimentalSettingSchema.safeParse(storedExperimental);
    const result = setupFromQuery(
      {
        ...recovered.setup,
        experimental: experimental.success ? experimental.data : "Off",
      },
      query,
    );
    const finalSetup = result.setup;
    const hadBadExperimental =
      storedExperimental !== null && !experimental.success;
    shipSetup.set(finalSetup);
    if (storageReadFailed) {
      activeStorage = undefined;
      shipSetupStatus.set({
        ready: true,
        persistent: false,
        message:
          "Some saved choices could not be read. Available choices are kept in memory until this page closes.",
      });
    } else if (recovered.recovered || buildJsonCorrupt || hadBadExperimental) {
      shipSetupStatus.set({
        ready: true,
        persistent: true,
        message: "Some saved choices could not be read and were restored.",
      });
    } else {
      shipSetupStatus.set({ ready: true, persistent: true, message: "" });
    }
    // Write the active-chassis field and normalized setting as the v3 migration.
    if (!storageReadFailed) persist(finalSetup);
    return result.kind;
  } catch {
    activeStorage = undefined;
    const result = setupFromQuery(defaultSetup(), query);
    shipSetup.set(result.setup);
    shipSetupStatus.set({
      ready: true,
      persistent: false,
      message:
        "Saved choices could not be read. Using starting ships in memory until this page closes.",
    });
    return result.kind;
  }
}

export function setActiveChassis(chassis: ShipProfileId) {
  if (!PLAYER_ROSTER.isMember(chassis)) return;
  shipSetup.set({
    ...shipSetup.get(),
    builds: { ...shipSetup.get().builds, activeChassis: chassis },
  });
  persist();
}

export function saveFitting(fitting: Loadout) {
  const parsed = PLAYER_ROSTER.PlayerLoadoutSchema.safeParse(fitting);
  if (!parsed.success) return;
  const current = shipSetup.get();
  shipSetup.set({
    ...current,
    builds: { ...current.builds, [parsed.data.chassis]: parsed.data },
  });
  persist();
}

export function setExperimentalSetting(setting: ExperimentalSetting) {
  const parsed = ExperimentalSettingSchema.parse(setting);
  shipSetup.set(normalizeFighter({ ...shipSetup.get(), experimental: parsed }));
  persist();
}

export function resetShipSetupForTests() {
  initialized = false;
  activeStorage = undefined;
  shipSetup.set(defaultSetup());
  shipSetupStatus.set({
    ready: false,
    persistent: true,
    message: "Loading saved ships",
  });
}
