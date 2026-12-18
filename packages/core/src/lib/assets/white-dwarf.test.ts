import { afterEach, describe, expect, it, vi } from "vitest";
import { prepareWhiteDwarfAppearance, whiteDwarfPalette } from "./star";

afterEach(() => vi.unstubAllGlobals());

describe("prepared white dwarf optics", () => {
  it("maps temperature to the study anchors and clamps the range", () => {
    expect(whiteDwarfPalette(7500).inner).toBe("#f5ebd6");
    expect(whiteDwarfPalette(25000).inner).toBe("#d8f2ff");
    expect(whiteDwarfPalette(45000).inner).toBe("#bde0ff");
    expect(whiteDwarfPalette(1)).toEqual(whiteDwarfPalette(7500));
    expect(whiteDwarfPalette(Infinity)).toEqual(whiteDwarfPalette(25000));
  });

  it("prepares once and stamps the separate layers without constructing artwork during draws", () => {
    const gradient = { addColorStop: vi.fn() };
    const canvasContext = () =>
      new Proxy(
        {
          createRadialGradient: () => gradient,
          createLinearGradient: () => gradient,
          createConicGradient: () => gradient,
        },
        {
          get(target, key) {
            return key in target ? Reflect.get(target, key) : vi.fn();
          },
        },
      );
    const create = vi.fn(() => ({
      width: 0,
      height: 0,
      getContext: () => canvasContext(),
    }));
    vi.stubGlobal("document", { createElement: create });
    const appearance = prepareWhiteDwarfAppearance(25000);
    expect(appearance.extent).toBeGreaterThanOrEqual(3.1);
    const count = create.mock.calls.length;
    const ctx = canvasContext() as unknown as CanvasRenderingContext2D;
    const draw = vi.fn();
    ctx.drawImage = draw;
    appearance.drawWorld(ctx, 10, 20, 100, 0);
    expect(draw).toHaveBeenCalledTimes(1);
    appearance.drawFx(ctx, 10, 20, 100, 1);
    expect(draw).toHaveBeenCalledTimes(5);
    appearance.drawLfx(ctx, 10, 20, 100, 1);
    expect(draw).toHaveBeenCalledTimes(7);
    appearance.drawWorld(ctx, NaN, 20, 100, 0);
    expect(draw).toHaveBeenCalledTimes(7);
    expect(create).toHaveBeenCalledTimes(count);
  });
});
