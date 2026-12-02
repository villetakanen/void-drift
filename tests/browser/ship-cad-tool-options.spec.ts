import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";

// Tool options edits the model through the shared selection. These guards
// cross DOM focus, the native range input and live model updates, which the
// pure node-position tests cannot reach.

const setup = async (page: Page) => {
  await page.goto("/lab/ship-cad");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const sheet = page.getByRole("complementary", { name: "Tool options" });
  return {
    nodes,
    sheet,
    zHeight: page.getByRole("slider", { name: "Z height", exact: true }),
    x: page.getByRole("slider", { name: "X", exact: true }),
    y: page.getByRole("slider", { name: "Y", exact: true }),
    node: (id: string) => nodes.locator(`[data-node-id="body/${id}"]`),
    selected: nodes.locator('[role="option"][aria-selected="true"]'),
    rail: (name: string) => page.getByRole("radio", { name, exact: true }),
  };
};

// Each face's LCH step, read from the surface stage options.
const faceSteps = async (page: Page) => {
  await page
    .getByRole("radio", { name: "Select Surface", exact: true })
    .click();
  const steps = await page
    .getByRole("listbox", { name: "Model surfaces" })
    .getByRole("option")
    .allTextContents();
  await page.getByRole("radio", { name: "Select Node", exact: true }).click();
  return steps;
};

test("Z height sets one node, moves mirror twins and shows Mixed", async ({
  page,
}) => {
  const { sheet, zHeight, node, selected } = await setup(page);
  await expect(
    sheet.getByRole("heading", { name: "Tool options" }),
  ).toBeVisible();
  await expect(
    sheet.getByRole("heading", { name: "Select Node" }),
  ).toBeVisible();

  // Nothing is selected on open; the nose is at z = 0.
  await expect(selected).toHaveCount(0);
  await node("nose").click();
  await expect(selected).toHaveText(["body/nose"]);
  await expect(zHeight).toHaveAttribute("aria-valuetext", "0.0 u");
  await zHeight.fill("3");
  await expect(zHeight).toHaveAttribute("aria-valuetext", "3.0 u");

  // A spine ridge crosses a shade step; lowering it restores the flat shading.
  const flatSteps = await faceSteps(page);
  await node("spine").click();
  await zHeight.fill("6");
  expect(await faceSteps(page)).not.toEqual(flatSteps);
  await node("spine").click();
  await zHeight.fill("0");
  expect(await faceSteps(page)).toEqual(flatSteps);

  // The port shoulder's twin follows; only the port shoulder is selected.
  await node("port-shoulder").click();
  await expect(zHeight).toHaveAttribute("aria-valuetext", "0.0 u");
  await zHeight.fill("2");
  await expect(selected).toHaveText(["body/port-shoulder"]);
  await node("starboard-shoulder").click({ modifiers: ["Shift"] });
  await expect(zHeight).toHaveAttribute("aria-valuetext", "2.0 u");
  await node("starboard-shoulder").click();
  await expect(zHeight).toHaveAttribute("aria-valuetext", "2.0 u");

  // Nose at 4 and port shoulder at 1 read Mixed, knob at 2.5.
  await node("nose").click();
  await zHeight.fill("4");
  await node("port-shoulder").click();
  await zHeight.fill("1");
  await node("nose").click({ modifiers: ["Shift"] });
  await expect(zHeight).toHaveAttribute("aria-valuetext", "Mixed");
  // X, Y and Z height all differ between the nose and the shoulder.
  await expect(sheet.getByText("Mixed", { exact: true })).toHaveCount(3);
  await expect(zHeight).toHaveValue("2.5");

  // ArrowUp steps from the knob and sets every selected node and twin.
  await zHeight.focus();
  await page.keyboard.press("ArrowUp");
  await expect(zHeight).toHaveAttribute("aria-valuetext", "3.0 u");
  for (const id of ["nose", "port-shoulder", "starboard-shoulder"]) {
    await node(id).click();
    await expect(zHeight).toHaveAttribute("aria-valuetext", "3.0 u");
  }
  // Every other node kept its height.
  await node("spine").click();
  await expect(zHeight).toHaveAttribute("aria-valuetext", "0.0 u");
});

test("Node options are disabled without a node and follow a stage click", async ({
  page,
}) => {
  const { nodes, sheet, x, y, zHeight, node } = await setup(page);
  await node("port-wing-tip").click();
  await zHeight.fill("1.5");
  await nodes.focus();
  await page.keyboard.press("Escape");
  const names = await sheet
    .getByRole("slider")
    .evaluateAll((inputs) =>
      inputs.map((input) =>
        input instanceof HTMLInputElement
          ? input.labels?.[0]?.textContent?.trim()
          : undefined,
      ),
    );
  expect(names.slice(0, 3)).toEqual(["X", "Y", "Z height"]);
  for (const slider of [x, y, zHeight]) {
    await expect(slider).toBeDisabled();
    await expect(slider).toHaveAttribute("aria-valuetext", "No value");
  }
  await node("port-wing-tip").click();
  for (const slider of [x, y, zHeight]) await expect(slider).toBeEnabled();
  await expect(zHeight).toHaveAttribute("aria-valuetext", "1.5 u");
});

test("each tool shows its own options and keeps the node selection", async ({
  page,
}) => {
  const { sheet, zHeight, node, selected, rail } = await setup(page);
  await node("nose").click();
  await node("spine").click({ modifiers: ["Shift"] });
  await rail("Select Surface").click();
  await expect(
    sheet.getByRole("heading", { name: "Select Surface" }),
  ).toBeVisible();
  await expect(
    sheet.getByRole("group", { name: "Surface options" }).getByRole("button"),
  ).toHaveText(["Link", "Unlink"]);
  await expect(sheet.getByText("No options")).toHaveCount(0);
  await expect(zHeight).toHaveCount(0);
  await rail("Select Layer").click();
  await expect(sheet.getByRole("heading", { name: "Layers" })).toBeVisible();
  await expect(
    sheet.getByRole("group", { name: "Layers" }).getByRole("button"),
  ).toHaveText(["Add mesh", "Add cockpit", "Raise", "Lower", "Remove cockpit"]);
  await expect(sheet.getByText("No options")).toHaveCount(0);
  await rail("Select Node").click();
  await expect(selected).toHaveText(["body/nose", "body/spine"]);
  await expect(zHeight).toHaveAttribute("aria-valuetext", "0.0 u");
});

test("collapse and restore keep the tool and follow the selection", async ({
  page,
}) => {
  const { nodes, zHeight, node, selected, rail } = await setup(page);
  await node("spine").click();
  await zHeight.fill("-2");
  await node("nose").click();
  const before = await nodes.boundingBox();
  await page.getByRole("button", { name: "Collapse Tool options" }).click();
  const restore = page.getByRole("button", { name: "Restore Tool options" });
  await expect(restore).toBeFocused();
  await expect(zHeight).toBeHidden();
  const after = await nodes.boundingBox();
  if (!before || !after) throw new Error("stage not laid out");
  expect(after.width).toBeGreaterThan(before.width);
  await expect(rail("Select Node")).toBeChecked();
  await expect(selected).toHaveText(["body/nose"]);

  await node("spine").click();
  await restore.click();
  await expect(zHeight).toHaveAttribute("aria-valuetext", "-2.0 u");
  const collapse = page.getByRole("button", { name: "Collapse Tool options" });
  await expect(collapse).toBeFocused();
  await collapse.click();
  await page.keyboard.press("m");
  const layersStage = page.getByRole("listbox", { name: "Layers on stage" });
  await expect(layersStage).toBeFocused();
  await expect(collapse).toBeVisible();
  const layers = page.getByRole("listbox", { name: "Layers", exact: true });
  await expect(layers.getByRole("option", { selected: true })).toHaveCount(0);
  const position = await layers.getAttribute("aria-activedescendant");
  await collapse.click();
  await page.keyboard.press("m");
  await expect(layersStage).toBeFocused();
  await expect(layers).toHaveAttribute(
    "aria-activedescendant",
    position as string,
  );
  await expect(layers.getByRole("option", { selected: true })).toHaveCount(0);
  await collapse.click();
  await rail("Select Layer").click();
  await expect(rail("Select Layer")).toBeFocused();
  await expect(collapse).toBeVisible();
  await collapse.click();
  await layersStage.focus();
  await page.keyboard.press("m");
  await expect(layersStage).toBeFocused();
  await expect(collapse).toBeVisible();
});

test("Z height keeps its range keys and Escape, and S hands focus to the stage", async ({
  page,
}) => {
  const { zHeight, selected, rail, node } = await setup(page);
  await node("nose").click();
  await zHeight.focus();
  await page.keyboard.press("ArrowUp");
  await expect(zHeight).toHaveValue("0.5");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(zHeight).toHaveValue("-0.5");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await expect(zHeight).toHaveValue("12");
  await page.keyboard.press("Home");
  await expect(zHeight).toHaveValue("-12");
  await page.keyboard.press("Escape");
  await expect(zHeight).toHaveValue("-12");
  await expect(zHeight).toBeFocused();
  await expect(selected).toHaveText(["body/nose"]);
  await expect(rail("Select Node")).toBeChecked();

  await page.keyboard.press("s");
  await expect(rail("Select Surface")).toBeChecked();
  await expect(zHeight).toHaveCount(0);
  await expect(
    page.getByRole("listbox", { name: "Model surfaces" }),
  ).toBeFocused();
});

test("X and Y move a node and its mirror twin", async ({ page }) => {
  const { x, y, zHeight, node, selected } = await setup(page);
  await node("port-shoulder").click();
  await expect(x).toHaveAttribute("aria-valuetext", "14.00 u");
  await x.fill("10");
  await expect(x).toHaveAttribute("aria-valuetext", "10.00 u");
  await expect(y).toHaveAttribute("aria-valuetext", "0.00 u");
  await expect(zHeight).toHaveAttribute("aria-valuetext", "0.0 u");
  await expect(selected).toHaveText(["body/port-shoulder"]);
  await expect(node("port-shoulder")).toHaveAttribute("cx", "-10");
  await expect(node("starboard-shoulder")).toHaveAttribute("cx", "10");
  await node("starboard-shoulder").click({ modifiers: ["Shift"] });
  await expect(x).toHaveAttribute("aria-valuetext", "10.00 u");

  await node("port-wing-tip").click();
  await y.fill("15");
  await expect(node("port-wing-tip")).toHaveAttribute("cy", "15");
  await expect(node("starboard-wing-tip")).toHaveAttribute("cy", "15");
  await expect(node("starboard-wing-tip")).toHaveAttribute("cx", "7");
  await expect(node("port-wing-tip")).toHaveAttribute("cx", "-7");
});

test("X is locked while a centreline node is selected", async ({ page }) => {
  const { x, y, zHeight, node } = await setup(page);
  await node("nose").click();
  await expect(x).toBeDisabled();
  await expect(x).toHaveAttribute("aria-valuetext", "0.00 u");
  await expect(y).toBeEnabled();
  await expect(zHeight).toBeEnabled();
  await node("port-shoulder").click({ modifiers: ["Shift"] });
  await expect(x).toBeDisabled();
  await expect(x).toHaveAttribute("aria-valuetext", "Mixed");
  await node("nose").click({ modifiers: ["Shift"] });
  await expect(x).toBeEnabled();
  await expect(x).toHaveAttribute("aria-valuetext", "14.00 u");
});

test("X applies the closest valid position", async ({ page }) => {
  const { x, node } = await setup(page);
  await node("port-wing-root").click();
  await expect(x).toHaveAttribute("aria-valuetext", "4.00 u");
  // Click the track at 9: the native thumb is 16px wide.
  const box = await x.boundingBox();
  if (!box) throw new Error("X not laid out");
  await page.mouse.click(
    box.x + 8 + ((box.width - 16) * 9) / 64,
    box.y + box.height / 2,
  );
  await expect(x).toHaveAttribute("aria-valuetext", "6.75 u");
  await expect(x).toHaveValue("6.75");
  await expect(node("port-wing-root")).toHaveAttribute("cx", "-6.75");
  await expect(node("starboard-wing-root")).toHaveAttribute("cx", "6.75");

  await node("port-transom").click();
  await x.focus();
  await page.keyboard.press("Home");
  await expect(x).toHaveAttribute("aria-valuetext", "0.25 u");
  await expect(node("port-transom")).toHaveAttribute("cx", "-0.25");
  await expect(node("starboard-transom")).toHaveAttribute("cx", "0.25");
});

test("X sets mixed positions to one distance and keeps Y mixed", async ({
  page,
}) => {
  const { x, y, node } = await setup(page);
  await node("port-shoulder").click();
  await node("port-wing-tip").click({ modifiers: ["Shift"] });
  await expect(x).toHaveAttribute("aria-valuetext", "Mixed");
  await expect(x).toHaveValue("10.5");
  await expect(y).toHaveAttribute("aria-valuetext", "Mixed");
  await expect(y).toHaveValue("6.5");
  await x.fill("9");
  await expect(x).toHaveAttribute("aria-valuetext", "9.00 u");
  await expect(y).toHaveAttribute("aria-valuetext", "Mixed");
  for (const id of ["shoulder", "wing-tip"]) {
    await expect(node(`port-${id}`)).toHaveAttribute("cx", "-9");
    await expect(node(`starboard-${id}`)).toHaveAttribute("cx", "9");
  }

  // Start from the seed for this independent mixed-selection case.
  await page.evaluate(() =>
    localStorage.removeItem("void-drift.ship-cad.model"),
  );
  await page.reload();
  await node("port-wing-root").click();
  await node("port-shoulder").click({ modifiers: ["Shift"] });
  await x.fill("9");
  await expect(x).toHaveAttribute("aria-valuetext", "6.75 u");
  for (const id of ["shoulder", "wing-root"]) {
    await expect(node(`port-${id}`)).toHaveAttribute("cx", "-6.75");
    await expect(node(`starboard-${id}`)).toHaveAttribute("cx", "6.75");
  }
});

test("X and Y step from the keyboard", async ({ page }) => {
  const { x, y, node } = await setup(page);
  await node("port-shoulder").click();
  await x.focus();
  await page.keyboard.press("ArrowUp");
  await expect(node("port-shoulder")).toHaveAttribute("cx", "-14.25");
  await expect(node("starboard-shoulder")).toHaveAttribute("cx", "14.25");
  await y.focus();
  await page.keyboard.press("ArrowDown");
  await expect(node("port-shoulder")).toHaveAttribute("cy", "-0.25");
  await expect(node("starboard-shoulder")).toHaveAttribute("cy", "-0.25");
});

test("the shoulder handle follows the shoulder and shares X's limits", async ({
  page,
}) => {
  const { x, y, node } = await setup(page);
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  await node("port-shoulder").click();
  await x.fill("10");
  await y.fill("2");
  await expect(handle).toHaveAttribute("aria-valuenow", "10");
  const shoulder = await node("starboard-shoulder").boundingBox();
  const box = await handle.boundingBox();
  if (!shoulder || !box) throw new Error("handle not laid out");
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  expect(Math.abs(centre.x - (shoulder.x + shoulder.width / 2))).toBeLessThan(
    1,
  );

  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x + 13, centre.y, { steps: 3 });
  const dragged = Number(await handle.getAttribute("aria-valuenow"));
  expect(dragged).toBeGreaterThan(10);
  expect((dragged * 4) % 1).toBe(0);
  await expect(x).toHaveAttribute("aria-valuetext", `${dragged.toFixed(2)} u`);
  await expect(node("starboard-shoulder")).toHaveAttribute("cy", "2");
  // Aft of the spine at y = 2, a shoulder nearer than 14/13 from the
  // centreline would fold its wing-tip face: the drag stops at 1.25.
  await page.mouse.move(centre.x - 400, centre.y, { steps: 4 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "1.25");
  await expect(node("starboard-shoulder")).toHaveAttribute("cx", "1.25");
});

test("dragging the handle past the centreline stops 0.25 from it", async ({
  page,
}) => {
  const { node } = await setup(page);
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  const box = await handle.boundingBox();
  if (!box) throw new Error("handle not laid out");
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x - 400, centre.y, { steps: 4 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", "0.25");
  await expect(node("port-shoulder")).toHaveAttribute("cx", "-0.25");
  await expect(node("starboard-shoulder")).toHaveAttribute("cx", "0.25");
});

test("overflowing options scroll in the pane while Backdrop stays at the bottom", async ({
  page,
}) => {
  const { sheet, zHeight } = await setup(page);
  const pane = sheet.locator(".tool-pane");
  const backdrop = sheet.locator("section").filter({
    has: page.getByRole("heading", { name: "Backdrop", exact: true }),
  });
  const bottomGap = async () => {
    const [s, b] = await Promise.all([
      sheet.boundingBox(),
      backdrop.boundingBox(),
    ]);
    if (!s || !b) throw new Error("sheet not laid out");
    return s.y + s.height - (b.y + b.height);
  };
  // With room to spare, the pane fills the space above Backdrop.
  expect(await bottomGap()).toBeLessThan(2);

  // Make the options taller than the space above Backdrop.
  const backdropBox = await backdrop.boundingBox();
  if (!backdropBox) throw new Error("Backdrop not laid out");
  const header = 140;
  await page.setViewportSize({
    width: 1280,
    height: Math.ceil(backdropBox.height + header + 60),
  });
  const overflow = await pane.evaluate(
    (el) => el.scrollHeight - el.clientHeight,
  );
  expect(overflow).toBeGreaterThan(0);
  const before = await backdrop.boundingBox();
  await zHeight.scrollIntoViewIfNeeded();
  await pane.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(sheet.getByRole("button", { name: "Unlock" })).toBeInViewport();
  expect(await backdrop.boundingBox()).toEqual(before);
  expect(await bottomGap()).toBeLessThan(2);
  // Only the pane scrolled: the sheet body stayed put.
  expect(await pane.evaluate((el) => el.closest(".body")?.scrollTop ?? 0)).toBe(
    0,
  );
});
