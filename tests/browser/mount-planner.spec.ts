import { expect, test } from "../helpers/local-browser";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async () => {
        throw new Error("Clipboard unavailable");
      },
    });
  });
  await page.goto("/lab/mount-planner");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
});

test("edited layout survives clipboard fallback, reload and invalid import", async ({
  page,
}) => {
  await page.getByLabel("Mount X", { exact: true }).fill("-18.125");
  await page.getByLabel("Mount X", { exact: true }).press("Tab");
  await page.getByRole("button", { name: "Copy layout", exact: true }).click();
  const layoutDocument = page.getByLabel("Layout document");
  await expect(layoutDocument).toBeVisible();
  const exported = await page.getByLabel("Layout document").inputValue();
  await page.reload();
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await page.getByText("Load / inspect document").click();
  await page.getByLabel("Layout document").fill(exported);
  await page
    .getByRole("button", { name: "Load document", exact: true })
    .click();
  await expect(page.getByLabel("Mount X", { exact: true })).toHaveValue(
    "-18.125",
  );
  await page.getByLabel("Layout document").fill("{}");
  await page
    .getByRole("button", { name: "Load document", exact: true })
    .click();
  await expect(page.getByLabel("Mount X", { exact: true })).toHaveValue(
    "-18.125",
  );
});
