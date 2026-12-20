import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import ShipCadEditor from "./ShipCadEditor.svelte";

test("surface shade commands follow selection", async ({ onTestFinished }) => {
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const editor = mount(ShipCadEditor, { target: host });
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
  });
  await page.getByRole("radio", { name: "Select Surface" }).click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  (surfaces.element() as HTMLElement).focus();
  await userEvent.keyboard("{Home}");
  const readout = () =>
    host.querySelector('[aria-label="Surface readout"]')?.textContent ?? "";
  const command = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  expect(readout()).toMatch(/Ramp stop\s*40/);
  await command("Lighter");
  expect(readout()).toMatch(/Ramp stop\s*50/);
  (surfaces.element() as HTMLElement).focus();
  await userEvent.keyboard("{End}");
  expect(readout()).toMatch(/Ramp stop\s*40/);
  await command("Darker");
  expect(readout()).toMatch(/Ramp stop\s*30/);
  await command("Auto");
  expect(readout()).toMatch(/Ramp stop\s*40/);
  (surfaces.element() as HTMLElement).focus();
  await userEvent.keyboard("{Home}");
  expect(readout()).toMatch(/Ramp stop\s*50/);
});
