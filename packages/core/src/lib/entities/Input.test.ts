import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdPad, Input, resolveAction, THRUST_PADS } from "./Input";

const KEYS = ["left", "right", "forward"] as const;

function subsets<T>(items: readonly T[]): T[][] {
  return items.reduce<T[][]>(
    (all, item) => all.concat(all.map((set) => [...set, item])),
    [[]],
  );
}

describe("inversion", () => {
  it("swaps left and right input before resolving, for every combination", () => {
    for (const keys of subsets(KEYS))
      for (const pads of subsets(THRUST_PADS)) {
        const held = { left: false, right: false, forward: false };
        for (const k of keys) held[k] = true;
        for (const pad of pads) holdPad(held, pad);
        const swapped = { ...held, left: held.right, right: held.left };
        expect(resolveAction(held, true)).toBe(resolveAction(swapped));
      }
  });
});

describe("Input", () => {
  let win: EventTarget;
  let doc: EventTarget & { hidden: boolean };
  let input: Input;
  const key = (type: "keydown" | "keyup", code: string, repeat = false) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperties(event, {
      code: { value: code },
      repeat: { value: repeat },
    });
    win.dispatchEvent(event);
  };

  beforeEach(() => {
    win = new EventTarget();
    doc = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);
    vi.stubGlobal("HTMLElement", class {});
    input = new Input();
  });
  afterEach(() => {
    input.destroy();
    vi.unstubAllGlobals();
  });

  it("lights held controls independently of inversion and combines sources through release", () => {
    input.setPointer(1, "leftUpper");
    expect(input.getAction(true)).toBe("R");
    expect(input.getLitPads()).toEqual(["leftUpper"]);
    input.setPointer(1, "leftLower");
    expect(input.getAction(true)).toBe("RF");
    expect(input.getLitPads()).toEqual(["leftLower", "rightLower"]);
    input.setPointer(1, "rightLower");
    expect(input.getLitPads()).toEqual(["leftLower", "rightLower"]);
    input.setPointer(1, null);
    key("keydown", "ArrowLeft");
    expect(input.getAction(true)).toBe("R");
    expect(input.getLitPads()).toEqual(["leftUpper"]);
    input.setPointer(1, "rightUpper");
    expect(input.getLitPads()).toEqual([
      "leftUpper",
      "rightUpper",
      "leftLower",
      "rightLower",
    ]);
    key("keyup", "ArrowLeft");
    expect(input.getLitPads()).toEqual(["rightUpper"]);
    input.setPointer(2, "leftLower");
    expect(input.getLitPads()).toEqual([
      "rightUpper",
      "leftLower",
      "rightLower",
    ]);
    input.setPointer(2, null);
    input.setPointer(1, null);
    expect(input.getLitPads()).toEqual([]);
    key("keydown", "KeyW");
    key("keydown", "KeyA");
    expect(input.getLitPads()).toEqual([
      "leftUpper",
      "leftLower",
      "rightLower",
    ]);
    input.reset();
    expect(input.getLitPads()).toEqual([]);
  });

  it("requires a fresh key press after a reset even if the old key repeats", () => {
    key("keydown", "KeyA");
    expect(input.getAction()).toBe("L");
    input.reset();
    key("keydown", "KeyA", true);
    expect(input.getAction()).toBeNull();
    key("keyup", "KeyA");
    key("keydown", "KeyA");
    expect(input.getAction()).toBe("L");
  });

  it("clears every key and press on blur and a hidden page", () => {
    for (const clear of [
      () => win.dispatchEvent(new Event("blur")),
      () => {
        doc.hidden = true;
        doc.dispatchEvent(new Event("visibilitychange"));
        doc.hidden = false;
      },
    ]) {
      key("keydown", "KeyA");
      input.setPointer(1, "rightLower");
      expect(input.getAction()).not.toBeNull();
      clear();
      expect(input.getLitPads()).toEqual([]);
      expect(input.getEffectiveState()).toMatchObject({
        leftThruster: false,
        rightThruster: false,
      });
    }
  });
});
