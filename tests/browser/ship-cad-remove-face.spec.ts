import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// Guard the destructive stage workflow and remembered selection across tools.
test("panel cuts require confirmation from the same unit", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Surface" }).click();
  const surface = page.getByRole("listbox", { name: "Model surfaces" });
  await surface.click({ position: await stagePoint(surface, -4, -8) });
  await surface.click({
    position: await stagePoint(surface, -7, 4),
    modifiers: ["Shift"],
  });
  await page.getByRole("button", { name: "Link", exact: true }).click();
  // Remember an unrelated face alongside the panel.
  await surface.click({
    position: await stagePoint(surface, -1.3, 13.3),
    modifiers: ["Shift"],
  });
  const selected = surface.locator('[role="option"][aria-selected="true"]');
  await expect(selected).toHaveCount(3);
  const unrelated = await selected.last().getAttribute("id");
  const before = await surface
    .getByRole("option")
    .evaluateAll((items) => items.map((item) => item.id));
  await page.keyboard.press("r");
  const remove = page.getByRole("listbox", { name: "Remove Face stage" });
  await expect(remove).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(2);
  await page.keyboard.press("ArrowRight");
  await expect(remove).toHaveAttribute("aria-activedescendant", before[2]);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(remove.getByRole("option")).toHaveCount(before.length);
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(2);
  await page.keyboard.press("Escape");
  await remove.click({ position: await stagePoint(remove, -4, -8) });
  await expect(remove.getByRole("option")).toHaveCount(before.length);
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(2);
  await expect(remove.locator("[data-remove-face-id]")).toHaveCount(4);
  await remove.click({ position: await stagePoint(remove, -7, 4) });
  const after = await remove
    .getByRole("option")
    .evaluateAll((items) => items.map((item) => item.id));
  expect(after).toEqual(
    before.filter(
      (id) => ![before[0], before[1], before[8], before[9]].includes(id),
    ),
  );
  await page.keyboard.press("Home");
  const aimed = await remove.getAttribute("aria-activedescendant");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(remove.getByRole("option")).toHaveCount(after.length);
  await expect(remove.locator(`[id="${aimed}"]`)).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Space");
  await expect(remove.getByRole("option")).toHaveCount(after.length);
  await page.keyboard.press("s");
  await expect(surface).toBeFocused();
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAttribute("id", unrelated ?? "");
});

// Removing the whole mesh must not strand keyboard selection or prevent rebuilding.
test("last cut leaves usable empty node selection and permits rebuilding", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Node" }).click();
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await nodes.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("r");
  const remove = page.getByRole("listbox", { name: "Remove Face stage" });
  await expect(remove).toBeFocused();
  for (let cuts = 0; cuts < 20 && (await remove.isVisible()); cuts++) {
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
  }
  await expect(
    page.getByRole("listbox", { name: "Model surfaces" }),
  ).toBeFocused();
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(nodes.getByRole("option")).toHaveCount(0);
  await expect(nodes).not.toHaveAttribute("aria-activedescendant");
  await expect(
    page.getByRole("slider", { name: "Shoulder half-width" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(nodes.getByRole("option")).toHaveCount(0);
  await expect(nodes).not.toHaveAttribute("aria-activedescendant");
  await nodes.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await page.keyboard.press("f");
  const add = page.getByRole("listbox", { name: "Add Face stage" });
  await page.keyboard.press("Space");
  await expect(page.getByText("0 of 3 points")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 of 3 points")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const [x, y] of [
    [0, -8],
    [-8, 4],
    [8, 4],
  ]) {
    await add.click({
      position: await stagePoint(add, x, y),
    });
  }
  await expect(page.getByRole("radio", { name: "Remove Face" })).toBeEnabled();
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(nodes.getByRole("option")).toHaveCount(3);
  const active = await nodes.getAttribute("aria-activedescendant");
  expect(active).toBeTruthy();
  await expect(nodes.locator(`[id="${active}"]`)).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Grid" }).uncheck();
  await page.getByRole("checkbox", { name: "Practice sky" }).check();
  await page.getByRole("radio", { name: "Select Surface" }).click();
  await page.reload();
  await expect(nodes.getByRole("option")).toHaveCount(3);
  // A restored draft opens with nothing selected.
  await expect(
    nodes.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Grid" })).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "Practice sky" }),
  ).not.toBeChecked();
  expect(errors).toEqual([]);
});

// A cut must advance once in the old grouped order, skipping its twin.
test("keyboard panel cut aims at the next surviving stop", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Surface" }).click();
  const surface = page.getByRole("listbox", { name: "Model surfaces" });
  await surface.click({ position: await stagePoint(surface, -4, -8) });
  await surface.click({
    position: await stagePoint(surface, -7, 4),
    modifiers: ["Shift"],
  });
  await page.getByRole("button", { name: "Link", exact: true }).click();
  const ids = await surface
    .getByRole("option")
    .evaluateAll((items) => items.map((item) => item.id));
  await page.keyboard.press("r");
  const remove = page.getByRole("listbox", { name: "Remove Face stage" });
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(remove.locator("[data-remove-face-id]")).toHaveCount(4);
  await page.keyboard.press("Space");
  await expect(remove.getByRole("option")).toHaveCount(ids.length);
  await page.keyboard.press("Enter");
  await expect(remove.getByRole("option")).toHaveCount(ids.length - 4);
  await expect(remove).toHaveAttribute("aria-activedescendant", ids[2]);
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(remove.getByRole("option")).toHaveCount(ids.length - 4);
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(1);
});
