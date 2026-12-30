import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test } from "vitest";
import { page } from "vitest/browser";
import ShipCadEditor from "./ShipCadEditor.svelte";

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
