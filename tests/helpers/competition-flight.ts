import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "@playwright/test";

// Resolve from this helper, not Playwright's project directory or process cwd.
const sourceUrl = (path: string) =>
  `/@fs${pathToFileURL(resolve(__dirname, "../../packages/mode-a/src", path)).pathname}`;

export type CompetitionChassis = "wasp" | "scout";

/** Predict a seeded arrival through the real production simulation. */
export async function competitionFlightResult(
  page: Page,
  chassis: CompetitionChassis,
  seed: number,
  experimental: "Off" | "On" = "Off",
) {
  return page.evaluate(
    async ({ chassis, seed, experimental, urls }) => {
      const { defaultLoadout, fittedParts, buildStats } = await import(
        urls.loadout
      );
      const { gameSettings, Simulation, stockSettings } = await import(
        urls.simulation
      );
      const { CHALLENGE } = await import(urls.highscore);
      const loadout =
        chassis === "wasp"
          ? gameSettings(chassis).loadout
          : defaultLoadout(chassis);
      if (!loadout) throw new Error("A ranked flight has a loadout.");
      if (chassis === "scout") loadout.hull[0] = "battery";
      const simulation = new Simulation({
        ...(chassis === "wasp"
          ? gameSettings(chassis)
          : { ...stockSettings(chassis), loadout }),
        arrival: true,
        seed,
        experimental,
      });
      simulation.start();
      while (simulation.state.status === "PLAYING" && simulation.ticks < 36000)
        simulation.step({
          leftThruster: false,
          rightThruster: false,
          fire: false,
        });
      return {
        status: simulation.state.status,
        cause: simulation.state.deathCause,
        ticks: simulation.ticks,
        elapsed: simulation.state.elapsedTime,
        seconds: simulation.elapsedSeconds,
        score: simulation.survivalScore,
        fitting: fittedParts(loadout) as string[],
        stabilizers: loadout.stabilizers as boolean,
        linkedEngines: (loadout.linkedEngines ?? false) as boolean,
        capacity: buildStats(loadout).capacity as number,
        challenge: CHALLENGE as string,
      };
    },
    {
      chassis,
      seed,
      experimental,
      urls: {
        loadout: sourceUrl("lib/schemas/loadout.ts"),
        simulation: sourceUrl("lib/simulation.ts"),
        highscore: sourceUrl("schemas/highscore.ts"),
      },
    },
  );
}

/** Advance until the production fixed-step tick count increases exactly once. */
export async function advanceFlightTicks(page: Page, ticks: number) {
  const deck = page.locator(".flight-page");
  for (let step = 0; step < ticks; step++) {
    const before = Number(await deck.getAttribute("data-ticks"));
    let after = before;
    for (
      let millisecond = 0;
      millisecond < 64 && after === before;
      millisecond++
    ) {
      await page.clock.runFor(1);
      after = Number(await deck.getAttribute("data-ticks"));
    }
    if (after !== before + 1)
      throw new Error(
        `Expected one flight tick after advancing the browser clock; saw ${before} → ${after}.`,
      );
  }
}

/** Let the landing transition finish without advancing the flight simulation. */
export async function waitForFlightPhase(page: Page, phase: "playing") {
  const deck = page.locator(".flight-page");
  for (let millisecond = 0; millisecond < 4000; millisecond++) {
    if ((await deck.getAttribute("data-phase")) === phase) return;
    await page.clock.runFor(1);
  }
  throw new Error(
    `Flight did not enter ${phase} phase before the clock limit.`,
  );
}
