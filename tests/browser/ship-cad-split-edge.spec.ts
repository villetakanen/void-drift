import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

test("a moved split node retains its lock and position after reload", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await expect(nodes.locator("circle[data-node-id]").first()).toBeVisible();
  const originalIds = await nodes
    .locator("circle[data-node-id]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-node-id")));
  await nodes.focus();
  await page.keyboard.press("e");
  const split = page.getByRole("listbox", { name: "Split Edge stage" });
  await split.click({ position: await stagePoint(split, -7, -12) });
  await page.keyboard.press("n");
  const ids = await nodes
    .locator("circle[data-node-id]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-node-id")));
  const nodeId = ids.find((id) => id && !originalIds.includes(id));
  if (!nodeId) throw new Error("Missing split node");
  const node = nodes.locator(`[data-node-id="${nodeId}"]`);
  await node.click();
  const x = page.getByRole("slider", { name: "X", exact: true });
  const y = page.getByRole("slider", { name: "Y", exact: true });
  const z = page.getByRole("slider", { name: "Z height", exact: true });
  const slide = page.getByRole("slider", { name: "Slide", exact: true });
  for (const control of [x, y, z]) await expect(control).toBeDisabled();
  const before = await node.getAttribute("cx");
  await slide.fill("60");
  await expect(node).not.toHaveAttribute("cx", before ?? "");
  const movedX = (await node.getAttribute("cx")) ?? "";
  const movedY = (await node.getAttribute("cy")) ?? "";
  await page.reload();
  await expect(node).toHaveAttribute("cx", movedX);
  await expect(node).toHaveAttribute("cy", movedY);
  await node.click();
  for (const control of [x, y, z]) await expect(control).toBeDisabled();
  await expect(slide).toBeEnabled();
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(node).toHaveAttribute("cx", movedX);
  await expect(node).toHaveAttribute("cy", movedY);
  for (const control of [x, y, z]) await expect(control).toBeEnabled();
});
