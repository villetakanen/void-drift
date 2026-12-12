import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { BUILD_FLIGHT_SCALE } from "@void-drift/mode-a";
import { mount, unmount } from "svelte";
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

test("relights the ridge on stage, in every flight preview and in the SVG", async ({
  onTestFinished,
}) => {
  const ridge = setNodeAxis(seedModel(28), ["body/spine"], "z", 12);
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
        const scale = ((BUILD_FLIGHT_SCALE * zoom) / 2) * dpr;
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
