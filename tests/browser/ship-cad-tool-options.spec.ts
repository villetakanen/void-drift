import { expect, test } from "../helpers/local-browser";

test("restoring Options follows the edit target selected while collapsed", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const node = (id: string) => nodes.locator(`[data-node-id="body/${id}"]`);
  const height = page.getByRole("slider", { name: "Z height", exact: true });
  await node("spine").click();
  await height.fill("-2");
  await node("nose").click();
  const collapse = page.getByRole("button", { name: "Collapse Options" });
  await collapse.click();
  const restore = page.getByRole("button", { name: "Restore Options" });
  await expect(restore).toBeFocused();
  await node("spine").click();
  await restore.click();
  await expect(collapse).toBeFocused();
  await expect(height).toHaveValue("-2");
  await height.fill("-1");
  await node("nose").click();
  await expect(height).toHaveValue("0");
  await node("spine").click();
  await expect(height).toHaveValue("-1");

  await collapse.click();
  await expect(restore).toBeFocused();
  await page.keyboard.press("m");
  const layers = page.getByRole("listbox", { name: "Layers on stage" });
  await expect(layers).toBeVisible();
  await expect(layers).toBeFocused();
  await expect(collapse).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Options" }).getByRole("slider", {
      name: "Z height",
      exact: true,
    }),
  ).toHaveCount(0);
});
