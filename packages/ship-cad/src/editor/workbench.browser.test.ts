import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { assert, expect, type TestContext, test } from "vitest";
import { page } from "vitest/browser";
import ShipCadEditor from "./ShipCadEditor.svelte";

function mountEditor({ onTestFinished }: TestContext) {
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

  return host;
}

test("Supply the workbench sheets", async (context) => {
  const host = mountEditor(context);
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

test("Place Grid and Guides independently", async (context) => {
  const host = mountEditor(context);
  await page.getByRole("button", { name: "Collapse Designs" }).click();
  await page.getByRole("button", { name: "Collapse Options" }).click();
  await page.getByRole("button", { name: "Restore Stage" }).click();
  await page.getByRole("radio", { name: "Select Node" }).click();
  const group = (layer: string) =>
    page.getByRole("radiogroup", { name: layer, exact: true });
  const placement = (layer: string, name: string) =>
    group(layer).getByText(name, { exact: true });
  await expect
    .element(group("Grid").getByRole("radio", { name: "Under" }))
    .toBeChecked();
  await expect
    .element(group("Guides").getByRole("radio", { name: "Under" }))
    .toBeChecked();

  const stage = page.getByRole("listbox", { name: "Model nodes" });
  const svg = stage.element().querySelector("svg");
  assert(svg, "Stage SVG is missing");
  const bounds = stage.element().getBoundingClientRect();
  const position = (x: number, y: number) => {
    const transform = svg.getScreenCTM();
    assert(transform, "Stage SVG has no screen transform");
    const point = new DOMPoint(x, y).matrixTransform(transform);
    return { x: point.x - bounds.left, y: point.y - bounds.top };
  };

  // Compare pixels inside the opaque hull, independent of palette and shading.
  async function hullSamples() {
    const image = new Image();
    image.src = `data:image/png;base64,${await page.screenshot({ element: stage, save: false })}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    assert(ctx, "Pixel sampling requires a 2D context");
    const sample = (x: number, y: number) => {
      const point = position(x, y);
      ctx.drawImage(
        image,
        Math.round((point.x * image.width) / bounds.width),
        Math.round((point.y * image.height) / bounds.height),
        1,
        1,
        0,
        0,
        1,
        1,
      );
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).join(",");
    };
    return {
      grid: sample(-2.5, -10),
      centreline: sample(0, -6.5),
      datum: sample(-5.5, 0),
      node: sample(0, 0),
    };
  }

  const under = await hullSamples();
  await placement("Grid", "Off").click();
  await placement("Guides", "Off").click();
  expect(await hullSamples()).toEqual(under);
  await placement("Grid", "Over").click();
  const grid = await hullSamples();
  expect(grid.grid).not.toBe(under.grid);
  await placement("Grid", "Off").click();
  await placement("Guides", "Over").click();
  const guides = await hullSamples();
  expect(guides.grid).toBe(under.grid);
  expect(guides.centreline).not.toBe(under.centreline);
  expect(guides.datum).not.toBe(under.datum);

  await placement("Grid", "Over").click();
  const both = await hullSamples();
  expect(both.grid).toBe(grid.grid);
  expect(both.centreline).toBe(guides.centreline);
  expect(both.node).toBe(under.node);

  const shoulder = host.querySelector<SVGCircleElement>(
    '[data-node-id="body/starboard-shoulder"]',
  );
  assert(shoulder, "Starboard shoulder node is missing");
  const start = shoulder.cx.baseVal.value;
  await stage.click({ position: position(start, shoulder.cy.baseVal.value) });
  await expect
    .element(stage.getByRole("option", { name: "body/starboard-shoulder" }))
    .toHaveAttribute("aria-selected", "true");
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  await handle.dropTo(stage);
  expect(shoulder.cx.baseVal.value).not.toBe(start);
});
