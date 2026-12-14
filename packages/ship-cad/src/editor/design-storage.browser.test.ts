import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { LIBRARY_KEY, NUMERIC_LIBRARY_KEY } from "./design-storage";
import ShipCadEditor from "./ShipCadEditor.svelte";

test("Keep edits and design switches live after a refused source read, then restore the original library on reopening", async ({
  onTestFinished,
}) => {
  const numeric = JSON.stringify({
    version: 0,
    parts: [{ kind: "mesh", id: "original", name: "Original" }],
    nodes: [],
    faces: [],
    panels: [],
  });
  const source = JSON.stringify({
    version: 1,
    active: 7,
    designs: [{ id: 7, model: numeric }],
  });
  const previous = [LIBRARY_KEY, NUMERIC_LIBRARY_KEY].map(
    (key) => [key, localStorage.getItem(key)] as const,
  );
  localStorage.removeItem(LIBRARY_KEY);
  localStorage.setItem(NUMERIC_LIBRARY_KEY, source);
  const getItem = Storage.prototype.getItem;
  const read = vi
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation(function (this: Storage, key: string) {
      if (key === NUMERIC_LIBRARY_KEY) throw new DOMException("Read denied");
      return getItem.call(this, key);
    });
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const open = () =>
    mount(ShipCadEditor, {
      target: host,
      props: { draftEnabled: true, cockpits: [] },
    });
  let editor = open();
  read.mockRestore();
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
    for (const [key, value] of previous) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  });

  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const layerMode = page.getByRole("radio", { name: "Select Layer" });
  const layer = (name: string) =>
    page
      .getByRole("listbox", { name: "Layers", exact: true })
      .getByRole("option", { name, exact: true });
  await expect
    .element(page.getByText("Changes are not being saved in this browser."))
    .toBeVisible();
  await layerMode.click();
  await button("Add mesh").click();
  await button("Add a Design").click();
  await layerMode.click();
  await expect.element(layer("X")).toBeVisible();
  await button("Design 1").click();
  await layerMode.click();
  await expect.element(layer("Mesh 2")).toBeVisible();
  expect(localStorage.getItem(LIBRARY_KEY)).toBeNull();

  await unmount(editor);
  editor = open();
  await expect
    .element(button("Design 7"))
    .toHaveAttribute("aria-pressed", "true");
  await layerMode.click();
  await expect.element(layer("Original")).toBeVisible();
  const destination = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? "null");
  expect(
    destination.designs.map((design: { id: number }) => design.id),
  ).toEqual([7]);
  expect(JSON.parse(destination.designs[0].model).version).toBe("1.0.0");
  expect(localStorage.getItem(NUMERIC_LIBRARY_KEY)).toBe(source);
});
