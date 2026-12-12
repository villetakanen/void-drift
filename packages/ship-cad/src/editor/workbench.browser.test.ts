import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { assert, expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { decodeModel } from "../lib/saved-model";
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
  ).toEqual(["Add mesh", "Add cockpit", "Raise", "Lower", "Delete layer"]);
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

test("Restore edited layers and hand the visible ship to SVG export", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const saved = [LIBRARY_KEY, DRAFT_KEY].map((key) => ({
    key,
    value: localStorage.getItem(key),
  }));
  for (const { key } of saved) localStorage.removeItem(key);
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
  await selectLayer.click();
  const preview = page.getByRole("img", { name: "2× flight preview" });
  const previewImage = () =>
    preview.element().querySelectorAll("canvas")[1].toDataURL();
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
