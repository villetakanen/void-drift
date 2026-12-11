import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import ShipCadEditor from "./ShipCadEditor.svelte";

test("Supply the workbench sheets", async ({ onTestFinished }) => {
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const editor = mount(ShipCadEditor, {
    target: host,
    props: { draftEnabled: false },
  });
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
  });

  const designs = page.getByRole("complementary", { name: "Designs" });
  await expect
    .element(designs.getByRole("button", { name: "Add a Design" }))
    .toBeVisible();

  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Restore Stage").click();
  const stage = page.getByRole("complementary", { name: "Stage" });
  const practiceSky = stage.getByLabelText("Practice sky");
  await expect.element(practiceSky).not.toBeChecked();
  await practiceSky.click();
  await button("Collapse Stage").click();
  await page.getByRole("radio", { name: "Select Surface" }).click();

  const options = page.getByRole("complementary", { name: "Options" });
  await expect
    .element(options.getByRole("button", { name: "Link", exact: true }))
    .toBeVisible();
  expect(host.querySelector('[data-backdrop-layer="sky"]')).toBeVisible();
  await button("Restore Stage").click();
  await expect.element(practiceSky).toBeChecked();
});
