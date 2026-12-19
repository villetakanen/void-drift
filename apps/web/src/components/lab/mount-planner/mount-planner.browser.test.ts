import { flushSync, mount, unmount } from "svelte";
import { expect, test, vi } from "vitest";
import MountPlanner from "./MountPlanner.svelte";
import { MountPlanSchema } from "./mount-plan";

test("clipboard denial preserves precise edits and independent Corvette fittings in selectable JSON", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockRejectedValue(new Error("denied"));
  const component = mount(MountPlanner, { target: host });
  const element = <T extends Element>(selector: string): T => {
    const found = host.querySelector<T>(selector);
    if (!found) throw new Error(`Missing ${selector}`);
    return found;
  };
  const clickButton = (name: string) => {
    const button = [...host.querySelectorAll("button")].find(
      (item) => item.textContent?.trim() === name,
    );
    if (!button) throw new Error(`Missing button ${name}`);
    button.click();
    flushSync();
  };
  const change = (
    input: HTMLInputElement | HTMLSelectElement,
    value: string,
  ) => {
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    flushSync();
  };
  try {
    flushSync();
    element<HTMLInputElement>('input[aria-label="corvette-mk1"]').click();
    flushSync();
    clickButton("side-2-starboard ↔");
    change(element<HTMLInputElement>('input[aria-label="Mount X"]'), "-18.125");
    change(
      element<HTMLInputElement>('input[aria-label="Mount angle"]'),
      "0.53125",
    );
    change(
      element<HTMLSelectElement>('select[aria-label="Preview part"]'),
      "heavy-ion",
    );
    element<HTMLButtonElement>(
      'button[aria-label="Crossbar side-2-starboard"]',
    ).click();
    flushSync();
    change(element<HTMLInputElement>('input[step="0.5"]'), "-38.5");
    clickButton("Copy layout");
    await expect
      .poll(() =>
        host.querySelector(
          'textarea[aria-label="Layout document for copying"]',
        ),
      )
      .not.toBeNull();
    const documentField = element<HTMLTextAreaElement>(
      'textarea[aria-label="Layout document for copying"]',
    );
    expect(documentField.readOnly).toBe(true);
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      "Clipboard unavailable",
    );
    documentField.focus();
    documentField.select();
    expect(documentField.selectionStart).toBe(0);
    expect(documentField.selectionEnd).toBe(documentField.value.length);
    expect(clipboard).toHaveBeenCalledOnce();
    expect(clipboard).toHaveBeenCalledWith(documentField.value);
    const plan = MountPlanSchema.parse(JSON.parse(documentField.value));
    expect(plan.chassis).toBe("corvette-mk1");
    expect(plan.mounts.find((m) => m.key === "side-2-starboard")).toMatchObject(
      {
        x: -18.125,
        angle: 0.53125,
      },
    );
    expect(plan.mounts.find((m) => m.key === "side-2-port")).toMatchObject({
      x: -18.125,
      angle: -0.53125,
    });
    expect(plan.previewLoadout).toMatchObject({
      side: "ion",
      side2: "heavy-ion",
    });
    expect(plan.slotLinkLines["side-2-starboard"]).toBe(-38.5);
    expect(plan.baseline.find((m) => m.key === "side-2-starboard")?.x).not.toBe(
      -18.125,
    );
    expect(plan.baselineSlotLinkLines["side-2-starboard"]).not.toBe(-38.5);
  } finally {
    await unmount(component);
    host.remove();
    vi.restoreAllMocks();
  }
});
