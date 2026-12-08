import {
  chooseShip,
  enablePreviewContent,
} from "../../../../tests/helpers/hangar";
import { expect, test } from "../../../../tests/helpers/local-browser";
import { fittedCapacity } from "./fitted-stats";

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
