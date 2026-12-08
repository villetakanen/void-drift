import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

const rail = (page: Page, name: string) =>
  page.getByRole("radio", { name, exact: true });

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
  await expect(rail(page, "Select Surface")).toBeChecked();
  await page.mouse.move(x + 80, y, { steps: 4 });
  await page.mouse.up();
  await rail(page, "Select Node").click();
  await expect(handle).toHaveAttribute("aria-valuenow", mid ?? "");
});

test("stage selection and slider input do not leak into each other", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const selected = nodes.locator('[role="option"][aria-selected="true"]');
  const node = (id: string) => nodes.locator(`[data-node-id="body/${id}"]`);
  const width = page.getByRole("slider", { name: "Shoulder half-width" });
  const height = page.getByRole("slider", { name: "Z height" });
  const originalWidth = (await width.getAttribute("aria-valuenow")) ?? "";
  await node("port-shoulder").click();
  await node("starboard-shoulder").click({ modifiers: ["Shift"] });
  await expect(selected).toHaveCount(2);
  await expect(width).toHaveAttribute("aria-valuenow", originalWidth);
  await height.focus();
  await page.keyboard.press("Escape");
  await expect(selected).toHaveCount(2);
  await expect(height).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(height).toHaveValue("0.5");
  await expect(selected).toHaveCount(2);
  await expect(width).toHaveAttribute("aria-valuenow", originalWidth);
});

test("overlapping layers pick the top target and leave the covered layer keyboard reachable", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad-selection-fixture");
  await rail(page, "Select Layer").click();
  const stage = page.getByRole("listbox", { name: "Layers on stage" });
  const cockpit = stage.getByRole("option", { name: "Advance visor Mk.1" });
  const body = stage.getByRole("option", { name: "Hull" });
  await stage.click({ position: await stagePoint(stage, 0, 0) });
  await expect(cockpit).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(body).toHaveAttribute("aria-selected", "true");
  await expect(cockpit).toHaveAttribute("aria-selected", "false");
});
