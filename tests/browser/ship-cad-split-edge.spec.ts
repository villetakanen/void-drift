import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// A split must survive autosave and remain a flat panel when extended and unlocked.
test("split, slide, extend and unlock a saved panel", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("listbox", { name: "Model nodes" }).focus();
  await page.keyboard.press("e");
  await expect(page.getByRole("radio", { name: "Split Edge" })).toBeChecked();
  await expect(
    page.getByText(
      "Click an edge to split it, or aim with the arrow keys and press Enter.",
    ),
  ).toBeVisible();
  const split = page.getByRole("listbox", { name: "Split Edge stage" });
  await split.click({ position: await stagePoint(split, -7, -12) });
  await page.keyboard.press("n");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const added = nodes
    .locator("circle[data-node-id]")
    .filter({ hasNot: nodes.locator('[data-node-id="body/nose"]') });
  const newNode = nodes.locator("circle[data-node-id]").nth(11);
  await expect(added).toHaveCount(13);
  const nodeId = await newNode.getAttribute("data-node-id");
  if (!nodeId) throw new Error("Missing split node");
  await newNode.click();
  const x = page.getByRole("slider", { name: "X", exact: true });
  const y = page.getByRole("slider", { name: "Y", exact: true });
  const z = page.getByRole("slider", { name: "Z height", exact: true });
  const slide = page.getByRole("slider", { name: "Slide", exact: true });
  for (const control of [x, y, z]) await expect(control).toBeDisabled();
  await expect(slide).toBeEnabled();
  const before = await newNode.getAttribute("cx");
  await slide.fill("60");
  await expect(newNode).not.toHaveAttribute("cx", before ?? "");
  const moved = [
    await newNode.getAttribute("cx"),
    await newNode.getAttribute("cy"),
  ];
  expect(Number(moved[1])).toBeCloseTo(-24 - (12 / 7) * Number(moved[0]));
  await page.reload();
  const saved = nodes.locator(`[data-node-id="${nodeId}"]`);
  await expect(saved).toHaveAttribute("cx", moved[0] ?? "");
  await expect(saved).toHaveAttribute("cy", moved[1] ?? "");
  await expect(page.locator("[data-inner-edge]")).toHaveCount(0);
  await page.keyboard.press("s");
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  await expect(page.locator("[data-inner-edge]")).toHaveCount(2);
  await surfaces.click({ position: await stagePoint(surfaces, -4, -8) });
  await expect(
    surfaces.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(2);
  await page.keyboard.press("f");
  const add = page.getByRole("listbox", { name: "Add Face stage" });
  await add.click({
    position: await stagePoint(add, Number(moved[0]), Number(moved[1])),
  });
  await add.click({ position: await stagePoint(add, 0, -24) });
  await add.click({ position: await stagePoint(add, -12, -20) });
  await page.keyboard.press("n");
  const outer = nodes
    .locator("circle[data-node-id]")
    .filter({ hasNot: nodes.locator('[data-node-id="body/nose"]') });
  await expect(outer).toHaveCount(15);
  const outerNode = nodes.locator("circle[data-node-id]").nth(13);
  await outerNode.click();
  await z.fill("2");
  await expect(z).toHaveValue("2");
  await page.keyboard.press("s");
  await surfaces.click({ position: await stagePoint(surfaces, -4, -8) });
  const panelFaces = surfaces.locator('[role="option"][aria-selected="true"]');
  await expect(panelFaces).toHaveCount(2);
  const shades = (await panelFaces.allTextContents()).map(
    (text) => text.match(/LCH step (\d+)/)?.[1],
  );
  expect(shades[0]).toBeDefined();
  expect(shades[0]).toBe(shades[1]);
  await page.keyboard.press("n");
  await saved.click();
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(saved).toHaveAttribute("cx", moved[0] ?? "");
  await expect(saved).toHaveAttribute("cy", moved[1] ?? "");
  for (const control of [x, y, z]) await expect(control).toBeEnabled();
});
