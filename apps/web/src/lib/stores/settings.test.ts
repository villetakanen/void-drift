import { DEFAULT_SETTINGS, SettingsSchema } from "@void-drift/mode-a";
import { afterEach, expect, it, vi } from "vitest";
import { decodeSettings, settings } from "./settings";

afterEach(() => {
  vi.unstubAllGlobals();
  settings.set({ ...DEFAULT_SETTINGS });
});

it("preserves legacy choices while adding new defaults", () => {
  expect(decodeSettings('{"invertControls":false}')).toEqual({
    ...DEFAULT_SETTINGS,
    invertControls: false,
  });
  const legacy = { invertControls: false, speedCamera: true, combatHud: false };
  expect(decodeSettings(JSON.stringify(legacy))).toEqual({
    ...legacy,
    sound: false,
  });
  expect(decodeSettings('{"invertControls":false,"speedCamera":true}')).toEqual(
    {
      invertControls: false,
      speedCamera: true,
      combatHud: true,
      sound: false,
    },
  );
});

it("defaults sound off in the schema and rejects invalid stored settings", () => {
  expect(SettingsSchema.parse({ invertControls: false }).sound).toBe(false);
  for (const value of [
    null,
    "{",
    '{"invertControls":false,"speedCamera":"yes"}',
    '{"sound":"on"}',
  ]) {
    expect(decodeSettings(value)).toEqual(DEFAULT_SETTINGS);
  }
});

it("round-trips both sound choices with every combination of existing preferences", () => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", { setItem });
  for (const invertControls of [false, true]) {
    for (const speedCamera of [false, true]) {
      for (const combatHud of [false, true]) {
        for (const sound of [false, true]) {
          const choice = { invertControls, speedCamera, combatHud, sound };
          settings.set(choice);
          expect(settings.get()).toEqual(choice);
          expect(setItem.mock.lastCall?.[0]).toBe("void-drift:settings");
          expect(decodeSettings(setItem.mock.lastCall?.[1])).toEqual(choice);
        }
      }
    }
  }
});

it("keeps changes in memory when storage is unavailable", () => {
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw new Error("storage denied");
    },
  });
  const choice = { ...DEFAULT_SETTINGS, sound: true };
  expect(() => settings.set(choice)).not.toThrow();
  expect(settings.get()).toEqual(choice);
});
