import { verificationUrls } from "../../packages/core/src/lib/schemas/verification-ports.mjs";
import {
  buildStats,
  defaultLoadout,
} from "../../packages/mode-a/src/lib/schemas/loadout";
import { CHALLENGE } from "../../packages/mode-a/src/schemas/highscore";
import {
  type CompetitionChassis,
  competitionFlightResult,
  waitForFlightPhase,
} from "../helpers/competition-flight";
import { chooseShip, enablePreviewContent } from "../helpers/hangar";
import { expect, test } from "../helpers/local-browser";

const firestore = "http://127.0.0.1:8080";
test.use({
  localOrigins: [
    verificationUrls().competition,
    firestore,
    "http://127.0.0.1:9099",
  ],
});

// Rules cases leave fixtures behind. Clear them even when that preceding suite
// failed, and also isolate a standalone competition invocation.
test.beforeAll(async ({ request }) => {
  const response = await request.delete(
    `${firestore}/emulator/v1/projects/demo-void-drift/databases/(default)/documents`,
  );
  expect(response.ok(), "reset demo Firestore before competition").toBe(true);
});

test("title launches recover from failed score replies and share a leaderboard", async ({
  newLocalContext,
  request,
}) => {
  // Two actual seeded flights plus authentication, retry and board inspection.
  test.setTimeout(120_000);
  const pilots: {
    chassis: CompetitionChassis;
    initials: string;
    seed: number;
    source?: "hangar";
  }[] = [
    { chassis: "wasp", initials: "ONE", seed: 21 },
    { chassis: "scout", initials: "TWO", seed: 13, source: "hangar" },
  ];
  const expected = new Map<string, { seconds: number; score: number }>();
  const flown = new Map<
    string,
    {
      shipId: string;
      fitting: string[];
      stabilizers: boolean;
      linkedEngines: boolean;
    }
  >();
  for (const pilot of pilots) {
    const chassis = pilot.chassis;
    const context = await newLocalContext();
    const page = await context.newPage();
    // Fix only the single-word arrival seed; Firebase keeps its normal entropy.
    const arrivalSeed = pilot.seed;
    await page.addInitScript((seed) => {
      const random = crypto.getRandomValues.bind(crypto);
      Object.defineProperty(crypto, "getRandomValues", {
        value(array: ArrayBufferView) {
          const result = random(array);
          if (result instanceof Uint32Array && result.length === 1)
            result[0] = seed - 1;
          return result;
        },
      });
    }, arrivalSeed);
    await page.clock.install({ time: new Date("2026-11-03T00:00:00Z") });
    await page.goto(pilot.source === "hangar" ? "/hangar" : "/");
    if (pilot.source === "hangar") {
      await chooseShip(page, "Scout");
      await page
        .getByRole("button", { name: "Hull 1 · Equipment: Empty" })
        .click();
      await page.getByRole("button", { name: /^Potential Well\b/ }).click();
      await page.getByRole("link", { name: "Void Drift", exact: true }).click();
    }
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page
      .getByRole("button", {
        name: "PRESS START",
        exact: true,
      })
      .click();
    await waitForFlightPhase(page, "playing");
    if (pilot.source === "hangar") {
      const fitted = defaultLoadout("scout");
      fitted.hull[0] = "battery";
      await expect(page.locator(".flight-page")).toHaveAttribute(
        "data-chassis",
        "scout",
      );
      await expect(
        page.getByRole("progressbar", { name: "Power" }),
      ).toHaveAttribute("max", String(buildStats(fitted).capacity));
    }
    await expect(page.locator(".flight-page")).toHaveAttribute(
      "data-status",
      "PLAYING",
    );
    await expect(page.locator(".flight-page")).toHaveAttribute(
      "data-ticks",
      "0",
    );
    const seed = Number(
      await page.locator(".flight-page").getAttribute("data-seed"),
    );
    expect(seed).toBe(arrivalSeed);
    const predicted = competitionFlightResult(chassis, seed);
    expect(predicted.status).toBe("GAME_OVER");
    expect(predicted.cause).toBe("STAR");
    expect(predicted.ticks).toBeLessThan(1000);
    expected.set(pilot.initials, predicted);
    flown.set(pilot.initials, {
      shipId: chassis,
      fitting: predicted.fitting,
      stabilizers: predicted.stabilizers,
      linkedEngines: predicted.linkedEngines,
    });
    await page.clock.runFor((predicted.ticks * 1000) / 60 + 40);
    await expect(
      page.getByRole("dialog", { name: "Run complete" }),
    ).toBeVisible();
    await expect(page.locator(".flight-page")).toHaveAttribute(
      "data-ticks",
      String(predicted.ticks),
    );
    await page.clock.resume();
    // Saving is offered only once the player's own stored best is checked.
    const submit = page.getByRole("button", {
      name: "Save Score",
      exact: true,
    });
    const initialsField = page.getByRole("textbox", {
      name: "Initials",
      exact: true,
    });
    await expect(submit).toBeVisible({ timeout: 15000 });
    await expect(initialsField).toBeEnabled({ timeout: 15000 });
    // A new best puts focus in the field; the third typed letter moves it on.
    await expect(initialsField).toBeFocused();
    await page.keyboard.type(pilot.initials);
    await expect(submit).toBeFocused();
    if (pilot.initials === "ONE") {
      let rejected = false;
      await page.route(
        (url) =>
          url.origin === firestore &&
          url.pathname.endsWith("/documents:commit"),
        async (route) => {
          if (rejected) return route.continue();
          rejected = true;
          await route.fulfill({
            status: 403,
            json: {
              error: {
                code: 403,
                status: "PERMISSION_DENIED",
                message: "Verification fixture denied this write.",
              },
            },
          });
        },
      );
      await submit.click();
      await expect(
        page.getByRole("dialog", { name: "Run complete" }).getByRole("status"),
      ).toHaveText("Score upload failed.");
      await expect(initialsField).toHaveValue(pilot.initials);
      await expect(submit).toBeEnabled();
      expect(rejected).toBe(true);
    }
    if (pilot.initials === "TWO") {
      // Let the commit reach Firestore but hold its reply past the UI timeout.
      // Retrying must not claim or re-sign the already stored row.
      let releaseReply!: () => void;
      const reply = new Promise<void>((resolve) => {
        releaseReply = resolve;
      });
      await page.route(
        (url) =>
          url.origin === firestore &&
          url.pathname.endsWith("/documents:commit"),
        async (route) => {
          const response = await route.fetch();
          expect(response.ok()).toBe(true);
          await reply;
          await route.fulfill({ response });
        },
        { times: 1 },
      );
      const result = page.getByRole("dialog", { name: "Run complete" });
      try {
        await submit.click();
        await expect(result.getByRole("status")).toHaveText(
          "Score upload not confirmed.",
          { timeout: 15000 },
        );
      } finally {
        releaseReply();
      }
      await expect(initialsField).toHaveValue(pilot.initials);
      await initialsField.fill("NEW");
      await submit.click();
      await expect(result.getByRole("status")).toHaveText(
        `Best with this ship: ${predicted.score}`,
      );
      await expect(
        result.getByRole("button", { name: "Retry", exact: true }),
      ).toBeEnabled();
    } else {
      await submit.click();
      await expect(page).toHaveURL(/\/leaderboard$/, { timeout: 15000 });
    }
    await context.close();
  }
  // Each saved row carries the ship, the fitting and both flags as flown.
  const stored = await request.get(
    `${firestore}/v1/projects/demo-void-drift/databases/(default)/documents/artifacts/void-drift/scores`,
    { headers: { Authorization: "Bearer owner" } },
  );
  expect(stored.ok(), "read the saved rows").toBe(true);
  type StoredValue = {
    stringValue?: string;
    booleanValue?: boolean;
    integerValue?: string;
    doubleValue?: number;
    arrayValue: { values?: { stringValue: string }[] };
  };
  const rows: { fields: Record<string, StoredValue> }[] = (await stored.json())
    .documents;
  for (const [initials, run] of flown) {
    const row = rows.find((r) => r.fields.initials?.stringValue === initials);
    expect(row, `saved row for ${initials}`).toBeDefined();
    const fields = row?.fields ?? {};
    expect(fields.shipId.stringValue).toBe(run.shipId);
    expect(
      fields.fitting.arrayValue.values?.map(
        (value: { stringValue: string }) => value.stringValue,
      ),
    ).toEqual(run.fitting);
    expect(fields.stabilizers.booleanValue).toBe(run.stabilizers);
    expect(fields.linkedEngines.booleanValue).toBe(run.linkedEngines);
    const seconds = Number(
      fields.seconds.doubleValue ?? fields.seconds.integerValue,
    );
    expect(seconds).toBe(expected.get(initials)?.seconds);
  }
  const context = await newLocalContext();
  const page = await context.newPage();
  await page.goto("/leaderboard");
  for (const initials of ["ONE", "TWO"])
    await expect(
      page.getByRole("cell", { name: new RegExp(`^${initials}\\b`) }),
    ).toBeVisible();
  // Each row carries the run's score and time, from the simulation's own result.
  for (const [initials, result] of expected) {
    const row = page.getByRole("row", {
      name: new RegExp(`^\\d+ ${initials}`),
    });
    await expect(row.getByRole("cell").nth(3)).toHaveText(String(result.score));
    await expect(row.getByRole("cell").nth(4)).toHaveText(`${result.seconds}s`);
  }
  await context.close();
});

test("Experimental On completes a stable ship run without submitting a score", async ({
  newLocalContext,
  request,
}) => {
  const context = await newLocalContext();
  const page = await context.newPage();
  const commits: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === firestore && url.pathname.endsWith("/documents:commit"))
      commits.push(request.url());
  });
  // Load the real board first: an authenticated successful read proves the
  // emulator is available before asserting that this flight writes nothing.
  const signup = page.waitForResponse(
    (response) =>
      response.url().startsWith("http://127.0.0.1:9099/") &&
      response.url().includes("accounts:signUp") &&
      response.ok(),
  );
  await page.goto("/leaderboard");
  const { localId } = await (await signup).json();
  expect(localId).toBeTruthy();
  await expect(page.locator(".score-results")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.getByText("Couldn’t load Top Scores.")).toHaveCount(0);
  await page.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto);
    Object.defineProperty(crypto, "getRandomValues", {
      value(array: ArrayBufferView) {
        const result = random(array);
        if (result instanceof Uint32Array && result.length === 1)
          result[0] = 20;
        return result;
      },
    });
  });
  await page.clock.install({ time: new Date("2026-11-03T00:00:00Z") });
  await page.goto("/hangar");
  await enablePreviewContent(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole("button", { name: "Survival", exact: true }).click();
  await waitForFlightPhase(page, "playing");
  const predicted = competitionFlightResult("wasp", 21, "On");
  await page.clock.runFor((predicted.ticks * 1000) / 60 + 40);
  const result = page.getByRole("dialog", { name: "Run complete" });
  await expect(result).toBeVisible();
  await expect(result.getByRole("status")).toHaveText("Unranked");
  await expect(result.getByRole("button", { name: "Save Score" })).toHaveCount(
    0,
  );
  await expect(result.getByText(/^Score /)).toHaveCount(0);
  await expect(result.getByText("Top Scores", { exact: true })).toHaveCount(0);
  await page.clock.runFor(1000);
  expect(commits).toEqual([]);
  const row = await request.get(
    `${firestore}/v1/projects/demo-void-drift/databases/(default)/documents/artifacts/void-drift/scores/${CHALLENGE}_${localId}_wasp`,
    { headers: { Authorization: "Bearer owner" } },
  );
  expect(row.status()).toBe(404);
  await context.close();
});
