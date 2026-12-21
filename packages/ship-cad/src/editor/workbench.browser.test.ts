import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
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
    return { svg, parts: decoded.model.parts, faces: decoded.model.faces };
  }
  const preview = page.getByRole("img", { name: "2× flight preview" });
  const previewImage = () =>
    preview.element().querySelectorAll("canvas")[1].toDataURL();
  return { host, reopen, exported, previewImage };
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
  expect(stage.element().querySelector(".facet.hovered")).toBeNull();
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

test("Retain facet choices across resets and reopening", async ({
  onTestFinished,
}) => {
  const previous = localStorage.getItem(LIBRARY_KEY);
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify({
      version: 1,
      active: 1,
      designs: [{ id: 1, model: serializeModel(seedModel()) }],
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
    if (previous === null) localStorage.removeItem(LIBRARY_KEY);
    else localStorage.setItem(LIBRARY_KEY, previous);
  });
  const saved = () => {
    const source = localStorage.getItem(LIBRARY_KEY);
    assert(source);
    const decoded = decodeModel(JSON.parse(source).designs[0].model);
    assert(decoded.kind === "valid");
    return decoded.model.light;
  };
  await lightTool.click();
  await page.getByText("Classic", { exact: true }).click();
  const contrast = page.getByRole("slider", {
    name: "Facet contrast",
    exact: true,
  });
  (contrast.element() as HTMLElement).focus();
  await userEvent.keyboard("{Home}{ArrowLeft}{ArrowRight}");
  expect(saved().contrast).toBe(60);
  await userEvent.keyboard("{End}{ArrowRight}");
  expect(saved().contrast).toBe(200);
  await workbenchButton("Reset light").click();
  expect(saved()).toMatchObject({ response: "classic", contrast: 200 });
  await unmount(editor);
  editor = open();
  await lightTool.click();
  expect(saved()).toMatchObject({ response: "classic", contrast: 200 });
  await workbenchButton("Reset facet contrast").click();
  expect(saved()).toMatchObject({ response: "classic", contrast: 100 });
});

test("Curve Edge previews, cancels and straightens a mirrored pull", async (context) => {
  mountEditor(context);
  await page.getByRole("radio", { name: "Curve Edge" }).click();
  const { stage, position } = modelStage("Curve Edge stage");
  const curves = () =>
    stage.element().querySelectorAll('path.face-preview[d*="Q"]').length;
  const element = stage.element();
  assert(element instanceof HTMLElement);
  element.focus();
  await userEvent.keyboard("{ArrowRight}{Enter}{ArrowUp}");
  expect(curves()).toBe(2);
  await userEvent.keyboard("{Escape}");
  expect(curves()).toBe(0);
  await userEvent.keyboard("{ArrowRight}{Enter}{ArrowUp}{Enter}{Enter}");
  const straighten = page.getByRole("button", { name: "Straighten" });
  await straighten.click();
  expect(curves()).toBe(0);
  await expect.element(stage).toHaveFocus();
  await userEvent.keyboard("{Control>}z{/Control}");
  expect(curves()).toBe(2);
  const arc = element.querySelector('path.face-preview[d*="Q"]');
  assert(arc instanceof SVGPathElement);
  const mid = arc.getPointAtLength(arc.getTotalLength() / 2);
  await stage.click({ position: position(mid.x, mid.y) });
  await expect.element(stage).toHaveFocus();
  await straighten.click();
  expect(curves()).toBe(0);
});

test("Curve refinement survives reopening without committing a cancelled preview", async (context) => {
  const workbench = mountSavedPage(context);
  await page.getByRole("radio", { name: "Curve Edge" }).click();
  const stage = modelStage("Curve Edge stage").stage;
  const element = stage.element();
  assert(element instanceof HTMLElement);
  element.focus();
  await userEvent.keyboard("{ArrowRight}{Enter}{ArrowUp}{Enter}{Enter}");
  const reach = page.getByRole("spinbutton", { name: "Reach (%)" });
  await reach.fill("65");
  await page.getByRole("button", { name: "Apply refinement" }).click();
  const committed = await workbench.exported();
  const curves = committed.faces.flatMap((face) => face.curves ?? []);
  expect(curves.map((curve) => curve.reach)).toEqual([0.65, 0.65]);
  const flight = workbench.previewImage();
  await workbench.reopen();
  await page.getByRole("radio", { name: "Curve Edge" }).click();
  const reopened = modelStage("Curve Edge stage");
  const arc = reopened.stage
    .element()
    .querySelector('path.face-preview[d*="Q"]');
  assert(arc instanceof SVGPathElement);
  const mid = arc.getPointAtLength(arc.getTotalLength() / 2);
  await reopened.stage.click({ position: reopened.position(mid.x, mid.y) });
  await expect.element(reach).toHaveValue(65);
  await reach.fill("80");
  await userEvent.keyboard("{Escape}");
  await expect.element(reach).toHaveValue(65);
  const [handle, smooth] = reopened.stage
    .element()
    .querySelectorAll("circle.pending-point");
  assert(
    handle instanceof SVGCircleElement && smooth instanceof SVGCircleElement,
  );
  const x = handle.cx.baseVal.value,
    y = handle.cy.baseVal.value;
  const { position } = modelStage("Curve Edge stage");
  await userEvent.dragAndDrop(reopened.stage, reopened.stage, {
    sourcePosition: position(x, y),
    targetPosition: position(
      (x + smooth.cx.baseVal.value) / 2,
      (y + smooth.cy.baseVal.value) / 2,
    ),
  });
  const dragged = Number((reach.element() as HTMLInputElement).value);
  expect(Math.abs(dragged - 32.5)).toBeLessThan(2);
  const outline = () =>
    Array.from(
      reopened.stage.element().querySelectorAll('path.face-preview[d*="Q"]'),
      (path) => path.getAttribute("d"),
    );
  const preview = outline();
  await userEvent.keyboard("{Escape}");
  await expect.element(reach).toHaveValue(65);
  await reach.fill(String(dragged));
  expect(outline()).toEqual(preview);
  await userEvent.keyboard("{Escape}");
  await reach.fill("-5");
  await expect
    .element(page.getByRole("button", { name: "Apply refinement" }))
    .toBeDisabled();
  await userEvent.keyboard("{Escape}");
  await expect.element(reach).toHaveValue(65);
  expect((await workbench.exported()).faces).toEqual(committed.faces);
  expect(workbench.previewImage() === flight).toBe(true);
});

test("Both Smooth restores both reaches, cancels a segment pull and retains the remaining guide", async (context) => {
  const workbench = mountSavedPage(context);
  const tool = page.getByRole("radio", { name: "Curve Edge" });
  await tool.click();
  const element = modelStage("Curve Edge stage").stage.element();
  assert(element instanceof HTMLElement);
  element.focus();
  await userEvent.keyboard(
    "{ArrowRight}{ArrowRight}{Enter}{ArrowUp}{Enter}{Enter}",
  );
  const guides = page.getByRole("combobox", { name: "Smooth end and guide" });
  await guides.selectOptions("2");
  const wing = page.getByRole("spinbutton", { name: /wing-tip reach/i });
  const shoulder = page.getByRole("spinbutton", { name: /shoulder reach/i });
  await wing.fill("40");
  expect((wing.element() as HTMLInputElement).valueAsNumber).toBe(40);
  await shoulder.fill("15");
  expect((wing.element() as HTMLInputElement).valueAsNumber).toBe(40);
  const apply = page.getByRole("button", { name: "Apply refinement" });
  await apply.click();
  await workbench.reopen();
  await tool.click();
  const { stage, position } = modelStage("Curve Edge stage");
  const arc = stage.element().querySelector('path.face-preview[d*="C"]');
  assert(arc instanceof SVGPathElement);
  const mid = arc.getPointAtLength(arc.getTotalLength() / 2);
  await stage.click({ position: position(mid.x, mid.y) });
  expect((wing.element() as HTMLInputElement).valueAsNumber).toBe(40);
  await expect.element(shoulder).toHaveValue(15);
  const reopened = modelStage("Curve Edge stage");
  await userEvent.dragAndDrop(stage, stage, {
    sourcePosition: reopened.position(mid.x, mid.y),
    targetPosition: reopened.position(mid.x, mid.y + 1),
  });
  const first = (wing.element() as HTMLInputElement).valueAsNumber;
  const second = (shoulder.element() as HTMLInputElement).valueAsNumber;
  expect(first).toBeGreaterThan(40);
  expect(second).toBeGreaterThan(15);
  await userEvent.keyboard("{Escape}");
  await expect.element(wing).toHaveValue(40);
  await expect.element(shoulder).toHaveValue(15);
  await guides.selectOptions("1");
  await apply.click();
  const curves = (await workbench.exported()).faces.flatMap(
    (face) => face.curves ?? [],
  );
  expect(curves.map((c) => c.second)).toEqual([undefined, undefined]);
  expect(curves.map((c) => c.reach)).toEqual([0.15, 0.15]);
});
