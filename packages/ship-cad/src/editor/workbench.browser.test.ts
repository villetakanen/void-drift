import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { SLOT_STYLE } from "@void-drift/mode-a";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { seedModel } from "../lib/body";
import { DEFAULT_LIGHT } from "../lib/model-schema";
import { setNodeAxis } from "../lib/node-position";
import { decodeModel, serializeModel } from "../lib/saved-model";
import ShipCadPage from "../route/ShipCadPage.svelte";
import { LIBRARY_KEY } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";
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

function modelStage(name = "Model nodes") {
  const stage = page.getByRole("listbox", { name });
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
  const schematic = host.querySelector<SVGSVGElement>(
    'svg[data-backdrop-layer="reference"]',
  );
  const transform = schematic?.getScreenCTM();
  assert(transform);
  const beam = new DOMPoint(21, 24).matrixTransform(transform);
  expect(beam.x - model.bounds.left).toBeCloseTo(model.position(13.65, 15.6).x);
  expect(beam.y - model.bounds.top).toBeCloseTo(model.position(13.65, 15.6).y);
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
  expectSketch(5, 2.5);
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

const layerList = page.getByRole("listbox", { name: "Layers", exact: true });
const layerRow = (name: string) =>
  layerList.getByRole("option", { name, exact: true });
const layerCommands = page.getByRole("group", { name: "Layer commands" });
const command = (name: string) => layerCommands.getByRole("button", { name });
const selectLayer = page.getByRole("radio", { name: "Select Layer" });
const visor = "Advance visor Mk.1";

function rowNames() {
  return layerList
    .getByRole("option")
    .elements()
    .map((row) => row.getAttribute("aria-label"));
}

async function renameFocused(text: string) {
  await userEvent.keyboard("{F2}");
  const field = layerList.getByRole("textbox");
  await expect.element(field).toHaveFocus();
  await field.fill(text);
  await userEvent.keyboard("{Enter}");
}

test("Rename a browsed layer while another layer stays selected and active", async (context) => {
  mountEditor(context);
  await selectLayer.click();
  await command("Add mesh").click();
  await command("Add cockpit").click();
  await layerRow(visor).click();
  await renameFocused("Hull (2)");
  await layerRow("Hull").click();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(layerRow("Mesh 2")).toHaveFocus();
  await renameFocused("  Fin   tip  ");
  await expect.element(layerRow("Fin tip")).toHaveFocus();
  await userEvent.keyboard("{F2}");
  const field = layerList.getByRole("textbox");
  await expect.element(field).toHaveValue("Fin   tip");
  await expect.element(field).toHaveAttribute("maxlength", "32");
  await userEvent.keyboard("nms");
  await expect.element(selectLayer).toBeChecked();
  await field.fill("   ");
  await userEvent.keyboard("{Enter}");
  await expect.element(layerRow("Fin tip")).toHaveFocus();
  await renameFocused("Hull");
  expect(rowNames()).toEqual(["Hull (2)", "Hull (3)", "Hull"]);
  const { stage } = modelStage("Layers on stage");
  await layerRow("Hull (2)").hover();
  expect(stage.element().querySelector("polygon.hovered")).toBeNull();
  expect(
    stage
      .getByRole("option")
      .elements()
      .map((el) => el.textContent?.trim()),
  ).toEqual(["Hull", "Hull (3)", "Hull (2)"]);
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(layerRow("Hull")).toHaveAccessibleDescription("Editing");
  await expect
    .element(stage)
    .toHaveAttribute(
      "aria-activedescendant",
      stage.getByRole("option", { name: "Hull", exact: true }).element().id,
    );
  await userEvent.keyboard("{F2}");
  await expect.element(field).toHaveValue("Hull");
  await userEvent.keyboard("{Escape}{Enter}");
  await expect
    .element(page.getByText("Active layer: Hull (3)", { exact: true }))
    .toBeVisible();
  await expect
    .element(layerRow("Hull (3)"))
    .toHaveAttribute("aria-selected", "true");
});

test("Move a stage selection together and delete relative to the removed layer", async (context) => {
  mountEditor(context);
  await selectLayer.click();
  expect(
    layerCommands
      .getByRole("button")
      .elements()
      .map((el) => el.getAttribute("aria-label")),
  ).toEqual([
    "Add mesh",
    "Add cockpit",
    "Add circle",
    "Raise",
    "Lower",
    "Delete layer",
  ]);
  for (const name of ["Raise", "Lower", "Delete layer"])
    await expect.element(command(name)).toBeDisabled();
  await command("Add cockpit").click();
  await layerRow("Hull").click();
  await command("Add mesh").click();
  expect(rowNames()).toEqual([visor, "Mesh 2", "Hull"]);
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAccessibleDescription("Editing");
  const { stage, position } = modelStage("Layers on stage");
  expect(stage.element().querySelector(".empty-marker")).toBeVisible();
  await layerRow("Hull").click();
  const overlap = position(0, 0);
  await stage.click({ position: overlap, modifiers: ["Shift"] });
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(layerRow(visor))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(command("Delete layer")).toBeDisabled();
  await userEvent.keyboard("{Delete}");
  await command("Raise").click();
  expect(rowNames()).toEqual([visor, "Hull", "Mesh 2"]);
  await expect.element(command("Raise")).toBeDisabled();
  await command("Lower").click();
  expect(rowNames()).toEqual(["Mesh 2", visor, "Hull"]);
  await stage.click({ position: overlap, modifiers: ["Shift"] });
  await expect.element(layerRow(visor)).toHaveAccessibleDescription("Editing");
  await expect
    .element(layerRow(visor))
    .toHaveAttribute("aria-selected", "false");
  await command("Raise").click();
  expect(rowNames()).toEqual(["Mesh 2", "Hull", visor]);
  await stage.click({ position: overlap });
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
  await layerRow(visor).click();
  await command("Raise").click();
  await layerRow("Hull").click();
  await stage.click({ position: overlap, modifiers: ["Shift"] });
  await stage.click({ position: overlap, modifiers: ["Shift"] });
  await command("Delete layer").click();
  await expect.element(command("Delete layer")).toHaveFocus();
  await expect.element(command("Delete layer")).toBeDisabled();
  await expect.element(layerRow(visor)).toHaveAccessibleDescription("Editing");
  expect(rowNames()).toEqual(["Mesh 2", visor]);
  await userEvent.keyboard("{Tab}");
  await expect.element(layerRow(visor)).toHaveFocus();
  (stage.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}{Backspace}");
  await expect.element(stage).toHaveFocus();
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAccessibleDescription("Editing");
  await userEvent.keyboard("{Enter}{Delete}");
  await expect.element(stage).toHaveFocus();
  await expect.element(page.getByText("No active layer")).toBeVisible();
  expect(rowNames()).toEqual([]);
  expect(layerList.element().querySelector('[tabindex="0"]')).toBeNull();
  await expect.element(command("Add cockpit")).toBeEnabled();
  await expect.element(command("Add mesh")).toBeEnabled();
});

test("Color shares mesh hover, toggles selection and skips cockpits while browsing", async (context) => {
  mountEditor(context);
  await selectLayer.click();
  await command("Add cockpit").click();
  await command("Add mesh").click();
  await page.getByRole("radio", { name: "Color", exact: true }).click();
  await expect.element(layerRow(visor)).toBeDisabled();
  await expect.element(layerCommands).not.toBeInTheDocument();
  const { stage } = modelStage("Layers on stage");
  await layerRow("Hull").hover();
  expect(
    stage.element().querySelector('[data-mesh-id="body"] polygon.hovered'),
  ).toBeTruthy();
  await layerRow("Hull").click({ modifiers: ["Shift"] });
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
  await layerRow("Mesh 2").click({ modifiers: ["Shift"] });
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAttribute("aria-selected", "false");
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Home}");
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{End}");
  await expect
    .element(layerRow("Hull"))
    .toHaveAttribute("aria-selected", "true");
});

function mountSavedPage(
  { onTestFinished }: TestContext,
  initial?: ReturnType<typeof seedModel>,
) {
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const saved = [LIBRARY_KEY, DRAFT_KEY].map((key) => ({
    key,
    value: localStorage.getItem(key),
  }));
  for (const { key } of saved) localStorage.removeItem(key);
  if (initial) {
    localStorage.setItem(
      LIBRARY_KEY,
      JSON.stringify({
        version: 1,
        active: 1,
        designs: [{ id: 1, model: serializeModel(initial) }],
      }),
    );
  }
  const open = () =>
    mount(ShipCadPage, {
      target: host,
      props: { cockpits: [], draftEnabled: true },
    });
  let workbench = open();
  async function reopen() {
    await unmount(workbench);
    workbench = open();
    await selectLayer.click();
  }
  onTestFinished(async () => {
    await unmount(workbench);
    host.remove();
    for (const { key, value } of saved) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  });
  const clickDownload = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  onTestFinished(() => clickDownload.mockRestore());
  async function exported() {
    await page.getByRole("button", { name: "Download SVG" }).click();
    const link = clickDownload.mock.contexts.at(-1);
    assert(link instanceof HTMLAnchorElement);
    const response = await fetch(link.href);
    const svg = new DOMParser().parseFromString(
      await response.text(),
      "image/svg+xml",
    );
    const metadata = svg.querySelector("metadata")?.textContent;
    assert(metadata);
    const decoded = decodeModel(metadata);
    assert(decoded.kind === "valid");
    return { svg, parts: decoded.model.parts };
  }
  const preview = page.getByRole("img", { name: "2× flight preview" });
  const previewImage = () =>
    preview.element().querySelectorAll("canvas")[1].toDataURL();
  return { host, reopen, exported, previewImage };
}

test("Inspect a module that extends beyond its slot", async (context) => {
  const { width, height, gap, referenceScale } = SLOT_STYLE;
  const side = ((width / 2 + gap) * 0.65) / referenceScale;
  const end = ((height / 2 + gap) * 0.65) / referenceScale;
  // Put the nose on the outline, shoulders beyond it and stern inside it.
  const module = seedModel(3.9);
  for (const node of module.nodes) {
    if (node.y < 0) node.y = -end;
    if (node.y > 0) {
      node.x *= 0.65 / 2;
      node.y *= 0.65 / 5;
    }
  }
  const { host, reopen, exported } = mountSavedPage(context, module);
  const { placement } = await openReferenceControls();
  await page.getByRole("radio", { name: "Select Node" }).click();
  const slot = page.getByRole("checkbox", { name: "Slot", exact: true });
  await expect.element(slot).not.toBeChecked();
  await page
    .getByRole("radiogroup", { name: "Guides" })
    .getByText("Over")
    .click();
  await workbenchButton("Fit to model").click();
  const model = modelStage();
  const { stage, position } = model;
  const framing = () => [position(0, 0), position(1, 1)];
  const fitted = framing();
  // Leave room for the aft edge below the short module. Sample the port
  // side so the flight previews cannot cover the shoulder.
  await workbenchButton("Zoom out").click();
  const canvas = host.querySelector<HTMLCanvasElement>(".editor > canvas");
  const ctx = canvas?.getContext("2d");
  assert(canvas && ctx);
  const alpha = (x: number, y: number) => {
    const point = position(x, y);
    return ctx.getImageData(
      (point.x * canvas.width) / model.bounds.width,
      (point.y * canvas.height) / model.bounds.height,
      1,
      1,
    ).data[3];
  };
  const outputs = async () => ({
    svg: (await exported()).svg.documentElement.outerHTML,
    previews: page
      .getByRole("img", { name: /flight preview/ })
      .elements()
      .map((preview) => preview.querySelectorAll("canvas")[1].toDataURL()),
    saved: localStorage.getItem(LIBRARY_KEY),
  });
  const before = await outputs();
  expect(before.previews).toHaveLength(4);
  const off = await sampleStage(model);
  expect(alpha(1.95, -2.6)).toBe(0);
  expect(alpha(3.25, -0.325)).toBe(255);
  await slot.click();
  await expect.element(slot).toBeChecked();
  const on = await sampleStage(model);
  expect(alpha(1.95, -2.6)).toBeCloseTo(255 * 0.35, 0);
  expect(on(1.3, -0.65)).toBe(off(1.3, -0.65));
  expect(on(-3.25, -0.325)).toBe(off(-3.25, -0.325));
  expect(on(-side, -0.5)).not.toBe(off(-side, -0.5));
  expect(on(0, end)).toBe(off(0, end));
  expect(on(0, end)).not.toBe(on(1, end));
  expect(on(0, -end)).toBe(off(0, -end));
  await stage.click({ position: position(0, -end) });
  await expect
    .element(stage.getByRole("option", { name: "body/nose" }))
    .toHaveAttribute("aria-selected", "true");
  const selected = await sampleStage(model);
  expect(selected(0, -end)).not.toBe(on(0, -end));
  const beforePan = position(0, 0);
  stage
    .element()
    .dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, deltaX: 36, deltaY: 24 }),
    );
  await expect.poll(() => position(0, 0)).not.toEqual(beforePan);
  expect(alpha(-side, -1.95)).toBe(255);
  await workbenchButton("Zoom out").click();
  expect(alpha(-side, -1.95)).toBe(255);
  expect(alpha(1.95, -2.6)).toBeCloseTo(255 * 0.35, 0);
  await placement.getByText("Under", { exact: true }).click();
  const zoom = page.getByRole("slider", { name: "Reference zoom" });
  (zoom.element() as HTMLInputElement).focus();
  await userEvent.keyboard("{End}");
  await expect.element(zoom).toHaveValue("400");
  expect(alpha(-side, -1.95)).toBe(255);
  await workbenchButton("Fit to model").click();
  expect(framing()).toEqual(fitted);
  expect(await outputs()).toEqual(before);
  await workbenchButton("Collapse Stage").click();
  await selectLayer.click();
  await workbenchButton("Restore Stage").click();
  await expect.element(slot).toBeChecked();
  await reopen();
  await workbenchButton("Restore Stage").click();
  await expect.element(slot).not.toBeChecked();
});

test("Preserve node heights across direct entry, keyboard steps and reopening", async (context) => {
  const { reopen } = mountSavedPage(context);
  async function selectNose() {
    await page.getByRole("radio", { name: "Select Node" }).click();
    const { stage, position } = modelStage();
    const circle = document.querySelector<SVGCircleElement>(
      '[data-node-id="body/nose"]',
    );
    assert(circle);
    await stage.click({
      position: position(circle.cx.baseVal.value, circle.cy.baseVal.value),
    });
  }
  await selectNose();
  const value = page.getByRole("spinbutton", { name: "Z height value" });
  const slider = page.getByRole("slider", { name: "Z height" });
  const savedHeight = () => {
    const source = localStorage.getItem(LIBRARY_KEY);
    assert(source);
    const decoded = decodeModel(JSON.parse(source).designs[0].model);
    assert(decoded.kind === "valid");
    return decoded.model.nodes.find((node) => node.id === "body/nose")?.z;
  };
  for (const height of ["64", "-64"]) {
    await value.fill(height);
    await userEvent.keyboard("{Tab}");
    await expect.poll(savedHeight).toBe(Number(height));
    await reopen();
    await selectNose();
    await expect.element(value).toHaveValue(Number(height));
    (slider.element() as HTMLElement).focus();
    await userEvent.keyboard(height === "64" ? "{ArrowLeft}" : "{ArrowRight}");
    const inward = Number(height) + (height === "64" ? -0.25 : 0.25);
    await expect.element(value).toHaveValue(inward);
    await expect
      .element(slider)
      .toHaveAttribute("aria-valuetext", `${inward} u`);
    await expect.poll(savedHeight).toBe(inward);
  }
  await value.fill("0");
  await userEvent.keyboard("{Enter}");
  await expect.poll(savedHeight).toBe(0);
});

test("Edit mixed circles independently and restore their SVG metadata", async (context) => {
  const { reopen, exported } = mountSavedPage(context);
  const circle = page.getByRole("group", { name: "Circle", exact: true });
  const sliders = ["X", "Y", "Radius"].map((name) =>
    circle.getByRole("slider", { name, exact: true }),
  );
  const values = () =>
    sliders.map((slider) => slider.element().getAttribute("aria-valuetext"));
  const recessed = circle.getByRole("radio", { name: "Recessed" });
  const raised = circle.getByRole("radio", { name: "Raised" });
  await selectLayer.click();
  await command("Add circle").click();
  await command("Add circle").click();
  await userEvent.keyboard("{Escape}");
  await layerRow("Circle 2").click();
  await renameFocused("Rim");
  await command("Lower").click();
  expect(rowNames()).toEqual(["Circle 1", "Rim", "Hull"]);
  await circle.getByText("Recessed").click();
  for (const slider of sliders) {
    (slider.element() as HTMLInputElement).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  }
  const { stage, position } = modelStage("Layers on stage");
  await stage.click({ position: position(0, 0), modifiers: ["Shift"] });
  expect(values()).toEqual(["Mixed", "Mixed", "Mixed"]);
  await expect.element(raised).not.toBeChecked();
  await expect.element(recessed).not.toBeChecked();
  expect(document.getSelection()?.isCollapsed).toBe(true);
  const expected = ["Mixed", "Mixed", "Mixed"];
  for (const [index, slider] of sliders.entries()) {
    (slider.element() as HTMLInputElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    expected[index] = index === 2 ? "4.50 u" : "0.50 u";
    expect(values()).toEqual(expected);
    await expect.element(raised).not.toBeChecked();
    await expect.element(recessed).not.toBeChecked();
  }
  await circle.getByText("Recessed").click();
  await expect.element(recessed).toBeChecked();
  expect(values()).toEqual(expected);
  await page.getByRole("radio", { name: "Color", exact: true }).click();
  await layerRow("Rim").click();
  await page.getByText("Chrome", { exact: true }).click();
  await reopen();
  expect(rowNames()).toEqual(["Circle 1", "Rim", "Hull"]);
  const { parts, svg } = await exported();
  const saved = localStorage.getItem(LIBRARY_KEY);
  assert(saved);
  expect(svg.querySelector("metadata")?.textContent).toBe(
    JSON.parse(saved).designs[0].model,
  );
  const shared = {
    kind: "circle",
    x: 0.5,
    y: 0.5,
    radius: 4.5,
    appearance: "recessed",
  };
  expect(parts).toMatchObject([
    { name: "Hull" },
    { ...shared, name: "Rim", colormap: "chrome" },
    { ...shared, name: "Circle 1", colormap: "weapon" },
  ]);
  await layerRow("Rim").click();
  await command("Delete layer").click();
  expect(rowNames()).toEqual(["Circle 1", "Hull"]);
});

test("Restore edited layers and hand the visible ship to SVG export", async (context) => {
  const { reopen, exported, previewImage } = mountSavedPage(context);
  await selectLayer.click();
  const hullPreview = previewImage();
  await command("Add cockpit").click();
  await expect.poll(previewImage).not.toBe(hullPreview);
  await layerRow(visor).click();
  await renameFocused("Glass");
  await command("Lower").click();
  await command("Add mesh").click();
  await reopen();
  expect(rowNames()).toEqual(["Hull", "Mesh 2", "Glass"]);
  await expect
    .element(layerRow("Mesh 2"))
    .toHaveAccessibleDescription("Editing");
  await layerRow("Glass").click();
  await command("Delete layer").click();
  await expect.poll(previewImage).toBe(hullPreview);
  const edited = await exported();
  expect(edited.parts.map((part) => part.name)).toEqual(["Mesh 2", "Hull"]);
  expect(edited.svg.querySelector("image")).toBeNull();
  await layerRow("Hull").click();
  await command("Delete layer").click();
  await userEvent.keyboard("{Tab}{Enter}");
  await command("Delete layer").click();
  await reopen();
  expect(rowNames()).toEqual([]);
  await expect.element(page.getByText("No active layer")).toBeVisible();
  expect((await exported()).parts).toEqual([]);
});

const lightTool = page.getByRole("radio", { name: "Light", exact: true });
const lightHandle = page.getByRole("slider", {
  name: "Light direction on stage",
});
const angleSlider = (name: "Direction" | "Elevation") =>
  page.getByRole("slider", { name, exact: true });
const workbenchButton = (name: string) =>
  page.getByRole("button", { name, exact: true });

function lightStage() {
  const stage = document.querySelector(".editor");
  assert(stage);
  return stage;
}

function gridOrigin() {
  const grid = document.querySelector<HTMLElement>(
    '[data-backdrop-layer="grid"]',
  );
  assert(grid);
  return grid.style.backgroundPosition;
}

function centre(element: Element) {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

test("Light keeps the current selection on a mesh, a cockpit and an empty stage", async (context) => {
  mountEditor(context);
  const rail = page.getByRole("radiogroup", { name: "Selection mode" });
  expect(
    rail
      .getByRole("radio")
      .elements()
      .map((el) => el.getAttribute("aria-label")),
  ).toEqual([
    "Select Node",
    "Select Surface",
    "Select Layer",
    "Color",
    "Light",
    "Stabilizers",
  ]);
  const nodes = modelStage();
  (nodes.stage.element() as HTMLElement).focus();
  await userEvent.keyboard("{ArrowRight}");
  const selected = nodes.stage
    .getByRole("option", { selected: true })
    .element()
    .textContent?.trim();
  assert(selected);
  await lightTool.click();
  await expect.element(lightTool).toHaveFocus();
  expect([...rail.element().querySelectorAll("[aria-checked=true]")]).toEqual([
    lightTool.element(),
  ]);
  expect(
    page
      .getByRole("radiogroup", { name: "Build" })
      .element()
      .querySelector("[aria-checked=true]"),
  ).toBeNull();
  const selectedNode = nodes.stage.getByRole("option", {
    name: selected,
    exact: true,
  });
  await page.elementLocator(lightStage()).click({ position: { x: 16, y: 16 } });
  (angleSlider("Elevation").element() as HTMLElement).focus();
  await userEvent.keyboard("n");
  await expect.element(nodes.stage).toHaveFocus();
  await expect.element(lightHandle).not.toBeInTheDocument();
  await expect.element(selectedNode).toHaveAttribute("aria-selected", "true");

  await selectLayer.click();
  await command("Add cockpit").click();
  await layerRow(visor).click();
  await lightTool.click();
  const layers = page.getByRole("listbox", { name: "Layers on stage" });
  await expect
    .element(page.getByText(`Active layer: ${visor}`, { exact: true }))
    .toBeVisible();
  await selectLayer.click();
  await expect
    .element(layers.getByRole("option", { name: visor }))
    .toHaveAttribute("aria-selected", "true");
  await command("Delete layer").click();
  await userEvent.keyboard("{Tab}{Enter}");
  await command("Delete layer").click();
  await lightTool.click();
  await expect.element(lightHandle).toBeVisible();
  await expect.element(page.getByText("No active layer")).toBeVisible();
  await selectLayer.click();
  expect(layers.getByRole("option").elements()).toHaveLength(0);
});

test("Sweep clockwise around the visible centre as previews and sheets resize the stage", async (context) => {
  mountEditor(context);
  await lightTool.click();
  const stage = lightStage();
  const sweep = async () => {
    const handle = lightHandle.element();
    const box = stage.getBoundingClientRect();
    const mid = centre(stage);
    const halfHandle = handle.getBoundingClientRect().width / 2;
    const obstacles = document.querySelectorAll(
      ".flight-previews [role=img], .view-controls, .bow, .active-layer-status",
    );
    const clearance = Array.from(obstacles, (el) => {
      const area = el.getBoundingClientRect();
      return Math.hypot(
        Math.max(area.left - mid.x, 0, mid.x - area.right),
        Math.max(area.top - mid.y, 0, mid.y - area.bottom),
      );
    });
    const radius =
      Math.min(box.width / 2, box.height / 2, ...clearance) - halfHandle;
    expect(radius).toBeGreaterThan(35);
    for (const degrees of [0, 45, 90, 135, 180, 225, 270, 315, 360]) {
      const radians = (degrees * Math.PI) / 180;
      const x = radius * Math.sin(radians);
      const y = -radius * Math.cos(radians);
      await lightHandle.dropTo(page.elementLocator(stage), {
        force: true,
        targetPosition: { x: box.width / 2 + x, y: box.height / 2 + y },
      });
      const end = centre(handle);
      expect(Math.abs(end.x - mid.x - x)).toBeLessThan(3);
      expect(Math.abs(end.y - mid.y - y)).toBeLessThan(3);
      const hit = document.elementFromPoint(end.x, end.y);
      expect(handle.contains(hit)).toBe(true);
      const bearing = Number(handle.getAttribute("aria-valuenow"));
      const error = ((bearing - degrees + 540) % 360) - 180;
      expect(Math.abs(error)).toBeLessThan(2);
    }
    return radius;
  };
  await expect
    .element(page.getByRole("complementary", { name: "Options" }))
    .toBeVisible();
  expect(
    page.getByRole("img", { name: /flight preview/ }).elements(),
  ).toHaveLength(4);
  const initialRadius = await sweep();
  const width = stage.clientWidth;
  await workbenchButton("Collapse Options").click();
  await expect.poll(() => stage.clientWidth).toBeGreaterThan(width);
  for (const zoom of [1, 2, 4, 8])
    await workbenchButton(`${zoom}× preview`).click();
  const expandedRadius = await sweep();
  expect(expandedRadius).toBeGreaterThan(initialRadius + 10);
}, 20000);

test("Pan from the light handle and hold the view throughout a captured drag", async (context) => {
  mountEditor(context);
  await lightTool.click();
  const stage = lightStage();
  const handle = lightHandle.element() as HTMLElement;
  const start = centre(handle);
  const direction = () => handle.getAttribute("aria-valuenow");
  const bearing = direction();
  const origin = gridOrigin();
  handle.focus();
  await userEvent.keyboard("{Space>}");
  await lightHandle.dropTo(page.elementLocator(stage), { force: true });
  await userEvent.keyboard("{/Space}");
  expect(gridOrigin()).not.toEqual(origin);
  expect(centre(handle)).toEqual(start);
  expect(direction()).toBe(bearing);

  const zoom = page.getByRole("group", { name: "View", exact: true });
  const wheel = (ctrlKey: boolean) =>
    stage.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        clientX: start.x,
        clientY: start.y,
        deltaY: 85,
        ctrlKey,
      }),
    );
  const heldOrigin = gridOrigin();
  const heldZoom = zoom.element().textContent;
  let observed:
    | { capture: boolean; pan: boolean; origin: string; zoom: string | null }
    | undefined;
  const onMove = (event: PointerEvent) => {
    if (!event.buttons) return;
    handle.dispatchEvent(
      new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }),
    );
    wheel(false);
    wheel(true);
    flushSync();
    observed = {
      capture: handle.hasPointerCapture(event.pointerId),
      pan: !!handle.closest(".pan-armed"),
      origin: gridOrigin(),
      zoom: zoom.element().textContent,
    };
    handle.dispatchEvent(
      new KeyboardEvent("keyup", { key: " ", code: "Space", bubbles: true }),
    );
  };
  handle.addEventListener("pointermove", onMove);
  const outside = workbenchButton("Reset light");
  await lightHandle.dropTo(outside, { force: true });
  handle.removeEventListener("pointermove", onMove);
  expect(observed).toEqual({
    capture: true,
    pan: false,
    origin: heldOrigin,
    zoom: heldZoom,
  });
  const mid = centre(stage);
  const end = centre(outside.element());
  const outsideBearing =
    ((Math.atan2(end.x - mid.x, mid.y - end.y) * 180) / Math.PI + 360) % 360;
  expect(Math.abs(Number(direction()) - outsideBearing)).toBeLessThan(2);
  const released = centre(handle);
  wheel(true);
  await expect.poll(() => zoom.element().textContent).not.toBe(heldZoom);
  expect(centre(handle)).toEqual(released);
  const zoomedOrigin = gridOrigin();
  wheel(false);
  await expect.poll(gridOrigin).not.toEqual(zoomedOrigin);
  expect(centre(handle)).toEqual(released);
});

test("Cancellation and a tool change release the light drag immediately", async (context) => {
  mountEditor(context);
  const stage = lightStage();
  for (const interrupt of ["pointercancel", "tool change"]) {
    await lightTool.click();
    const handle = lightHandle.element() as HTMLElement;
    const before = gridOrigin();
    let interrupted = false;
    const onMove = (event: PointerEvent) => {
      if (!event.buttons || interrupted) return;
      interrupted = true;
      if (interrupt === "pointercancel")
        handle.dispatchEvent(
          new PointerEvent("pointercancel", {
            pointerId: event.pointerId,
            bubbles: true,
          }),
        );
      else
        handle.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "n",
            code: "KeyN",
            bubbles: true,
          }),
        );
      flushSync();
      stage.dispatchEvent(
        new WheelEvent("wheel", {
          deltaX: 64,
          bubbles: true,
          cancelable: true,
        }),
      );
    };
    handle.addEventListener("pointermove", onMove);
    await lightHandle.dropTo(page.elementLocator(stage), { force: true });
    handle.removeEventListener("pointermove", onMove);
    expect(interrupted).toBe(true);
    await expect.poll(() => gridOrigin()).not.toEqual(before);
    if (interrupt === "tool change")
      await expect.element(lightHandle).not.toBeInTheDocument();
  }
});

test("Edit precise angles independently, remember an overhead bearing, and restore the exact default", async ({
  onTestFinished,
}) => {
  const ridge = setNodeAxis(seedModel(28), ["body/spine"], "z", 12);
  const precise = { direction: 89.312345678, elevation: 41.812345678 };
  const existing = localStorage.getItem(LIBRARY_KEY);
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify({
      version: 1,
      active: 1,
      designs: [{ id: 1, model: serializeModel({ ...ridge, light: precise }) }],
    }),
  );
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const open = () =>
    mount(ShipCadEditor, { target: host, props: { draftEnabled: true } });
  let editor = open();
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
    if (existing === null) localStorage.removeItem(LIBRARY_KEY);
    else localStorage.setItem(LIBRARY_KEY, existing);
  });
  const saved = () => {
    const source = localStorage.getItem(LIBRARY_KEY);
    assert(source);
    const decoded = decodeModel(JSON.parse(source).designs[0].model);
    assert(decoded.kind === "valid");
    return decoded.model;
  };
  const keys = async (name: "Direction" | "Elevation", sequence: string) => {
    (angleSlider(name).element() as HTMLElement).focus();
    await userEvent.keyboard(sequence);
  };
  const surfaceTool = page.getByRole("radio", { name: "Select Surface" });
  const faceNames = async () => {
    await surfaceTool.click();
    return page
      .getByRole("listbox", { name: "Model surfaces" })
      .getByRole("option")
      .elements()
      .map((el) => el.textContent?.trim());
  };
  await lightTool.click();
  expect(saved().light).toEqual(precise);
  await keys("Direction", "{Home}{ArrowLeft}");
  expect(saved().light).toEqual({
    direction: 359,
    elevation: precise.elevation,
  });
  await keys("Direction", "{ArrowRight}");
  expect(saved().light).toEqual({ direction: 0, elevation: precise.elevation });
  await workbenchButton("Reset light").click();
  expect(saved().light).toEqual(DEFAULT_LIGHT);
  await keys("Elevation", "{End}{ArrowRight}");
  expect(saved().light).toEqual({
    direction: DEFAULT_LIGHT.direction,
    elevation: 90,
  });
  const overhead = await faceNames();
  await lightTool.click();
  await keys("Direction", `{Home}${"{ArrowRight}".repeat(90)}`);
  expect(saved().light).toEqual({ direction: 90, elevation: 90 });
  expect(await faceNames()).toEqual(overhead);
  await workbenchButton("Add a Design").click();
  await lightTool.click();
  await expect
    .element(angleSlider("Elevation"))
    .toHaveValue(String(Math.round(DEFAULT_LIGHT.elevation)));
  await workbenchButton("Design 1").click();
  await lightTool.click();
  await expect.element(angleSlider("Direction")).toHaveValue("90");
  await unmount(editor);
  editor = open();
  await lightTool.click();
  await expect.element(angleSlider("Elevation")).toHaveValue("90");
  const mid = centre(lightStage());
  const handle = centre(lightHandle.element());
  expect(handle.x).toBeGreaterThan(mid.x);
  expect(handle.y).toBeCloseTo(mid.y, 0);
  await keys("Elevation", "{Home}{ArrowLeft}");
  expect(saved().light).toEqual({ direction: 90, elevation: 0 });
  const lowered = await faceNames();
  expect(lowered).not.toEqual(overhead);
  expect(saved().nodes).toEqual(ridge.nodes);
  expect(saved().faces).toEqual(ridge.faces);
});
