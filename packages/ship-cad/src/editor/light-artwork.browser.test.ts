import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { mount, tick, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { faceCentroid, seedModel } from "../lib/body";
import { resolveFaces } from "../lib/model";
import { setNodeAxis } from "../lib/node-position";
import { serializeModel } from "../lib/saved-model";
import { LIBRARY_KEY } from "./design-storage";
import ShipCadEditor from "./ShipCadEditor.svelte";

function sample(canvas: HTMLCanvasElement, x: number, y: number) {
  const ctx = canvas.getContext("2d");
  assert(ctx);
  return [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data];
}

function rgba(css: string) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  assert(ctx);
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  return sample(canvas, 0, 0);
}

for (const width of [4, 28]) {
  test(`relights a mirrored fold of width ${width} on stage, in flight previews and in the SVG`, async ({
    onTestFinished,
  }) => {
    const seed = seedModel(width);
    const ridge = setNodeAxis(seed, ["body/spine"], "z", 50);
    expect(ridge.nodes.map(({ x, y }) => ({ x, y }))).toEqual(
      seed.nodes.map(({ x, y }) => ({ x, y })),
    );
    expect(ridge.nodes.find((node) => node.id === "body/spine")?.z).toBe(50);
    const model = { ...ridge, light: { direction: 270, elevation: 0 } };
    const existing = localStorage.getItem(LIBRARY_KEY);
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

    await page.getByRole("radio", { name: "Select Surface" }).click();
    async function checkArtwork(direction: number) {
      const current = { ...model, light: { ...model.light, direction } };
      const faces = resolveFaces(current);
      editor.downloadMaster();
      const blob = urls.mock.lastCall?.[0];
      assert(blob instanceof Blob);
      const svg = new DOMParser().parseFromString(
        await blob.text(),
        "image/svg+xml",
      );
      const stage = host.querySelector<HTMLCanvasElement>(
        "canvas[aria-hidden=true]",
      );
      const overlay = host.querySelector<SVGSVGElement>('[role="listbox"] svg');
      assert(stage && overlay);
      const transform = overlay.getScreenCTM();
      assert(transform);
      const box = stage.getBoundingClientRect();
      for (const index of [0, faces.length - 1]) {
        const face = faces[index];
        const { x, y } = faceCentroid(face);
        const screen = new DOMPoint(x, y).matrixTransform(transform);
        const expected = rgba(face.color);
        await expect
          .element(
            page.getByRole("option", {
              name: `Face ${index + 1}, ${face.side}, LCH step ${face.shade}`,
              exact: true,
            }),
          )
          .toBeInTheDocument();
        expect(
          sample(
            stage,
            ((screen.x - box.left) * stage.width) / box.width,
            ((screen.y - box.top) * stage.height) / box.height,
          ),
        ).toEqual(expected);
        expect(
          svg.querySelectorAll("path[fill]")[index].getAttribute("fill"),
        ).toBe(face.color);
        for (const zoom of [1, 2, 4, 8]) {
          const pane = page
            .getByRole("img", { name: `${zoom}× flight preview` })
            .element();
          const world = pane.querySelectorAll("canvas")[1];
          const dpr = world.width / world.clientWidth;
          const scale = (zoom / 2) * dpr;
          expect(
            sample(
              world,
              world.width / 2 + x * scale,
              world.height / 2 + y * scale,
            ),
          ).toEqual(expected);
        }
      }
    }
    await checkArtwork(270);
    await page.getByRole("radio", { name: "Light", exact: true }).click();
    const direction = page
      .getByRole("slider", { name: "Direction", exact: true })
      .element();
    assert(direction instanceof HTMLInputElement);
    direction.value = "90";
    direction.dispatchEvent(new Event("input", { bubbles: true }));
    await page.getByRole("radio", { name: "Select Surface" }).click();
    await checkArtwork(90);
  });
}

test("a 50 WU hull spans 25, 50, 100 and 200 CSS pixels in flight", async ({
  onTestFinished,
}) => {
  const seed = seedModel();
  const hull = {
    ...seed,
    nodes: seed.nodes.map((node) => ({
      ...node,
      y: node.y === -24 ? -25 : node.y === 20 ? 25 : node.y,
    })),
  };
  const existing = localStorage.getItem(LIBRARY_KEY);
  const model = serializeModel(hull);
  assert(model);
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify({ version: 1, active: 1, designs: [{ id: 1, model }] }),
  );
  const host = document.createElement("div");
  host.style.height = "100vh";
  document.body.append(host);
  const editor = mount(ShipCadEditor, { target: host });
  onTestFinished(async () => {
    await unmount(editor);
    host.remove();
    if (existing === null) localStorage.removeItem(LIBRARY_KEY);
    else localStorage.setItem(LIBRARY_KEY, existing);
  });

  await tick();
  for (const [zoom, length] of [
    [1, 25],
    [2, 50],
    [4, 100],
    [8, 200],
  ]) {
    const pane = page
      .getByRole("img", { name: `${zoom}× flight preview` })
      .element();
    const world = pane.querySelectorAll("canvas")[1];
    const ctx = world.getContext("2d");
    assert(ctx);
    const column = ctx.getImageData(world.width / 2, 0, 1, world.height);
    const painted = column.data.filter((alpha, i) => i % 4 === 3 && alpha > 0);
    // Rasterization can cover partial pixels at the nose and stern.
    const dpr = world.height / world.getBoundingClientRect().height;
    expect(Math.abs(painted.length / dpr - length)).toBeLessThanOrEqual(
      1 / dpr,
    );
  }
});
