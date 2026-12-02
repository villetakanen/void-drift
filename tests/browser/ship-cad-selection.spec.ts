import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// ShipCAD has one selection shared by the stage, rail and Tool options. No
// unit test wires those surfaces together, so a surface that quietly kept its
// own copy would ship unnoticed.
test("every ShipCAD surface shows the one selection", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  const rail = (name: string) => page.getByRole("radio", { name, exact: true });
  const selectedIn = (name: string) =>
    page
      .getByRole("listbox", { name })
      .locator('[role="option"][aria-selected="true"]');

  // The workspace opens on Select Node with the nose, the first node, alone
  // selected. Surface and Mesh, never used, activate with nothing selected.
  await expect(rail("Select Node")).toBeChecked();

  // The selection tools are one rail inside the Toolbar group, in order.
  const toolbar = page.getByRole("group", { name: "ShipCAD tools" });
  const modes = toolbar.getByRole("radiogroup", { name: "Selection mode" });
  await expect(modes).toHaveCount(1);
  const names = ["Select Node", "Select Surface", "Select Layer"];
  await expect(modes.getByRole("radio")).toHaveCount(names.length);
  for (const [index, name] of names.entries())
    await expect(modes.getByRole("radio").nth(index)).toHaveAccessibleName(
      name,
    );
  // Shortcuts are always on: the rail advertises them, and the workbench has
  // no status bar or Grid and Keys toggles.
  await expect(modes.locator(".hint kbd")).toHaveCount(3);
  await expect(page.getByLabel("Workspace status")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Grid" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Keys/ })).toHaveCount(0);

  await rail("Select Surface").click();
  await expect(selectedIn("Model surfaces")).toHaveCount(0);
  await rail("Select Layer").click();
  await expect(selectedIn("Layers on stage")).toHaveCount(0);

  // Clicking inside the body on the stage selects it; Escape clears it.
  const meshes = page.getByRole("listbox", { name: "Layers on stage" });
  const bodyOption = meshes.getByRole("option", { name: "Hull" });
  await meshes.click({ position: await stagePoint(meshes, 0, -10) });
  await expect(bodyOption).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(bodyOption).toHaveAttribute("aria-selected", "false");

  // Re-activating the active Select Layer tool, on the rail or with M,
  // changes no selection.
  await rail("Select Layer").click();
  await expect(rail("Select Layer")).toBeChecked();
  await expect(bodyOption).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("m");
  await expect(rail("Select Layer")).toBeChecked();
  await expect(bodyOption).toHaveAttribute("aria-selected", "false");

  // A surface selection survives a visit to Select Node.
  await rail("Select Surface").click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  const lastFace = surfaces.getByRole("option").last();
  await surfaces.focus();
  await page.keyboard.press("End");
  await expect(lastFace).toHaveAttribute("aria-selected", "true");
  await rail("Select Node").click();
  await rail("Select Surface").click();
  await expect(lastFace).toHaveAttribute("aria-selected", "true");

  // Escape clears the face on the stage.
  await surfaces.focus();
  await page.keyboard.press("Escape");
  await expect(selectedIn("Model surfaces")).toHaveCount(0);
});

const rail = (page: Page, name: string) =>
  page.getByRole("radio", { name, exact: true });
const checkedOnly = async (page: Page, name: string) => {
  for (const other of ["Select Node", "Select Surface", "Select Layer"])
    await expect(rail(page, other)).toBeChecked({ checked: other === name });
};

test("modes switch from the rail and the keyboard, and keep their selections", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");

  await rail(page, "Select Surface").click();
  await checkedOnly(page, "Select Surface");
  await page.keyboard.press("m");
  await checkedOnly(page, "Select Layer");
  await page.keyboard.press("N");
  await checkedOnly(page, "Select Node");

  // A selected face survives a round trip through another mode.
  await rail(page, "Select Surface").click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  const lastFace = surfaces.getByRole("option").last();
  await surfaces.focus();
  await page.keyboard.press("End");
  await expect(lastFace).toHaveAttribute("aria-selected", "true");
  await rail(page, "Select Layer").click();
  await rail(page, "Select Surface").click();
  await expect(lastFace).toHaveAttribute("aria-selected", "true");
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
    page.getByRole("listbox", { name: "Model nodes" }),
  ).toBeFocused();

  const collapse = page.getByRole("button", { name: "Collapse Tool options" });
  await collapse.focus();
  await page.keyboard.press("M");
  await checkedOnly(page, "Select Layer");
  await expect(collapse).toBeFocused();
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

// Guards input ownership: selection must never reshape the body, and Escape in
// Tool options must never clear stage selection. Pure selection tests cannot catch
// DOM focus, pointer interception or keyboard bubbling failures.
test("node selection owns stage input without leaking into body editing", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const selected = nodes.locator('[role="option"][aria-selected="true"]');
  const node = (id: string) => nodes.locator(`[data-node-id="body/${id}"]`);
  const width = page.getByRole("slider", { name: "Shoulder half-width" });
  const zHeight = page.getByRole("slider", { name: "Z height" });
  const originalWidth = (await width.getAttribute("aria-valuenow")) ?? "";
  await node("port-shoulder").click();
  await node("starboard-shoulder").click({ modifiers: ["Shift"] });
  await expect(selected).toHaveText([
    "body/port-shoulder",
    "body/starboard-shoulder",
  ]);
  await expect(nodes).toBeFocused();
  await expect(width).toHaveAttribute("aria-valuenow", originalWidth);
  await zHeight.focus();
  await page.keyboard.press("Escape");
  await expect(selected).toHaveCount(2);
  await expect(zHeight).toBeFocused();
  await node("port-shoulder").click({ modifiers: ["Shift"] });
  await node("starboard-shoulder").click({ modifiers: ["Shift"] });
  await expect(selected).toHaveCount(0);
  await node("nose").click();
  await page.keyboard.press("ArrowRight");
  await expect(selected).toHaveText(["body/port-shoulder"]);
  await page.keyboard.press("ArrowLeft");
  await expect(selected).toHaveText(["body/nose"]);
  await expect(width).toHaveAttribute("aria-valuenow", originalWidth);
  await node("port-shoulder").click({ modifiers: ["Shift"] });
  // Inside the body, away from all nodes.
  const miss = await stagePoint(nodes, 0, -10);
  await nodes.click({ position: miss, modifiers: ["Shift"] });
  await expect(selected).toHaveCount(2);
  await nodes.click({ position: miss });
  await expect(selected).toHaveCount(0);
  await node("nose").click();
  await node("port-shoulder").hover();
  await expect(node("port-shoulder")).toHaveClass(/hovered/);
  await expect(node("nose")).toHaveClass(/selected/);
  await zHeight.hover();
  await expect(nodes.locator(".hovered")).toHaveCount(0);
  await node("nose").hover();
  await expect(node("nose")).toHaveClass(/selected.*hovered|hovered.*selected/);
  await nodes.focus();
  await page.keyboard.press("s");
  await expect(
    page.getByRole("listbox", { name: "Model surfaces" }),
  ).toBeFocused();
  await page.keyboard.press("n");
  await expect(nodes).toBeFocused();
  await expect(selected).toHaveText(["body/nose"]);
  await expect(nodes.locator(".hovered")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(selected).toHaveCount(0);
  await expect(nodes).toBeFocused();
});

// Guard the remembered keyboard position across pointer deselection, and the
// shared hit result across hover/click. These cross DOM and selection state.
test("surface picking keeps hover, selection and keyboard position coherent", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1281, height: 720 });
  await page.goto("/lab/ship-cad");
  await rail(page, "Select Surface").click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  const options = surfaces.getByRole("option");
  const selected = surfaces.locator('[role="option"][aria-selected="true"]');
  const polygons = surfaces.locator("polygon");
  const pick = async (x: number, y: number, shift = false) =>
    surfaces.click({
      position: await stagePoint(surfaces, x, y),
      modifiers: shift ? ["Shift"] : [],
    });
  // Nose-to-spine seam: the last drawn face wins for hover and click.
  await pick(0, -10);
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(polygons.last()).toHaveClass(/hovered/);
  await expect(surfaces).toBeFocused();
  // Independently select mirrored first/last faces, then remove the first.
  await pick(-4, -8, true);
  await expect(selected).toHaveCount(2);
  await pick(4, -8, true);
  await expect(selected).toHaveCount(1);
  // Deselecting the last face must not move the position from the first.
  await page.keyboard.press("ArrowRight");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await pick(4, -8, true);
  await page.keyboard.press("n");
  await page.keyboard.press("s");
  await expect(selected).toHaveCount(2);
  await expect(surfaces.locator(".hovered")).toHaveCount(0);
  // Surface currently has no text-entry pane. A nested input exercises the
  // bubbling boundary without coupling this guard to future inspector fields.
  await surfaces.evaluate((element) => {
    const input = document.createElement("input");
    input.setAttribute("aria-label", "Selection guard text entry");
    element.append(input);
    input.focus();
  });
  await page.keyboard.press("Escape");
  await expect(selected).toHaveCount(2);
  await page
    .getByRole("textbox", { name: "Selection guard text entry" })
    .evaluate((element) => element.remove());
  await pick(-4, -8, true);
  await pick(4, -8, true);
  await expect(selected).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await surfaces.click({ position: { x: 5, y: 5 }, modifiers: ["Shift"] });
  await expect(selected).toHaveCount(1);
  await expect(surfaces.locator(".hovered")).toHaveCount(0);
  await surfaces.click({ position: { x: 5, y: 5 } });
  await expect(selected).toHaveCount(0);
  await page.keyboard.press(" ");
  await expect(selected).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await rail(page, "Select Node").hover();
  await expect(surfaces.locator(".hovered")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(selected).toHaveCount(0);
  await expect(surfaces).toBeFocused();
  await expect(rail(page, "Select Surface")).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
});

// A real overlap can otherwise silently make the covered body unreachable or
// lose one member of a multi-selection.
test("mesh selection keeps overlapping cockpit and body independently reachable", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad-selection-fixture");
  await rail(page, "Select Layer").click();
  const stage = page.getByRole("listbox", { name: "Layers on stage" });
  const box = await stage.boundingBox();
  if (!box) throw new Error("Missing stage");
  const origin = await stagePoint(stage, 0, 0);
  const x = box.x + origin.x;
  const y = box.y + origin.y;
  const cockpit = stage.getByRole("option", { name: "Aegis cockpit" });
  const body = stage.getByRole("option", { name: "Hull" });
  const cockpitShape = stage.locator('[data-mesh-id="cockpit"] polygon');
  const status = page.getByRole("status").filter({ hasText: "Active layer:" });
  await expect(status).toHaveText("Active layer: Hull");
  await expect(cockpitShape).not.toHaveClass(/selected|hovered/);
  await page.mouse.move(x, y);
  await expect(cockpitShape).toHaveClass(/hovered/);
  await expect(cockpitShape).not.toHaveClass(/selected/);
  await page.mouse.click(x, y);
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await expect(cockpitShape).toHaveClass(/selected/);
  await expect(cockpitShape).toHaveClass(/hovered/);
  await expect(status).toHaveText("Active layer: Aegis cockpit");
  // Panning after selecting must re-hit-test the stationary pointer.
  await page.mouse.wheel(0, 80);
  await expect(cockpitShape).not.toHaveClass(/hovered/);
  await page.mouse.wheel(0, -80);
  await expect(cockpitShape).toHaveClass(/hovered/);
  await page.mouse.move(box.x - 10, box.y + 5);
  await expect(cockpitShape).toHaveClass(/selected/);
  await expect(cockpitShape).not.toHaveClass(/hovered/);
  // The cockpit's empty bounding-box corner picks the body underneath.
  const cockpitCorner = await stagePoint(stage, 2.9, -7.9);
  await page.mouse.move(box.x + cockpitCorner.x, box.y + cockpitCorner.y);
  await expect(cockpitShape).not.toHaveClass(/hovered/);
  // An unrelated text control cannot dispatch the stage Escape handler.
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.setAttribute("aria-label", "Fixture text");
    document.body.append(input);
  });
  await page.getByRole("textbox", { name: "Fixture text" }).focus();
  await page.keyboard.press("Escape");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await stage.focus();
  await page.keyboard.press("ArrowUp");
  await expect(body).toHaveAttribute("aria-selected", "true");
  await expect(cockpit).toHaveAttribute("aria-selected", "false");
  await expect(status).toHaveText("Active layer: Hull");
  await page.keyboard.down("Shift");
  await page.mouse.click(x, y);
  await page.keyboard.up("Shift");
  await expect(stage.locator(".frame")).toHaveCount(2);
  await expect(status).toHaveText("Active layer: Aegis cockpit");
  await expect(body).toHaveAttribute("aria-selected", "true");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(status).toHaveText("Active layer: Aegis cockpit");
  await page.keyboard.press("Enter");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  // Shift-deselecting the last mesh keeps the keyboard position.
  await page.keyboard.down("Shift");
  await page.mouse.click(x, y);
  await page.keyboard.up("Shift");
  await expect(cockpit).toHaveAttribute("aria-selected", "false");
  await expect(status).toHaveText("Active layer: Aegis cockpit");
  await page.keyboard.press("Space");
  await expect(cockpit).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Enter");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  // An empty body bounding-box corner clears hover, Shift preserves selection,
  // and an ordinary click clears it.
  const corner = await stagePoint(stage, 13, -23);
  const cornerX = box.x + corner.x;
  const cornerY = box.y + corner.y;
  await page.mouse.move(cornerX, cornerY);
  await expect(stage.locator(".hovered")).toHaveCount(0);
  await page.keyboard.down("Shift");
  await page.mouse.click(cornerX, cornerY);
  await page.keyboard.up("Shift");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await page.mouse.click(cornerX, cornerY);
  await expect(cockpit).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Enter");
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await page.mouse.move(x, y);
  await expect(cockpitShape).toHaveClass(/hovered/);
  await rail(page, "Select Surface").click();
  await expect(status).toHaveText("Active layer: Aegis cockpit");
  await rail(page, "Select Layer").click();
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await expect(stage.locator(".hovered")).toHaveCount(0);
});
