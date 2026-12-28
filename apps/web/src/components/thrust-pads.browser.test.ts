import { Input, type ThrustPad } from "@void-drift/core";
import { flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { expect, test, vi } from "vitest";
import ThrustPads from "./controls/ThrustPads.svelte";

test("cancelled touch clears its light while a mixed inverted keyboard input remains held", async () => {
  const host = document.createElement("div");
  host.style.cssText = "width: 200px; height: 320px";
  document.body.append(host);
  const input = new Input();
  const feedback = writable<readonly ThrustPad[]>([]);
  const current = fromStore(feedback);
  const update = () => feedback.set(input.getLitPads());
  const mounted = mount(ThrustPads, {
    target: host,
    props: {
      side: "right",
      get lit() {
        return current.current;
      },
      onpress: (id, pad) => {
        input.setPointer(id, pad);
        update();
      },
    },
  });
  try {
    flushSync();
    const svg = host.querySelector("svg");
    if (!svg) throw new Error("Missing thrust pads");
    // Synthetic touch events have no browser-owned pointer capture.
    vi.spyOn(svg, "setPointerCapture").mockImplementation(() => {});
    await expect.poll(() => svg.viewBox.baseVal.width).toBe(200);
    const lights = () =>
      [...host.querySelectorAll('[data-lit="true"]')].map((pane) =>
        pane.getAttribute("data-pad"),
      );
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft" }));
    update();
    flushSync();
    expect(input.getAction(true)).toBe("R");
    expect(lights()).toEqual([]);
    const box = svg.getBoundingClientRect();
    svg.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 7,
        pointerType: "touch",
        clientX: box.right - 20,
        clientY: box.top + 50,
      }),
    );
    flushSync();
    expect(input.getAction(true)).toBe("LR");
    expect(lights()).toEqual(["rightUpper", "rightLower"]);
    svg.dispatchEvent(
      new PointerEvent("pointercancel", {
        bubbles: true,
        pointerId: 7,
        pointerType: "touch",
      }),
    );
    flushSync();
    expect(input.getAction(true)).toBe("R");
    expect(lights()).toEqual([]);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowLeft" }));
    update();
    flushSync();
    expect(input.getAction(true)).toBeNull();
    expect(lights()).toEqual([]);
  } finally {
    await unmount(mounted);
    input.destroy();
    host.remove();
    vi.restoreAllMocks();
  }
});
