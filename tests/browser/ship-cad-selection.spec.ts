import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";

// ShipCAD has one selection shared by the stage, rail, inspector, Layers and
// status bar. No unit test wires those surfaces together, so a surface that
// quietly kept its own copy would ship unnoticed.
test("every ShipCAD surface shows the one selection", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  const rail = (name: string) => page.getByRole("radio", { name, exact: true });
  const status = page.getByLabel("Workspace status");

  // The workspace opens on Select Node with the nose, the first node, alone
  // selected. Surface and Object, never used, activate with nothing selected.
  await expect(rail("Select Node")).toBeChecked();

  // The selection tools are one rail inside the Toolbar group, in order.
  const toolbar = page.getByRole("group", { name: "ShipCAD tools" });
  const modes = toolbar.getByRole("radiogroup", { name: "Selection mode" });
  await expect(modes).toHaveCount(1);
  const names = ["Select Node", "Select Surface", "Select Object"];
  await expect(modes.getByRole("radio")).toHaveCount(names.length);
  for (const [index, name] of names.entries())
    await expect(modes.getByRole("radio").nth(index)).toHaveAccessibleName(
      name,
    );
  await rail("Select Surface").click();
  await expect(status).toContainText("Surface · none");
  await rail("Select Object").click();
  await expect(status).toContainText("Object · none");
  await expect(page.getByText("No object selected")).toBeVisible();

  // Layers selects the body for the stage, inspector and status bar alike,
  // and deselects it again.
  const objects = page.getByRole("listbox", { name: "Workspace objects" });
  const bodyOption = objects.getByRole("option", { name: /^Primary body/ });
  const layer = page.getByRole("button", { name: /^Primary body/ });
  await layer.click();
  await expect(layer).toHaveAttribute("aria-pressed", "true");
  await expect(bodyOption).toHaveAttribute("aria-selected", "true");
  await expect(status).toContainText("Object · Primary body");
  await layer.click();
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await expect(bodyOption).toHaveAttribute("aria-selected", "false");
  await expect(status).toContainText("Object · none");

  // Clicking inside the body on the stage selects it again on every surface.
  await objects.click();
  await expect(layer).toHaveAttribute("aria-pressed", "true");
  await expect(bodyOption).toHaveAttribute("aria-selected", "true");
  await expect(status).toContainText("Object · Primary body");
  await layer.click();
  await expect(status).toContainText("Object · none");

  // Re-activating the active Select Object tool, on the rail or with O,
  // changes no selection.
  await rail("Select Object").click();
  await expect(rail("Select Object")).toBeChecked();
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await expect(status).toContainText("Object · none");
  await page.keyboard.press("o");
  await expect(rail("Select Object")).toBeChecked();
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await expect(status).toContainText("Object · none");

  // A surface selection survives a visit to Select Node.
  await rail("Select Surface").click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  await surfaces.focus();
  await page.keyboard.press("End");
  await expect(status).toContainText("Surface · F10/10");
  await rail("Select Node").click();
  await rail("Select Surface").click();
  await expect(status).toContainText("Surface · F10/10");

  // Escape clears the face on the stage.
  await surfaces.focus();
  await page.keyboard.press("Escape");
  await expect(status).toContainText("Surface · none");
});

const rail = (page: Page, name: string) =>
  page.getByRole("radio", { name, exact: true });
const checkedOnly = async (page: Page, name: string) => {
  for (const other of ["Select Node", "Select Surface", "Select Object"])
    await expect(rail(page, other)).toBeChecked({ checked: other === name });
};

test("modes switch from the rail and the keyboard, and keep their selections", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const status = page.getByLabel("Workspace status");

  await rail(page, "Select Surface").click();
  await checkedOnly(page, "Select Surface");
  await page.keyboard.press("o");
  await checkedOnly(page, "Select Object");
  await page.keyboard.press("N");
  await checkedOnly(page, "Select Node");

  // The stage offers no gesture that adds a second face, so one face stands in
  // for the selection a mode returns to.
  await rail(page, "Select Surface").click();
  await page.getByRole("listbox", { name: "Model surfaces" }).focus();
  await page.keyboard.press("End");
  await expect(status).toContainText("Surface · F10/10");
  await rail(page, "Select Object").click();
  await rail(page, "Select Surface").click();
  await expect(status).toContainText("Surface · F10/10");
});

test("Keys off removes the shortcuts and leaves the selection alone", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const status = page.getByLabel("Workspace status");
  const tools = page.getByRole("radiogroup", { name: "Selection mode" });
  const keys = page.getByRole("button", {
    name: "Keys: single-key mode shortcuts",
  });
  const grid = page.getByRole("button", { name: "Grid" });

  await rail(page, "Select Surface").click();
  await page.getByRole("listbox", { name: "Model surfaces" }).focus();
  await page.keyboard.press("End");
  await expect(status).toContainText("Surface · F10/10");
  await expect(status).toContainText("N/S/O mode");
  await expect(tools.locator(".hint kbd")).toHaveCount(3);

  await keys.click();
  await expect(tools.locator(".hint kbd")).toHaveCount(0);
  for (const name of ["Select Node", "Select Surface", "Select Object"])
    await expect(rail(page, name)).not.toHaveAttribute("aria-keyshortcuts");
  await expect(status).not.toContainText("N/S/O mode");
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await checkedOnly(page, "Select Surface");
  await expect(status).toContainText("Surface · F10/10");

  for (const key of ["N", "s", "O"]) await page.keyboard.press(key);
  await checkedOnly(page, "Select Surface");
  await expect(status).toContainText("Surface · F10/10");

  await rail(page, "Select Object").click();
  await checkedOnly(page, "Select Object");
});

test("a mode shortcut hands focus to the chosen tool or stage control", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await rail(page, "Select Node").focus();
  await page.keyboard.press("s");
  await expect(rail(page, "Select Surface")).toBeFocused();

  await page.getByRole("listbox", { name: "Model surfaces" }).focus();
  await page.keyboard.press("N");
  await expect(
    page.getByRole("slider", { name: "Shoulder half-width" }),
  ).toBeFocused();
});

test("leaving Node mode during a shoulder drag cancels the drag", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  const box = await handle.boundingBox();
  if (!box) throw new Error("shoulder handle not laid out");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const before = await handle.getAttribute("aria-valuenow");

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 24, y, { steps: 4 });
  const mid = await handle.getAttribute("aria-valuenow");
  expect(mid).not.toBe(before);

  await page.keyboard.press("s");
  await checkedOnly(page, "Select Surface");
  await page.mouse.move(x + 80, y, { steps: 4 });
  await page.mouse.up();
  await rail(page, "Select Node").click();
  await expect(handle).toHaveAttribute("aria-valuenow", mid ?? "");
});
