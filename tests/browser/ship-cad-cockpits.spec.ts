import { expect, test } from "../helpers/local-browser";

// Autosave must retain authored names, ordering and removals across startup.
test("cockpit names, ordering and removals survive reload", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const list = page.getByRole("listbox", { name: "Layers", exact: true });
  const rows = list.getByRole("option");
  const labels = rows.locator(":scope > span:first-child");
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await page
    .getByRole("radiogroup", { name: "Cockpit" })
    .getByText("Daehan")
    .click();
  await expect(
    list.getByRole("option", { name: "Daehan cockpit" }),
  ).toBeVisible();
  await list.getByRole("option", { name: "Daehan cockpit" }).click();
  await list.press("Enter");
  await page.getByRole("textbox", { name: "Name" }).fill("Bridge");
  await page.getByRole("textbox", { name: "Name" }).press("Enter");
  await page
    .getByRole("radiogroup", { name: "Cockpit" })
    .getByText("Aegis/Advance Mk.2")
    .click();
  await expect(list.getByRole("option", { name: "Bridge" })).toBeVisible();
  await page.getByRole("button", { name: "Lower" }).click();
  await expect(labels).toHaveText(["Hull", "Bridge"]);
  await page.reload();
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(labels).toHaveText(["Hull", "Bridge"]);
  await list.getByRole("option", { name: "Bridge" }).click();
  await expect(
    page.getByRole("radio", { name: "Aegis/Advance Mk.2" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Raise" }).click();
  await expect(labels).toHaveText(["Bridge", "Hull"]);
  await page.getByRole("button", { name: "Remove cockpit" }).click();
  await expect(labels).toHaveText(["Hull"]);
  await expect(rows.first()).toHaveAccessibleDescription("Editing");
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await list.getByRole("option", { name: "Aegis cockpit" }).click();
  await list.press("Delete");
  await page.reload();
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(labels).toHaveText(["Hull"]);
});

test("mixed cockpit edits cannot change a selected mesh", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const list = page.getByRole("listbox", { name: "Layers", exact: true });
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await page
    .getByRole("radiogroup", { name: "Cockpit" })
    .getByText("Daehan")
    .click();
  await page
    .getByRole("slider", { name: "X", exact: true })
    .press("ArrowRight");
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await list
    .getByRole("option", { name: "Daehan cockpit" })
    .click({ modifiers: ["Shift"] });
  await expect(page.getByText("Mixed", { exact: true })).toHaveCount(2);
  await list
    .getByRole("option", { name: "Hull" })
    .click({ modifiers: ["Shift"] });
  await expect(
    page.getByRole("radio", { name: "Aegis", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("slider", { name: "X", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Remove cockpit" }),
  ).toHaveAttribute("aria-disabled", "true");
});

test("switching tools cancels a live cockpit drag", async ({ page }) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await page.getByRole("button", { name: "Add cockpit" }).click();
  const stage = page.getByRole("listbox", { name: "Layers on stage" });
  const frame = stage.locator(".frame");
  const box = await frame.boundingBox();
  if (!box) throw new Error("cockpit frame missing");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2);
  const x = page.getByRole("slider", { name: "X", exact: true });
  await expect(x).not.toHaveValue("0");
  await page.keyboard.press("n");
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2);
  await page.mouse.up();
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(x).toHaveValue("3");
});
