import type { Page } from "@playwright/test";
import {
  chooseShip,
  enablePreviewContent,
} from "../../../../tests/helpers/hangar";
import { expect, test } from "../../../../tests/helpers/local-browser";
import { fittedCapacity } from "./fitted-stats";

const buildsKey = "void-drift-builds-v3";

async function savedBuilds(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || "null"),
    buildsKey,
  );
}

async function selectedShip(page: Page, name: string) {
  await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
}

test("Open a shared build", async ({ page }) => {
  await page.goto("/hangar");
  await chooseShip(page, "Scout");
  await page.getByRole("checkbox", { name: "Ion stabilizers" }).uncheck();
  await page.getByRole("checkbox", { name: "Linked engines" }).check();
  await chooseShip(page, "Wasp");
  const before = await savedBuilds(page);
  await page.goto("/hangar?v=1&ship=scout&parts=ion,-,battery");
  await selectedShip(page, "Scout");
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Aft 1 · Universal: Potential Well" }),
  ).toBeVisible();
  const after = await savedBuilds(page);
  expect(after.wasp).toEqual(before.wasp);
  expect(after.scout).toMatchObject({
    side: "ion",
    hull: [null],
    aft: ["battery"],
    stabilizers: false,
    linkedEngines: true,
  });
  await page.goto("/hangar");
  await selectedShip(page, "Scout");
  expect((await savedBuilds(page)).scout).toEqual(after.scout);
});

test("An entry does not fit its mount", async ({ page }) => {
  await page.goto("/hangar?v=1&ship=wasp&parts=plasma,battery,battery");
  await expect(
    page.getByRole("button", { name: "Rear center · Engine: Plasma" }),
  ).toBeVisible();
  await page.goto("/hangar?v=1&ship=wasp&parts=battery,plasma,battery");
  await expect(
    page.getByRole("button", { name: "Rear center · Engine: Light ion" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Left wing · Equipment: Empty" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Right wing · Equipment: Potential Well",
    }),
  ).toBeVisible();
});

test("A malformed build leaves local choices intact", async ({ page }) => {
  await page.goto("/hangar");
  await expect.poll(() => savedBuilds(page)).not.toBeNull();
  const before = await savedBuilds(page);
  await page.goto("/hangar?v=1&ship=scout&parts=ion,-&playground=on");
  await selectedShip(page, "Wasp");
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("status").filter({ hasText: "could not be opened" }),
  ).toBeVisible();
  expect(await savedBuilds(page)).toEqual(before);
  await expect
    .poll(() => new URL(page.url()).searchParams.get("ship"))
    .toBe("wasp");
});

test("A shared Fighter turns Playground On", async ({ page }) => {
  await page.goto("/hangar");
  await expect.poll(() => savedBuilds(page)).not.toBeNull();
  await page.evaluate((key) => {
    const builds = JSON.parse(localStorage.getItem(key) || "null");
    builds.fighter.hull[0] = "plasma-rifle";
    builds["fighter-mk2"].linkedEngines = true;
    builds.activeChassis = "fighter";
    localStorage.setItem(key, JSON.stringify(builds));
  }, buildsKey);
  const before = await savedBuilds(page);
  await page.goto(
    "/hangar?v=1&ship=fighter&parts=ion,battery,-,-,-&playground=on",
  );
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).toBeChecked();
  await selectedShip(page, "Fighter");
  const after = await savedBuilds(page);
  expect(after.activeChassis).toBe("fighter-mk2");
  expect(after.fighter).toEqual(before.fighter);
  expect(after["fighter-mk2"]).toMatchObject({
    hull: ["battery", null],
    linkedEngines: true,
  });
});

test("A build link enables Playground without swapping the outgoing Fighter", async ({
  page,
}) => {
  await page.goto("/hangar");
  await chooseShip(page, "Fighter");
  const before = await savedBuilds(page);
  await page.goto("/hangar?v=1&ship=wasp&parts=ion,-,-&playground=on");
  await selectedShip(page, "Wasp");
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).toBeChecked();
  const after = await savedBuilds(page);
  expect(after.fighter).toEqual(before.fighter);
  expect(after["fighter-mk2"]).toEqual(before["fighter-mk2"]);
});

test("A Fiddler link supplies one part per engine pair", async ({ page }) => {
  await page.goto("/hangar");
  await enablePreviewContent(page);
  await page.goto(
    "/hangar?v=1&ship=fiddler&parts=ion,-,light-ion-cannon,battery,-,gravity-coil,heavy-ion",
  );
  await selectedShip(page, "Fiddler");
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).toBeChecked();
  for (const name of [
    "Left blade root · Engine pair: Light ion",
    "Right blade root · Engine pair: Light ion",
    "Left rear · Engine pair: Heavy ion",
    "Right rear · Engine pair: Heavy ion",
  ]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
  expect((await savedBuilds(page)).fiddler).toMatchObject({
    hull: [null, "light-ion-cannon", "battery", null, "gravity-coil"],
    aft: ["heavy-ion", "heavy-ion"],
  });
});

test("A saved rail shares as an empty mount", async ({ page }) => {
  await page.goto("/hangar");
  await expect.poll(() => savedBuilds(page)).not.toBeNull();
  await page.evaluate((key) => {
    const builds = JSON.parse(localStorage.getItem(key) || "null");
    builds.scout.aft[0] = "rail";
    builds.activeChassis = "scout";
    localStorage.setItem(key, JSON.stringify(builds));
  }, buildsKey);
  await page.goto("/hangar");
  await expect(
    page.getByRole("button", {
      name: "Aft 1 · Universal: Rail gun (disabled)",
    }),
  ).toBeVisible();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("parts"))
    .toBe("ion,-,-");
  const address = page.url();
  expect((await savedBuilds(page)).scout.aft).toEqual(["rail"]);
  await page.goto(address);
  await expect(
    page.getByRole("button", { name: "Aft 1 · Universal: Empty" }),
  ).toBeVisible();
});

test("Import an unsanctioned part with Playground Off", async ({ page }) => {
  await page.goto("/hangar?v=1&ship=wasp&parts=fusion,-,-");
  await expect(
    page.getByRole("checkbox", { name: "Playground" }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Rear center · Engine: Fission" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Rear center · Engine: Fission" })
    .click();
  const part = page.getByRole("button", { name: /^Fission\b/ });
  await expect(part).toHaveAttribute("aria-pressed", "true");
  await expect(part).toHaveAccessibleDescription(
    /Unsanctioned\. Remove or replace/,
  );
  for (const name of ["Practice", "Derelicts", "Gauntlet", "Survival"]) {
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
  }
});

test("The address follows a Hangar edit", async ({ page, newLocalContext }) => {
  await page.goto("/hangar?v=1&ship=wasp&parts=ion,battery,-");
  await expect(
    page.getByRole("button", { name: "Left wing · Equipment: Potential Well" }),
  ).toBeVisible();
  const historyLength = await page.evaluate(() => history.length);
  await page
    .getByRole("button", { name: "Left wing · Equipment: Potential Well" })
    .click();
  await page.getByRole("button", { name: "Keep empty", exact: true }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("parts"))
    .toBe("ion,-,-");
  await chooseShip(page, "Fighter");
  await enablePreviewContent(page);
  await expect
    .poll(() => new URL(page.url()).searchParams.get("playground"))
    .toBe("on");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  const address = page.url();
  expect(new URL(address).searchParams.get("ship")).toBe("fighter");
  const shared = (await savedBuilds(page))["fighter-mk2"];
  const other = await (await newLocalContext()).newPage();
  await other.goto(address);
  await selectedShip(other, "Fighter");
  await expect(
    other.getByRole("checkbox", { name: "Playground" }),
  ).toBeChecked();
  const received = await savedBuilds(other);
  expect(received.activeChassis).toBe("fighter-mk2");
  expect(received["fighter-mk2"]).toEqual(shared);
});

test("Fittings stay with their ship", async ({ page }) => {
  await page.goto("/hangar");
  await chooseShip(page, "Fighter");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Potential Well\b/ }).click();
  await chooseShip(page, "Scout");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Heavy Potential Well\b/ }).click();
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Hull 1 · Equipment: Heavy Potential Well",
    }),
  ).toBeVisible();
  await chooseShip(page, "Fighter");
  await expect(
    page.getByRole("button", { name: "Hull 1 · Equipment: Potential Well" }),
  ).toBeVisible();
});

test("A corrupt store keeps what it can", async ({ page }) => {
  await page.goto("/hangar");
  await chooseShip(page, "Scout");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Potential Well\b/ }).click();
  await page.evaluate(() => {
    const key = "void-drift-builds-v3";
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("Hangar did not save the fitting");
    const stored = JSON.parse(raw);
    stored.activeChassis = "invalid-chassis";
    localStorage.setItem(key, JSON.stringify(stored));
  });
  await page.goto("/");
  await expect(page.getByText("ACTIVE SHIP · WASP")).toBeVisible();
  await page.getByRole("link", { name: "HANGAR", exact: true }).click();
  await chooseShip(page, "Scout");
  await expect(
    page.getByRole("button", { name: "Hull 1 · Equipment: Potential Well" }),
  ).toBeVisible();

  // A store with nothing readable falls back per value, and the game flies.
  await page.evaluate(() =>
    localStorage.setItem("void-drift-builds-v3", '{"broken":true}'),
  );
  await page.goto("/hangar");
  await expect(
    page.getByRole("status").filter({ hasText: /restored/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Wasp", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(page.locator(".flight-page")).toHaveAttribute(
    "data-status",
    "PLAYING",
  );
});

test("The Hangar opens on the ship I fly", async ({ page }) => {
  const selected = (name: string) =>
    expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  // No query chooses a ship, on a fresh device or after a choice.
  await page.goto("/hangar?chassis=scout");
  await selected("Wasp");
  await chooseShip(page, "Scout");
  await page.goto("/hangar?chassis=fighter");
  await selected("Scout");
  await page.goto("/hangar");
  await selected("Scout");
});

test("Choosing a ship makes it active", async ({ page }) => {
  await page.clock.install();
  await page.goto("/hangar");
  // Arrows move focus without saving a choice; Enter selects.
  const wasp = page.getByRole("tab", { name: "Wasp", exact: true });
  const scout = page.getByRole("tab", { name: "Scout", exact: true });
  await wasp.focus();
  await page.keyboard.press("ArrowRight");
  await expect(wasp).toHaveAttribute("aria-selected", "true");
  await expect(scout).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(scout).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: "Void Drift", exact: true }).click();
  await expect(page.getByText("ACTIVE SHIP · SCOUT")).toBeVisible();
  await page.getByRole("button", { name: "PRESS START", exact: true }).click();
  await expect(page.locator(".flight-page")).toHaveAttribute(
    "data-chassis",
    "scout",
  );
  await expect(
    page.getByRole("progressbar", { name: "Power" }),
  ).toHaveAttribute("max", String(await fittedCapacity(page, "scout")));
});

test("Every launch flies the active ship", async ({ page }) => {
  await page.clock.install();
  await page.goto("/hangar");
  await chooseShip(page, "Scout");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Potential Well\b/ }).click();
  // The page's own production stats give the exact capacity of this fitting.
  const capacity = String(
    await fittedCapacity(page, "scout", { 0: "battery" }),
  );
  const flight = page.locator(".flight-page");
  const power = page.getByRole("progressbar", { name: "Power" });

  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(flight).toHaveAttribute("data-chassis", "scout");
  await expect(power).toHaveAttribute("max", capacity);
  await expect(flight).toHaveAttribute("data-status", "PLAYING");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Abort", exact: true }).click();

  await page.getByRole("button", { name: "Derelicts", exact: true }).click();
  await expect(flight).toHaveAttribute("data-chassis", "scout");
  await expect(power).toHaveAttribute("max", capacity);
});

test("Try a change and come back", async ({ page }) => {
  await page.clock.install();
  await page.goto("/hangar");
  await chooseShip(page, "Fighter");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Heavy Potential Well\b/ }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(page.locator(".flight-page")).toHaveAttribute(
    "data-status",
    "PLAYING",
  );
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Abort", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Hull 1 · Equipment: Heavy Potential Well",
    }),
  ).toBeVisible();
});

test("Turning Off blocks launch until the build is sanctioned", async ({
  page,
}) => {
  const launches = ["Practice", "Derelicts", "Gauntlet", "Survival"];
  await page.goto("/hangar");
  await enablePreviewContent(page);
  await chooseShip(page, "Fighter");
  await page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }).click();
  await page.getByRole("button", { name: /^Loading coil\b/ }).click();
  await page
    .getByRole("checkbox", { name: "Playground", exact: true })
    .uncheck();
  // The part stays fitted, marked and disabled.
  await expect(
    page.getByRole("button", { name: "Hull 1 · Equipment: Loading coil" }),
  ).toBeVisible();
  const part = page.getByRole("button", { name: /^Loading coil\b/ });
  await expect(part).toHaveAttribute("aria-pressed", "true");
  await expect(part).toHaveAttribute("aria-disabled", "true");
  await expect(part).toHaveAccessibleDescription(
    /Unsanctioned\. Remove or replace this part/,
  );
  // No flight can start from the Hangar.
  for (const name of launches)
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
  await page.getByRole("link", { name: "Void Drift", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "PRESS START", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("status").filter({ hasText: "UNSANCTIONED BUILD" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "HANGAR", exact: true }),
  ).toBeFocused();
  // Removing the part, not swapping it, makes the build flyable again.
  await page.getByRole("link", { name: "HANGAR", exact: true }).click();
  await page
    .getByRole("button", { name: "Hull 1 · Equipment: Loading coil" })
    .click();
  await page.getByRole("button", { name: "Keep empty", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Hull 1 · Equipment: Empty" }),
  ).toBeVisible();
  for (const name of launches)
    await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
  await page.getByRole("link", { name: "Void Drift", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "PRESS START", exact: true }),
  ).toBeEnabled();
});
