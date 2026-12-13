import type { Page } from "@playwright/test";

// Resolve from this helper. Production code runs in the page through the dev
// server; the test runner never imports it.
const loadoutUrl = `/@fs${new URL("../../packages/mode-a/src/lib/schemas/loadout.ts", import.meta.url).pathname}`;

/**
 * The power capacity production gives a ship in a stored fitting, computed in
 * the page by `buildStats`. A fresh device stores `starterLoadout` for the
 * Wasp and `defaultLoadout` for every other ship; `hull` overrides hull slots.
 */
export async function fittedStats(
  page: Page,
  chassis: string,
  hull: Record<number, string> = {},
) {
  return page.evaluate(
    async ({ chassis, hull, url }) => {
      const { buildStats, defaultLoadout, starterLoadout } = await import(url);
      const loadout =
        chassis === "wasp" ? starterLoadout(chassis) : defaultLoadout(chassis);
      for (const [slot, part] of Object.entries(hull))
        loadout.hull[Number(slot)] = part;
      const stats = buildStats(loadout);
      return {
        capacity: stats.capacity as number,
        endurance: stats.endurance as number,
      };
    },
    { chassis, hull, url: loadoutUrl },
  );
}

export async function fittedCapacity(
  page: Page,
  chassis: string,
  hull: Record<number, string> = {},
) {
  return (await fittedStats(page, chassis, hull)).capacity;
}
