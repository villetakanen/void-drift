import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// View input must not turn a pan into a destructive edit or save view state.
test("panning preserves the draft and reload restores its fitted view", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  // Pointer capture ends outside the stage without dropping hover or focus.
  await page
    .getByRole("radio", { name: "Select Surface", exact: true })
    .click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  await surfaces.focus();
  const bounds = await surfaces.boundingBox();
  if (!bounds) throw new Error("Surface stage has no bounds");
  const face = await stagePoint(surfaces, 0, -10);
  await page.mouse.move(bounds.x + face.x, bounds.y + face.y);
  const hovered = surfaces.locator("polygon.hovered");
  await expect(hovered).toHaveCount(1);
  const points = await hovered.getAttribute("points");
  await page.keyboard.down("Space");
  await expect(surfaces).toHaveCSS("cursor", "grab");
  await page.mouse.down();
  await page.mouse.move(bounds.x - 20, bounds.y + 30);
  await expect(hovered).toHaveCount(1);
  await page.mouse.up();
  await expect(hovered).toHaveCount(1);
  await expect(hovered).toHaveAttribute("points", points ?? "");
  await expect(surfaces).toBeFocused();
  await page.keyboard.up("Space");
  await page.mouse.move(bounds.x - 10, bounds.y + 30);
  await expect(hovered).toHaveCount(0);
  await page.getByRole("radio", { name: "Select Node", exact: true }).click();
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  await handle.press("Home");
  const key = "void-drift.ship-cad.model";
  const draft = await page.evaluate((key) => localStorage.getItem(key), key);
  expect(draft).toBeTruthy();
  const view = page.getByRole("group", { name: "View", exact: true });
  await view.getByRole("button", { name: "Fit to model" }).click();
  const fitted = await view.textContent();
  const fittedHandle = await handle.boundingBox();
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await nodes.focus();
  const box = await nodes.boundingBox();
  if (!box) throw new Error("Node stage has no bounds");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 80,
    box.y + box.height / 2 + 30,
  );
  await page.mouse.up();
  await page.keyboard.up("Space");
  const pannedHandle = await handle.boundingBox();
  expect(pannedHandle?.x).not.toBe(fittedHandle?.x);
  await view.getByRole("button", { name: "Zoom out" }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
    draft,
  );
  await page.reload();
  await expect.poll(() => view.textContent()).toBe(fitted);
  await expect
    .poll(async () => (await handle.boundingBox())?.x)
    .toBe(fittedHandle?.x);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
    draft,
  );
});
