import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { assert, expect, type TestContext, test } from "vitest";
import { page, userEvent } from "vitest/browser";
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

function modelStage() {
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

  return { stage, bounds, position };
}

async function sampleStage({
  stage,
  bounds,
  position,
}: ReturnType<typeof modelStage>) {
  const image = new Image();
  image.src = `data:image/png;base64,${await page.screenshot({ element: stage, save: false })}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  assert(ctx, "Pixel sampling requires a 2D context");
  return (x: number, y: number) => {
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
}

async function editShoulder(
  host: HTMLElement,
  { stage, position }: ReturnType<typeof modelStage>,
) {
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

  const model = modelStage();
  async function hullSamples() {
    const sample = await sampleStage(model);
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

  await editShoulder(host, model);
});

async function openReferenceControls() {
  await page.getByRole("button", { name: "Collapse Designs" }).click();
  await page.getByRole("button", { name: "Collapse Options" }).click();
  await page.getByRole("button", { name: "Restore Stage" }).click();
  return {
    file: page.getByLabelText("Choose image"),
    source: page.getByRole("radiogroup", { name: "Source", exact: true }),
    placement: page.getByRole("radiogroup", { name: "Reference", exact: true }),
  };
}

test("Trace above an opaque hull", async (context) => {
  const host = mountEditor(context);
  const { source, placement } = await openReferenceControls();
  await page.getByRole("radio", { name: "Select Node" }).click();
  const model = modelStage();
  await page
    .getByRole("radiogroup", { name: "Guides" })
    .getByText("Over", { exact: true })
    .click();
  await source.getByText("Scout", { exact: true }).click();
  await expect
    .element(placement.getByRole("radio", { name: "Under" }))
    .toBeChecked();
  const under = await sampleStage(model);
  await placement.getByText("Over", { exact: true }).click();
  const over = await sampleStage(model);

  // The schematic must cross this slice inside the opaque forward panel.
  const slice = Array.from({ length: 81 }, (_, i) => 1 + i / 10);
  expect(slice.some((x) => over(x, -6.5) !== under(x, -6.5))).toBe(true);
  expect(over(0, -6.5)).toBe(under(0, -6.5));
  expect(over(0, 0)).toBe(under(0, 0));
  await editShoulder(host, model);
});

test("Size an uploaded sketch", async (context) => {
  const host = mountEditor(context);
  const { file, placement } = await openReferenceControls();
  await page.getByRole("radio", { name: "Select Node" }).click();
  await file.upload(
    "../../packages/ship-cad/src/editor/fixtures/sketch-100x50.png",
  );

  function expectSketch(width: number, height: number) {
    const { bounds, position } = modelStage();
    const image = host.querySelector('img[data-backdrop-layer="reference"]');
    assert(image);
    const rect = image.getBoundingClientRect();
    const start = position(-width / 2, -height / 2);
    const end = position(width / 2, height / 2);
    expect(rect.left - bounds.left).toBeCloseTo(start.x, 0);
    expect(rect.top - bounds.top).toBeCloseTo(start.y, 0);
    expect(rect.right - bounds.left).toBeCloseTo(end.x, 0);
    expect(rect.bottom - bounds.top).toBeCloseTo(end.y, 0);
  }

  const zoom = page.getByRole("slider", { name: "Reference zoom" });
  await expect.element(zoom).toHaveValue("100");
  await expect
    .poll(() => host.querySelector('img[data-backdrop-layer="reference"]'))
    .toBeTruthy();
  expectSketch(100, 50);

  const model = modelStage();
  const origin = model.position(0, 0);
  model.stage
    .element()
    .dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, deltaX: 70, deltaY: 40 }),
    );
  await expect.poll(() => model.position(0, 0)).not.toEqual(origin);
  (zoom.element() as HTMLInputElement).focus();
  await userEvent.keyboard("{Home}");
  expectSketch(20, 10);
  await userEvent.keyboard("{End}");
  expectSketch(400, 200);

  await placement.getByText("Over", { exact: true }).click();
  await page.getByRole("button", { name: "Restore Designs" }).click();
  await expect
    .poll(() => modelStage().bounds.width)
    .not.toBe(model.bounds.width);
  expectSketch(400, 200);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  expectSketch(400, 200);
});

test("Reject an unreadable replacement", async (context) => {
  const host = mountEditor(context);
  const { file, placement, source } = await openReferenceControls();
  const sky = page.getByLabelText("Practice sky");
  await sky.click();
  await file.upload("public/study-references/scout-trident-placement.png");
  await expect
    .element(source.getByRole("radio", { name: "Uploaded image" }))
    .toBeChecked();
  await placement.getByText("Over", { exact: true }).click();

  const activeImage = () =>
    host.querySelector<HTMLImageElement>(
      'img[data-backdrop-layer="reference"]',
    );
  const original = activeImage();
  assert(original);
  await original.decode();
  const originalUrl = original.currentSrc;
  await file.upload(
    new File(["invalid bytes"], "replacement.png", { type: "image/png" }),
  );
  await expect
    .element(page.getByText("That image could not be read."))
    .toBeVisible();
  expect(activeImage()).toBeVisible();
  expect(activeImage()?.currentSrc).toBe(originalUrl);
  await expect
    .element(source.getByRole("radio", { name: "Uploaded image" }))
    .toBeChecked();
  await expect
    .element(placement.getByRole("radio", { name: "Over" }))
    .toBeChecked();
  await expect.element(sky).toBeChecked();
});
