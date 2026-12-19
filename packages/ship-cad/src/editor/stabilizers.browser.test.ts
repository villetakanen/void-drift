import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import ShipCadEditor from "./ShipCadEditor.svelte";

test("mirrored pairs retain edits and reveal cancellation or reinforcement", async ({
  onTestFinished,
}) => {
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
  await page.getByRole("radio", { name: "Stabilizers" }).click();
  const stage = page.getByRole("listbox", { name: "Stabilizers stage" });
  const element = stage.element() as HTMLElement;
  const svg = element.querySelector("svg");
  assert(svg);
  const position = (x: number, y: number) => {
    const matrix = svg.getScreenCTM();
    assert(matrix);
    const point = new DOMPoint(x, y).matrixTransform(matrix);
    const bounds = element.getBoundingClientRect();
    return { x: point.x - bounds.left, y: point.y - bounds.top };
  };
  const drag = (from: [number, number], to: [number, number]) => {
    // Synthetic pointer events do not establish browser pointer capture.
    const capture = element.setPointerCapture;
    element.setPointerCapture = () => {};
    const bounds = element.getBoundingClientRect();
    const send = (type: string, point: [number, number]) => {
      const p = position(...point);
      element.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: bounds.left + p.x,
          clientY: bounds.top + p.y,
        }),
      );
      flushSync();
    };
    try {
      send("pointerdown", from);
      send("pointermove", to);
      send("pointerup", to);
    } finally {
      element.setPointerCapture = capture;
    }
  };
  const fill = async (label: string, value: string) => {
    const input = page.getByLabelText(new RegExp(`^${label} `));
    await input.fill(value);
    await userEvent.keyboard("{Tab}");
  };
  await stage.click({ position: position(20, -10) });
  const slits = () => [
    ...element.querySelectorAll<SVGCircleElement>(
      ".stabilizers > circle.outlet",
    ),
  ];
  expect(slits()).toHaveLength(2);
  const centres = () =>
    slits().map((line) => ({
      x: Number(line.getAttribute("cx")),
      y: Number(line.getAttribute("cy")),
    }));
  expect(centres()).toEqual([
    { x: -20, y: -10 },
    { x: 20, y: -10 },
  ]);
  drag([-20, -10], [-25, -15]);
  expect(centres()).toEqual([
    { x: -25, y: -15 },
    { x: 25, y: -15 },
  ]);
  drag([-39, -15], [-25, -29]);
  await expect.element(page.getByLabelText("Aim (°)")).toHaveValue(0);
  await fill("Aim", "90");
  await fill("Fore/aft position", "-10");
  await stage.click({ position: position(25, 10) });
  await fill("Fore/aft position", "10");
  await page.getByText("Left", { exact: true }).click();
  await expect.element(page.getByText("Turn: zero u")).toBeInTheDocument();
  expect(element.querySelectorAll(".stabilizers > circle.active")).toHaveLength(
    0,
  );
  await page.getByText("Opposite side", { exact: true }).click();
  await expect
    .element(page.getByText("Turn: Left 20.00 u"))
    .toBeInTheDocument();
  await expect
    .element(page.getByText("Push: x 0.00, y 0.00 u"))
    .toBeInTheDocument();
  expect(element.querySelectorAll(".stabilizers > circle.active")).toHaveLength(
    2,
  );
  const stageCanvas = host.querySelector<HTMLCanvasElement>(".editor canvas");
  const previewCanvases = [
    ...host.querySelectorAll<HTMLCanvasElement>(
      ".flight-previews .preview canvas:nth-child(2)",
    ),
  ];
  assert(stageCanvas);
  expect(previewCanvases).toHaveLength(4);
  const leftImages = [stageCanvas, ...previewCanvases].map((canvas) =>
    canvas.toDataURL(),
  );
  await page.getByText("Right", { exact: true }).click();
  await expect
    .poll(() =>
      [stageCanvas, ...previewCanvases].every(
        (canvas, index) => canvas.toDataURL() !== leftImages[index],
      ),
    )
    .toBe(true);
  await expect
    .element(page.getByText("Turn: Right 20.00 u"))
    .toBeInTheDocument();
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await page.getByRole("radio", { name: "Stabilizers" }).click();
  await expect.element(page.getByText("Turn: zero u")).toBeInTheDocument();
  expect(element.querySelectorAll(".stabilizers > circle.active")).toHaveLength(
    0,
  );
  await page.getByRole("button", { name: "Delete pair" }).click();
  expect(slits()).toHaveLength(2);
  await expect.element(page.getByLabelText("Aim (°)")).not.toBeInTheDocument();
});

test("creation drag is one edit and history clears pair selection", async ({
  onTestFinished,
}) => {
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
  await page.getByRole("radio", { name: "Stabilizers" }).click();
  const stage = page.getByRole("listbox", { name: "Stabilizers stage" });
  const element = stage.element() as HTMLElement;
  const svg = element.querySelector("svg");
  assert(svg);
  const capture = element.setPointerCapture;
  element.setPointerCapture = () => {};
  try {
    for (const [type, x, y] of [
      ["pointerdown", 20, -10],
      ["pointermove", 25, -15],
      ["pointerup", 25, -15],
    ] as const) {
      const matrix = svg.getScreenCTM();
      assert(matrix);
      const point = new DOMPoint(x, y).matrixTransform(matrix);
      element.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: point.x,
          clientY: point.y,
        }),
      );
      flushSync();
    }
  } finally {
    element.setPointerCapture = capture;
  }
  const outlets = () =>
    element.querySelectorAll(".stabilizers > circle.outlet");
  expect(outlets()).toHaveLength(2);
  flushSync(() => editor.runHistory("undo"));
  expect(outlets()).toHaveLength(0);
  await expect.element(page.getByLabelText("Aim (°)")).not.toBeInTheDocument();
  flushSync(() => editor.runHistory("redo"));
  expect(outlets()).toHaveLength(2);
  await expect.element(page.getByLabelText("Aim (°)")).not.toBeInTheDocument();
  const matrix = svg.getScreenCTM();
  assert(matrix);
  const point = new DOMPoint(25, -15).matrixTransform(matrix);
  const bounds = element.getBoundingClientRect();
  await stage.click({
    position: { x: point.x - bounds.left, y: point.y - bounds.top },
  });
  await page.getByRole("button", { name: "Delete pair" }).click();
  expect(outlets()).toHaveLength(0);
  flushSync(() => editor.runHistory("undo"));
  expect(outlets()).toHaveLength(2);
  await expect.element(page.getByLabelText("Aim (°)")).not.toBeInTheDocument();
});
