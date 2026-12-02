import { expect, test } from "../helpers/local-browser";

const key = "void-drift.ship-cad.model";

// A failed read must never turn the seed into an overwrite of an unread draft.
test("blocked startup keeps edits session-only and warns", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("slider", { name: "Shoulder half-width" }).press("Home");
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  expect(before).toBeTruthy();
  await page.addInitScript((key) => {
    const get = Storage.prototype.getItem;
    let blocked = false;
    Storage.prototype.getItem = function (name) {
      if (name === key && !blocked) {
        blocked = true;
        throw new Error("blocked read");
      }
      return get.call(this, name);
    };
  }, key);
  await page.reload();
  await expect(
    page.getByRole("status").filter({ hasText: "Changes are not being saved" }),
  ).toBeVisible();
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  const initial = await handle.getAttribute("aria-valuenow");
  await handle.press("End");
  expect(await handle.getAttribute("aria-valuenow")).not.toBe(initial);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
    before,
  );
});

// A fixture must not consume or overwrite real work; failed writes preserve it too.
test("fixture and failed writes leave the previous draft intact", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("slider", { name: "Shoulder half-width" }).press("Home");
  const before = await page.evaluate((key) => localStorage.getItem(key), key);
  expect(before).toBeTruthy();
  await page.goto("/lab/ship-cad-selection-fixture/");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(
    page
      .getByRole("listbox", { name: "Layers on stage" })
      .getByRole("option", { name: "Aegis cockpit", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await page.getByRole("slider", { name: "Shoulder half-width" }).press("Home");
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
    before,
  );
  await page.addInitScript((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new Error("blocked write");
      return set.call(this, name, value);
    };
  }, key);
  await page.goto("/lab/ship-cad");
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  const initial = await handle.getAttribute("aria-valuenow");
  await handle.press("End");
  expect(await handle.getAttribute("aria-valuenow")).not.toBe(initial);
  await expect(
    page.getByRole("status").filter({ hasText: "Changes are not being saved" }),
  ).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
    before,
  );
});
