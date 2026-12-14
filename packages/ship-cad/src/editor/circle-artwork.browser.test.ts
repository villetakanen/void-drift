import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { BUILD_FLIGHT_SCALE } from "@void-drift/mode-a";
import { mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { resolveFaces } from "../lib/model";
import { CURRENT_MODEL_VERSION, type Model } from "../lib/model-schema";
import { serializeModel } from "../lib/saved-model";
import { LIBRARY_KEY } from "./design-storage";
import ShipCadEditor from "./ShipCadEditor.svelte";

const disc = { kind: "circle", colormap: "weapon", x: 0, y: 0 } as const;
const mesh = "ridge";
const model: Model = {
  version: CURRENT_MODEL_VERSION,
  light: { direction: 270, elevation: 0 },
  parts: [
    { ...disc, id: "rim", name: "Rim", radius: 30, appearance: "raised" },
    { ...disc, id: "well", name: "Well", radius: 18, appearance: "recessed" },
    { kind: "mesh", id: mesh, name: "Ridge", colormap: "ship" },
  ],
  nodes: [
    { id: "tip", mesh, x: 0, y: 0, z: 12, mirror: null },
    { id: "bow", mesh, x: 0, y: -24, z: 12, mirror: null },
    { id: "left", mesh, x: -18, y: -24, z: 0, mirror: "right" },
    { id: "right", mesh, x: 18, y: -24, z: 0, mirror: "left" },
  ],
  faces: [
    { id: "port", mesh, nodes: ["tip", "left", "bow"] },
    { id: "starboard", mesh, nodes: ["tip", "bow", "right"] },
  ],
  panels: [],
};

function pixels(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  scale: number,
) {
  const ctx = canvas.getContext("2d");
  assert(ctx);
  return (x: number, y: number) => [
    ...ctx.getImageData(
      Math.floor(x0 + x * scale),
      Math.floor(y0 + y * scale),
      1,
      1,
    ).data,
  ];
}

async function renderMaster(blob: Blob, current: Model) {
  const svg = new DOMParser().parseFromString(
    await blob.text(),
    "image/svg+xml",
  );
  expect(svg.querySelector("metadata#shipcad-model")?.textContent).toBe(
    serializeModel(current),
  );
  expect(svg.documentElement.getAttribute("viewBox")).toBe("-30 -30 60 60");
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 600;
    const ctx = canvas.getContext("2d");
    assert(ctx);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

test("keeps opposing Weapon gradients fixed under a relit ridge on stage, in flight and in exported SVG", async ({
  onTestFinished,
}) => {
  const existing = localStorage.getItem(LIBRARY_KEY);
  const json = serializeModel(model);
  assert(json);
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify({
      version: 1,
      active: 1,
      designs: [{ id: 1, model: json }],
    }),
  );
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const editor = mount(ShipCadEditor, { target: host });
  const urls = vi.spyOn(URL, "createObjectURL");
  const download = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  onTestFinished(async () => {
    download.mockRestore();
    urls.mockRestore();
    await unmount(editor);
    host.remove();
    if (existing === null) localStorage.removeItem(LIBRARY_KEY);
    else localStorage.setItem(LIBRARY_KEY, existing);
  });

  async function artwork(direction: number) {
    await page.getByRole("radio", { name: "Select Surface" }).click();
    const current = { ...model, light: { ...model.light, direction } };
    editor.downloadMaster();
    const blob = urls.mock.lastCall?.[0];
    assert(blob instanceof Blob);
    const master = await renderMaster(blob, current);
    const stage = host.querySelector<HTMLCanvasElement>(
      "canvas[aria-hidden=true]",
    );
    const overlay = host.querySelector<SVGSVGElement>('[role="listbox"] svg');
    const transform = overlay?.getScreenCTM();
    assert(stage && transform);
    const box = stage.getBoundingClientRect();
    const ratio = stage.width / box.width;
    const views: Record<string, ReturnType<typeof pixels>> = {
      stage: pixels(
        stage,
        (transform.e - box.left) * ratio,
        (transform.f - box.top) * ratio,
        transform.a * ratio,
      ),
      svg: pixels(master, 300, 300, 10),
    };
    for (const zoom of [1, 2, 4, 8]) {
      const pane = page
        .getByRole("img", { name: `${zoom}× flight preview` })
        .element();
      const world = pane.querySelectorAll("canvas")[1];
      const dpr = world.width / world.clientWidth;
      views[`${zoom}×`] = pixels(
        world,
        world.width / 2,
        world.height / 2,
        (BUILD_FLIGHT_SCALE * zoom * dpr) / 2,
      );
    }
    const swatch = document.createElement("canvas");
    const ctx = swatch.getContext("2d");
    assert(ctx);
    ctx.fillStyle = resolveFaces(current)[1].color;
    ctx.fillRect(0, 0, 1, 1);
    const ridge = pixels(swatch, 0, 0, 1)(0, 0);
    return Object.entries(views).map(([name, sample]) => {
      // The starboard face crosses both the rim and the well.
      expect(sample(4.5, -20), name).toEqual(ridge);
      expect(sample(4.5, -13.5), name).toEqual(ridge);
      const rim = [sample(-22, -11), sample(22, 11)];
      const well = [sample(-12, -6), sample(12, 6)];
      expect(rim[0][1], name).toBeGreaterThan(rim[1][1] + 20);
      expect(well[0][1], name).toBeLessThan(well[1][1] - 20);
      return { name, rim, well };
    });
  }

  await page.getByRole("button", { name: "Collapse Designs" }).click();
  await page.getByRole("button", { name: "Fit to model", exact: true }).click();
  const original = await artwork(270);
  await page.getByRole("radio", { name: "Light", exact: true }).click();
  const direction = page
    .getByRole("slider", { name: "Direction", exact: true })
    .element();
  assert(direction instanceof HTMLInputElement);
  direction.value = "90";
  direction.dispatchEvent(new Event("input", { bubbles: true }));
  expect(await artwork(90)).toEqual(original);
});
