import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { assert, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { seedModel } from "../lib/body";
import { setNodeAxis } from "../lib/node-position";
import { serializeModel } from "../lib/saved-model";
import { LIBRARY_KEY } from "./design-storage";
import ShipCadEditor from "./ShipCadEditor.svelte";

test("Inspect a ridge and its port slope after a live height edit", async ({
  onTestFinished,
}) => {
  const previous = localStorage.getItem(LIBRARY_KEY);
  const model = setNodeAxis(seedModel(28), ["body/spine"], "z", 4);
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify({
      version: 1,
      active: 1,
      designs: [{ id: 1, model: serializeModel(model) }],
    }),
  );
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const editor = mount(ShipCadEditor, {
    target: host,
    props: { draftEnabled: true },
  });
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
    if (previous === null) localStorage.removeItem(LIBRARY_KEY);
    else localStorage.setItem(LIBRARY_KEY, previous);
  });
  await page.getByRole("radio", { name: "Select Node" }).click();
  const stage = page.getByRole("listbox", { name: "Model nodes" });
  const svg = stage.element().querySelector("svg");
  const node = host.querySelector<SVGCircleElement>(
    '[data-node-id="body/spine"]',
  );
  assert(svg && node);
  const transform = svg.getScreenCTM();
  assert(transform);
  const point = new DOMPoint(
    node.cx.baseVal.value,
    node.cy.baseVal.value,
  ).matrixTransform(transform);
  const bounds = stage.element().getBoundingClientRect();
  await stage.click({
    position: { x: point.x - bounds.left, y: point.y - bounds.top },
  });
  await expect
    .element(stage.getByRole("option", { name: "body/spine" }))
    .toHaveAttribute("aria-selected", "true");
  const profiles = page.getByRole("group", { name: "Node profiles" });
  await expect.element(profiles.getByText("Rise 4 WU").first()).toBeVisible();
  const height = page.getByRole("spinbutton", { name: "Z height value" });
  await height.fill("5");
  await userEvent.keyboard("{Enter}");
  await expect.element(profiles.getByText("Rise 5 WU").first()).toBeVisible();
  await page.getByRole("radio", { name: "Select Surface" }).click();
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  (surfaces.element() as HTMLElement).focus();
  await userEvent.keyboard("{Home}{Enter}");
  const readout = page.getByLabelText("Surface readout");
  await expect.element(readout).toBeVisible();
  for (const value of ["15.3°", "port bow (319.4°)", "Ship", "50"]) {
    await expect
      .element(readout.getByText(value, { exact: true }))
      .toBeVisible();
  }
});
