import { expect, test } from "../helpers/local-browser";

// A temporary Color fallback must not overwrite the shared position or strand
// keyboard navigation when the remembered layer is unavailable.
test("Color preserves and shares the layer keyboard position", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await page.getByRole("button", { name: "Add mesh" }).click();
  const list = page.getByRole("listbox", { name: "Layers", exact: true });
  const hull = list.getByRole("option", { name: "Hull", exact: true });
  const mesh = list.getByRole("option", { name: "Mesh 2", exact: true });
  const cockpit = list.getByRole("option", {
    name: "Advance visor Mk.1",
    exact: true,
  });
  const hullId = (await hull.getAttribute("id")) as string;
  const cockpitId = (await cockpit.getAttribute("id")) as string;
  await cockpit.click();
  await expect(list).toHaveAttribute("aria-activedescendant", cockpitId);

  await page.getByRole("radio", { name: "Color", exact: true }).click();
  await expect(list).toHaveAttribute("aria-activedescendant", hullId);
  await expect(list.locator('[aria-selected="true"]')).toHaveCount(0);
  await list.focus();
  await cockpit.click({ force: true });
  await expect(list).toBeFocused();
  await expect(list.locator('[aria-selected="true"]')).toHaveCount(0);

  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(list).toHaveAttribute("aria-activedescendant", cockpitId);
  await page.getByRole("radio", { name: "Color", exact: true }).click();
  const stage = page.getByRole("listbox", { name: "Layers on stage" });
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect(stage).toBeFocused();
  await expect(mesh).toHaveAttribute("aria-selected", "true");
  await expect(list).toHaveAttribute(
    "aria-activedescendant",
    (await mesh.getAttribute("id")) as string,
  );
  await list.focus();
  await page.keyboard.press("ArrowDown");
  await expect(list).toBeFocused();
  await expect(hull).toHaveAttribute("aria-selected", "true");
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  await expect(mesh).toHaveAttribute("aria-selected", "true");
});
