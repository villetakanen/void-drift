import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";

async function expectModal(page: Page, name: string) {
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  const controls = dialog.locator(
    "button:visible:not([disabled]), a:visible[href], input:visible:not([disabled])",
  );
  await controls.last().focus();
  await page.keyboard.press("Tab");
  await expect(controls.first()).toBeFocused();
  await controls.first().focus();
  await page.keyboard.press("Shift+Tab");
  await expect(controls.last()).toBeFocused();
  await expect(page.locator("[data-stage]")).toHaveAttribute("inert", "");
}

test("pause is modal and restores focus to the game", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "PRESS START" }).click();
  const deck = page.locator(".flight-page");
  await page.clock.runFor(3500);
  await expect(deck).toHaveAttribute("data-phase", "playing");
  expect(Number(await deck.getAttribute("data-ticks"))).toBeGreaterThan(0);
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  await pause.focus();
  await page.keyboard.press("Escape");
  const dialog = page.getByRole("dialog", { name: "Paused" });
  await expect(
    dialog.getByRole("button", { name: "Resume", exact: true }),
  ).toBeFocused();
  await expectModal(page, "Paused");
  const tick = await deck.getAttribute("data-ticks");
  await page.clock.runFor(1000);
  await expect(deck).toHaveAttribute("data-ticks", tick ?? "");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Paused" })).toBeHidden();
  await expect(page.locator("[data-stage]")).not.toHaveAttribute("inert");
  await expect(pause).toBeFocused();
});
