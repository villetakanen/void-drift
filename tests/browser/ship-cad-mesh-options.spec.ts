import { expect, test } from "../helpers/local-browser";

// An added mesh has no faces, so only the pane and the keyboard can reach it.
// These guards cross Add Face's run placement, selection and autosave, which
// the pure order tests in mesh-order.test.ts cannot.

test("a new mesh takes faces, moves under the body and survives reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const meshes = page.getByRole("listbox", { name: "Model meshes" });
  const options = meshes.getByRole("option");
  const group = page.getByRole("group", { name: "Mesh options" });
  const add = group.getByRole("button", { name: "Add mesh" });
  const raise = group.getByRole("button", { name: "Raise" });
  const lower = group.getByRole("button", { name: "Lower" });
  await expect(raise).toHaveAttribute("aria-disabled", "true");
  await expect(lower).toHaveAttribute("aria-disabled", "true");

  // The new mesh is selected without a frame, and the body is under nothing.
  await add.click();
  await expect(options).toHaveCount(2);
  const added = options.last();
  await expect(added).toHaveAttribute("aria-selected", "true");
  await expect(meshes.locator(".frame")).toHaveCount(0);
  await expect(raise).toHaveAttribute("aria-disabled", "true");
  await expect(lower).not.toHaveAttribute("aria-disabled", "true");

  // Add Face builds into the selected empty mesh.
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await page.getByRole("radio", { name: "Add Face" }).click();
  const stage = page.getByRole("listbox", { name: "Add Face stage" });
  const box = await stage.boundingBox();
  if (!box) throw new Error("Missing stage");
  for (const [dx, dy] of [
    [-60, 0],
    [60, 0],
    [0, 80],
  ])
    await stage.click({ position: { x: box.width / 2 + dx, y: 40 + dy } });
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  await expect(meshes.locator(".frame")).toHaveCount(1);
  const nodeIds = async () => {
    await page.getByRole("radio", { name: "Select Node" }).click();
    return nodes.getByRole("option").evaluateAll((o) => o.map((e) => e.id));
  };
  const built = await nodeIds();
  expect(built.slice(0, 11).every((id) => id.startsWith("model-body_"))).toBe(
    true,
  );
  expect(built.slice(11)).toHaveLength(3);

  // Lower puts the new mesh under the body; autosave keeps that order.
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const before = await options.allTextContents();
  await lower.click();
  const after = await options.allTextContents();
  expect(after).toEqual([...before].reverse());
  await expect(lower).toHaveAttribute("aria-disabled", "true");
  const lowered = await nodeIds();
  expect(lowered).toEqual([...built.slice(11), ...built.slice(0, 11)]);
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  await page.reload();
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  expect(await options.allTextContents()).toEqual(after);
  expect(errors).toEqual([]);
});

// The list and the stage show one selection and one hover candidate. A shape
// under another is reachable only through its row, so a desync hides a layer.
test("the layer list reads topmost first and shares selection and hover with the stage", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad-selection-fixture");
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const list = page.getByRole("listbox", { name: "Meshes and cockpits" });
  const rows = list.getByRole("option");
  await expect(rows).toHaveText(["Aegis cockpit", "Hull"]);
  const stage = page.getByRole("listbox", { name: "Model meshes" });
  const hullShape = stage.locator('[data-mesh-id="body"] polygon');

  await rows.nth(1).click();
  await expect(list).toBeFocused();
  await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(stage.locator(".frame")).toHaveCount(1);
  await rows.nth(0).click({ modifiers: ["Shift"] });
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(stage.locator(".frame")).toHaveCount(2);
  await rows.nth(0).click({ modifiers: ["Shift"] });
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "false");

  // Keys select along the rows as shown and stop at the ends.
  await page.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(rows.nth(1)).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");

  await rows.nth(1).hover();
  await expect(hullShape).toHaveClass(/hovered/);
  await page.mouse.move(0, 0);
  await expect(hullShape).not.toHaveClass(/hovered/);
});

test("Raise reorders the rows and keeps the selection", async ({ page }) => {
  await page.goto("/lab/ship-cad-selection-fixture");
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const list = page.getByRole("listbox", { name: "Meshes and cockpits" });
  const rows = list.getByRole("option");
  await rows.nth(1).click();
  await page.getByRole("button", { name: "Raise" }).click();
  await expect(rows).toHaveText(["Hull", "Aegis cockpit"]);
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
});

test("a selected empty mesh shows the marker, and renames keep the layer", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const stage = page.getByRole("listbox", { name: "Model meshes" });
  const list = page.getByRole("listbox", { name: "Meshes and cockpits" });
  const rows = list.getByRole("option");
  await page.getByRole("button", { name: "Add mesh" }).click();
  await expect(rows).toHaveText(["Mesh 2", "Hull"]);
  const marker = stage.locator(".empty-marker");
  await expect(marker).toHaveCount(1);
  await expect(stage.locator(".frame")).toHaveCount(0);
  await rows.nth(0).hover();
  await expect(marker).toHaveClass(/hovered/);
  await rows.nth(1).click();
  await expect(marker).toHaveCount(0);

  // Enter commits the trimmed text; Escape and blank text keep the name.
  const field = page.getByRole("textbox", { name: "Name" });
  await rows.nth(0).dblclick();
  await expect(field).toBeFocused();
  await expect(field).toHaveJSProperty("selectionStart", 0);
  await field.fill("  Port fin  ");
  await page.keyboard.press("Enter");
  await expect(rows.nth(0)).toHaveText("Port fin");
  await expect(list).toBeFocused();
  await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await field.fill("Keel");
  await page.keyboard.press("Escape");
  await expect(rows.nth(0)).toHaveText("Port fin");
  await expect(list).toBeFocused();
  await page.keyboard.press("Enter");
  await field.fill("   ");
  await page.keyboard.press("Enter");
  await expect(rows.nth(0)).toHaveText("Port fin");
  await expect(rows).toHaveCount(2);

  // Leaving the field commits it and leaves focus where the user moved it.
  await page.keyboard.press("Enter");
  await field.fill("Fin");
  await page.keyboard.press("Tab");
  await expect(rows.nth(0)).toHaveText("Fin");
  await expect(field).toHaveCount(0);
  await expect(list).not.toBeFocused();
  await rows.nth(0).dblclick();
  await field.fill("Port fin");
  await stage.click({ position: { x: 5, y: 5 } });
  await expect(rows.nth(0)).toHaveText("Port fin");
  await expect(list).not.toBeFocused();

  await page.reload();
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  await expect(rows).toHaveText(["Port fin", "Hull"]);
});
