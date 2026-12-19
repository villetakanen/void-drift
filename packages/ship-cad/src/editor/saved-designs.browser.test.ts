import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, unmount } from "svelte";
import { assert, expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { seedModel } from "../lib/body";
import ShipCadPage from "../route/ShipCadPage.svelte";
import { LIBRARY_KEY, SEMVER_LIBRARY_KEY } from "./design-storage";

type SavedDesign = { id: number; model: string };
type SavedLibrary = {
  version: 1;
  active: number | null;
  designs: SavedDesign[];
};

function openWorkbench(
  { onTestFinished }: TestContext,
  source: SavedLibrary,
  key = LIBRARY_KEY,
) {
  const keys = [LIBRARY_KEY, SEMVER_LIBRARY_KEY];
  const prior = keys.map((name) => [name, localStorage.getItem(name)] as const);
  for (const name of keys) localStorage.removeItem(name);
  const raw = JSON.stringify(source);
  localStorage.setItem(key, raw);
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const open = () =>
    mount(ShipCadPage, {
      target: host,
      props: { cockpits: [], draftEnabled: true },
    });
  let workbench: ReturnType<typeof open> | undefined;
  onTestFinished(async () => {
    if (workbench) await unmount(workbench);
    host.remove();
    for (const [name, value] of prior) {
      if (value === null) localStorage.removeItem(name);
      else localStorage.setItem(name, value);
    }
  });
  return {
    host,
    raw,
    async reopen() {
      if (workbench) await unmount(workbench);
      workbench = open();
    },
  };
}

function readLibrary(): SavedLibrary {
  const raw = localStorage.getItem(LIBRARY_KEY);
  assert(raw);
  return JSON.parse(raw);
}

const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const design = (id: number) => button(`Design ${id}`);
const status = (text: string) =>
  page.getByRole("status").getByText(text, { exact: true });
const selectLayer = page.getByRole("radio", { name: "Select Layer" });
const layerList = page.getByRole("listbox", { name: "Layers", exact: true });
const layer = (name: string) =>
  layerList.getByRole("option", { name, exact: true });
const lightTool = page.getByRole("radio", { name: "Light", exact: true });
const direction = page.getByRole("slider", { name: "Direction", exact: true });

async function setDirection(value: number) {
  await lightTool.click();
  const field = direction.element();
  assert(field instanceof HTMLInputElement);
  field.value = String(value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await expect.element(direction).toHaveValue(String(value));
}

async function renameLayer(name: string, next: string) {
  await layer(name).click();
  await userEvent.keyboard("{F2}");
  await layerList.getByRole("textbox").fill(next);
  await userEvent.keyboard("{Enter}");
}

test("Edit known layers and export complete metadata for an incomplete design", async (context) => {
  const seed = seedModel();
  const hull = { ...seed.parts[0], detail: { revision: [4, false] } };
  const fin = {
    kind: "mesh",
    id: "fin",
    name: "Fin",
    colormap: "ship",
    detail: ["fin", { scale: 4 }],
  };
  const future = {
    kind: "spline-array",
    id: "future/ornament\u0001",
    name: "Ornament",
    x: 0,
    y: -6,
    radius: 500,
    profile: {
      points: [
        [0, 0],
        [1, 2],
      ],
      label: "A & <B> ]]> 🚀",
    },
  };
  const known = {
    ...seed,
    version: "2.8.2",
    extension: { material: "titanium" },
    light: { ...seed.light, tint: [50, 100] },
    parts: [hull, fin],
  };
  const source = { ...known, parts: [hull, future, fin] };
  const workbench = openWorkbench(context, {
    version: 1,
    active: 2,
    designs: [
      { id: 1, model: JSON.stringify(known) },
      { id: 2, model: JSON.stringify(source) },
    ],
  });
  const clickDownload = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  context.onTestFinished(() => clickDownload.mockRestore());
  async function exported() {
    await button("Download SVG").click();
    const link = clickDownload.mock.contexts.at(-1);
    assert(link instanceof HTMLAnchorElement);
    expect(link.download).toBe("ship.svg");
    const response = await fetch(link.href);
    const svg = new DOMParser().parseFromString(
      await response.text(),
      "image/svg+xml",
    );
    expect(svg.querySelector("parsererror")).toBeNull();
    const children = [...svg.documentElement.children];
    const metadata = children.filter(
      (element) => element.localName === "metadata",
    );
    expect(metadata.map((element) => element.id)).toEqual(["shipcad-model"]);
    return {
      bounds: svg.documentElement.getAttribute("viewBox"),
      shapes: children
        .filter((element) => element.localName !== "metadata")
        .map((element) => element.outerHTML),
      model: JSON.parse(metadata[0].textContent ?? "null"),
    };
  }
  const layerStage = page.getByRole("listbox", { name: "Layers on stage" });
  const openWarning = status("Some artwork cannot be displayed.");
  const downloadWarning = status(
    "Downloaded SVG artwork is incomplete. Its metadata preserves every layer.",
  );
  function artwork() {
    const stage =
      workbench.host.querySelector<HTMLCanvasElement>(".editor > canvas");
    const overlay = layerStage.element().querySelector("svg");
    assert(stage && overlay);
    return {
      stage: stage.toDataURL(),
      viewBox: overlay.getAttribute("viewBox"),
      previews: page
        .getByRole("img", { name: /flight preview/ })
        .elements()
        .map((preview) => preview.querySelectorAll("canvas")[1].toDataURL()),
    };
  }
  await workbench.reopen();
  await expect.element(openWarning).toBeVisible();
  await design(1).click();
  await expect.element(openWarning).not.toBeInTheDocument();
  await selectLayer.click();
  await button("Fit to model").click();
  const knownArtwork = artwork();
  expect(knownArtwork.previews).toHaveLength(4);
  const knownSvg = await exported();
  expect(knownSvg.shapes.length).toBeGreaterThan(0);
  await expect.element(downloadWarning).not.toBeInTheDocument();

  await design(2).click();
  await selectLayer.click();
  await button("Fit to model").click();
  await expect
    .poll(() => {
      const partial = artwork();
      return {
        stageMatches: partial.stage === knownArtwork.stage,
        viewBox: partial.viewBox,
        previewsMatch: partial.previews.map(
          (preview, i) => preview === knownArtwork.previews[i],
        ),
      };
    })
    .toEqual({
      stageMatches: true,
      viewBox: knownArtwork.viewBox,
      previewsMatch: [true, true, true, true],
    });
  expect(
    layerList
      .getByRole("option")
      .elements()
      .map((row) => row.getAttribute("aria-label")),
  ).toEqual(["Fin", "Hull"]);
  expect(
    layerStage
      .getByRole("option")
      .elements()
      .map((row) => row.textContent?.trim()),
  ).toEqual(["Hull", "Fin"]);
  const overlay = layerStage.element().querySelector("svg");
  assert(overlay);
  const transform = overlay.getScreenCTM();
  assert(transform);
  const hit = new DOMPoint(future.x, future.y).matrixTransform(transform);
  const stage = layerStage.element().getBoundingClientRect();
  await layerStage.click({
    position: { x: hit.x - stage.left, y: hit.y - stage.top },
  });
  await expect.element(layer("Hull")).toHaveAttribute("aria-selected", "true");
  const partialSvg = await exported();
  expect(partialSvg.bounds).toBe(knownSvg.bounds);
  expect(partialSvg.shapes).toEqual(knownSvg.shapes);
  expect(partialSvg.model).toEqual(source);
  await expect.element(downloadWarning).toBeVisible();

  await renameLayer("Hull", "Armour");
  await renameLayer("Fin", "Wing");
  await button("Lower").click();
  await setDirection(90);
  await workbench.reopen();
  await expect.element(design(2)).toHaveAttribute("aria-pressed", "true");
  await expect.element(openWarning).toBeVisible();
  await selectLayer.click();
  expect(
    layerList
      .getByRole("option")
      .elements()
      .map((row) => row.getAttribute("aria-label")),
  ).toEqual(["Armour", "Wing"]);
  const expected = {
    ...source,
    light: { ...source.light, direction: 90 },
    parts: [{ ...fin, name: "Wing" }, future, { ...hull, name: "Armour" }],
  };
  const restored = readLibrary();
  expect(restored.designs.map(({ id }) => id)).toEqual([1, 2]);
  expect(JSON.parse(restored.designs[1].model)).toEqual(expected);

  await layer("Wing").click();
  await button("Delete layer").click();
  const saved = JSON.parse(readLibrary().designs[1].model);
  expect(saved).toEqual({ ...expected, parts: expected.parts.slice(1) });
  const editedSvg = await exported();
  expect(editedSvg.bounds).toBe(knownSvg.bounds);
  expect(editedSvg.model).toEqual(saved);
  await expect.element(downloadWarning).toBeVisible();
  await expect.element(selectLayer).toBeChecked();
});

test.for([true, false])(
  "Preserve unrestorable designs through edits (restorable peer: %s)",
  async (hasPeer, context) => {
    const originals = [
      { id: 3, model: '{ "version": "3.0.0", "parts": 0 }' },
      {
        id: 4,
        model: JSON.stringify(
          {
            ...seedModel(),
            version: "1.8.2",
            parts: [
              ...seedModel().parts,
              { kind: "spline", id: "curve", x: 4 },
            ],
          },
          null,
          2,
        ),
      },
      { id: 5, model: "{ broken" },
    ];
    const designs = hasPeer
      ? [...originals, { id: 7, model: JSON.stringify(seedModel()) }]
      : originals;
    const workbench = openWorkbench(context, {
      version: 1,
      active: 3,
      designs,
    });
    const active = hasPeer ? 7 : 6;
    await workbench.reopen();
    for (const id of [3, 4, 5]) await expect.element(design(id)).toBeDisabled();
    await expect
      .element(design(active))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(status("Design 3 uses an unsupported format version."))
      .toBeVisible();
    await expect
      .element(
        status(
          "Design 4 contains geometry that cannot be converted and cannot be edited.",
        ),
      )
      .toBeVisible();
    await expect
      .element(status("Design 5 contains invalid model data."))
      .toBeVisible();
    expect(localStorage.getItem(LIBRARY_KEY)).toBe(workbench.raw);

    await setDirection(95);
    await workbench.reopen();
    await expect
      .element(design(active))
      .toHaveAttribute("aria-pressed", "true");
    await lightTool.click();
    await expect.element(direction).toHaveValue("95");
    const saved = readLibrary();
    expect(saved.active).toBe(active);
    expect(saved.designs.map(({ id }) => id)).toEqual([3, 4, 5, active]);
    expect(saved.designs.slice(0, 3)).toEqual(originals);
  },
);

test("Keep edits and design switching in memory after a required library read fails", async (context) => {
  const original = {
    version: 1 as const,
    active: 4,
    designs: [{ id: 4, model: JSON.stringify(seedModel()) }],
  };
  const workbench = openWorkbench(context, original, SEMVER_LIBRARY_KEY);
  const getItem = Storage.prototype.getItem;
  let blocked = true;
  const reads = vi
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation(function (this: Storage, key) {
      if (key === SEMVER_LIBRARY_KEY && blocked) {
        blocked = false;
        throw new Error("Blocked library read");
      }
      return getItem.call(this, key);
    });
  context.onTestFinished(() => reads.mockRestore());
  await workbench.reopen();
  const warning = status("Changes are not being saved in this browser.");
  await expect.element(warning).toBeVisible();
  await setDirection(90);
  await button("Add a Design").click();
  await expect.element(design(2)).toHaveAttribute("aria-pressed", "true");
  await setDirection(180);
  for (const [id, value] of [
    [1, "90"],
    [2, "180"],
  ] as const) {
    await design(id).click();
    await expect.element(design(id)).toHaveAttribute("aria-pressed", "true");
    await lightTool.click();
    await expect.element(direction).toHaveValue(value);
  }
  await expect.element(warning).toBeVisible();
  expect(localStorage.getItem(LIBRARY_KEY)).toBeNull();
  expect(localStorage.getItem(SEMVER_LIBRARY_KEY)).toBe(workbench.raw);
  await workbench.reopen();
  await expect.element(design(4)).toHaveAttribute("aria-pressed", "true");
  await expect.element(warning).not.toBeInTheDocument();
  expect(readLibrary()).toEqual(original);
  expect(localStorage.getItem(SEMVER_LIBRARY_KEY)).toBe(workbench.raw);
});

test("Restore deleted artwork across design switches and persist redo without history", async (context) => {
  const seed = seedModel();
  const fin = seedModel(undefined, "fin");
  const original = {
    ...seed,
    parts: [...seed.parts, { ...fin.parts[0], name: "Fin" }],
    nodes: [...seed.nodes, ...fin.nodes],
    faces: [...seed.faces, ...fin.faces],
  };
  const workbench = openWorkbench(context, {
    version: 1,
    active: 1,
    designs: [
      { id: 1, model: JSON.stringify(original) },
      { id: 2, model: JSON.stringify(seed) },
    ],
  });
  const savedModel = (id: number) => {
    const entry = readLibrary().designs.find((item) => item.id === id);
    assert(entry);
    return JSON.parse(entry.model);
  };
  await workbench.reopen();
  await selectLayer.click();
  await layer("Fin").click();
  await button("Delete layer").click();
  const deleted = savedModel(1);
  expect(deleted.parts).toEqual(seed.parts);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect.poll(() => savedModel(1)).toEqual(original);
  await design(2).click();
  await selectLayer.click();
  await renameLayer("Hull", "Armour");
  await design(1).click();
  await page.getByRole("button", { name: /^Redo/ }).click();
  await expect.poll(() => savedModel(1)).toEqual(deleted);
  await workbench.reopen();
  expect(savedModel(1)).toEqual(deleted);
  expect(savedModel(2).parts[0].name).toBe("Armour");
  await expect.element(button("Undo")).toBeDisabled();
  await expect.element(button("Redo")).toBeDisabled();
});

test("Undo and redo keyboard edits without losing saved lighting", async (context) => {
  const seed = seedModel();
  const workbench = openWorkbench(context, {
    version: 1,
    active: 1,
    designs: [{ id: 1, model: JSON.stringify(seed) }],
  });
  await workbench.reopen();
  await lightTool.click();
  const field = direction.element();
  assert(field instanceof HTMLInputElement);
  field.focus();
  const initial = Number(field.value);
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  const changed = Number(field.value);
  expect(changed).not.toBe(initial);
  await userEvent.keyboard("{Control>}z{/Control}");
  expect(Number(field.value)).not.toBe(changed);
  await userEvent.keyboard("{Control>}z{/Control}");
  expect(Number(field.value)).toBe(initial);
  await userEvent.keyboard("{Control>}y{/Control}");
  await userEvent.keyboard("{Control>}y{/Control}");
  expect(Number(field.value)).toBe(changed);
  await workbench.reopen();
  await lightTool.click();
  await expect.element(direction).toHaveValue(String(changed));
});

test("Cancel a live slider gesture without saving, then save one completed gesture", async (context) => {
  const seed = seedModel();
  const workbench = openWorkbench(context, {
    version: 1,
    active: 1,
    designs: [{ id: 1, model: JSON.stringify(seed) }],
  });
  await workbench.reopen();
  await lightTool.click();
  const field = direction.element();
  assert(field instanceof HTMLInputElement);
  const initial = field.value;
  const saved = () =>
    JSON.parse(readLibrary().designs[0].model).light.direction;
  const initialSaved = saved();
  const input = (value: string) => {
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  field.focus();
  field.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  input("90");
  await expect.element(direction).toHaveValue("90");
  expect(saved()).toBe(initialSaved);
  await userEvent.keyboard("{Escape}");
  await expect.element(direction).toHaveValue(initial);
  input("120");
  field.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  await expect.element(direction).toHaveValue(initial);
  expect(saved()).toBe(initialSaved);
  await expect.element(button("Undo")).toBeDisabled();

  field.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  input("90");
  input("120");
  expect(saved()).toBe(initialSaved);
  field.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  await expect.poll(saved).toBe(120);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect.poll(saved).toBe(initialSaved);
  await expect.element(button("Undo")).toBeDisabled();
});
