import { describe, expect, it } from "vitest";
import {
  BackdropState,
  DECODE_ERROR,
  type DecodedImage,
  TYPE_ERROR,
} from "./backdrop-state.svelte";

const stage = { width: 960, height: 640, scale: 8 };
const file = (name: string, type: string) => new File(["x"], name, { type });

function setup(sizes: Record<string, [number, number] | "fail">) {
  const released: string[] = [];
  const decode = async (f: File): Promise<DecodedImage> => {
    const size = sizes[f.name];
    if (!size || size === "fail") throw new Error("undecodable");
    return { url: `blob:${f.name}`, width: size[0], height: size[1] };
  };
  const state = new BackdropState(decode, (url) => released.push(url));
  return { state, released };
}

describe("BackdropState", () => {
  it("opens with grid and guides under the drawing and no sky or image", () => {
    const { state } = setup({});
    expect(state.grid).toBe("under");
    expect(state.guides).toBe("under");
    expect(state.sky).toBe(false);
    expect(state.reference).toBe("off");
    expect(state.source).toBe("wasp");
    expect(state.image).toBeNull();
    expect(state.error).toBe("");
  });

  it("turns the reference on and places a chosen image", async () => {
    const { state } = setup({ "a.png": [400, 100] });
    await state.choose(file("a.png", "image/png"), stage);
    expect(state.reference).toBe("under");
    expect(state.source).toBe("upload");
    expect(state.image).toEqual({
      url: "blob:a.png",
      rect: { x: -60, y: -15, width: 120, height: 30 },
    });
  });

  it("keeps the earlier image and switches on a rejected file", async () => {
    const { state, released } = setup({
      "a.png": [400, 100],
      "bad.png": "fail",
      "c.webp": [100, 100],
    });
    await state.choose(file("a.png", "image/png"), stage);
    state.reference = "over";
    state.sky = true;
    state.grid = "off";
    state.guides = "over";
    await state.choose(file("notes.txt", "text/plain"), stage);
    expect(state.error).toBe(TYPE_ERROR);
    await state.choose(file("bad.png", "image/png"), stage);
    expect(state.error).toBe(DECODE_ERROR);
    expect(state.image?.url).toBe("blob:a.png");
    expect([state.grid, state.guides, state.sky, state.reference]).toEqual([
      "off",
      "over",
      true,
      "over",
    ]);
    await state.choose(file("c.webp", "image/webp"), stage);
    expect(state.error).toBe("");
    expect(state.image?.url).toBe("blob:c.webp");
    expect(state.reference).toBe("over");
    expect(released).toEqual(["blob:a.png"]);
  });

  it("leaves the reference off when the first file is rejected", async () => {
    const { state } = setup({ "bad.png": "fail" });
    await state.choose(file("bad.png", "image/png"), stage);
    expect(state.reference).toBe("off");
    expect(state.source).toBe("wasp");
    expect(state.image).toBeNull();
    expect(state.error).toBe(DECODE_ERROR);
  });

  it("keeps a pending choice when a wrong type is picked meanwhile", async () => {
    const { state } = setup({ "a.png": [10, 10] });
    const pending = state.choose(file("a.png", "image/png"), stage);
    await state.choose(file("notes.txt", "text/plain"), stage);
    await pending;
    expect(state.image?.url).toBe("blob:a.png");
    expect(state.reference).toBe("under");
    expect(state.source).toBe("upload");
  });

  it("releases replaced and pending uploads on a preset choice", async () => {
    const { state, released } = setup({ "a.png": [10, 10], "b.png": [20, 20] });
    await state.choose(file("a.png", "image/png"), stage);
    state.reference = "over";
    const pending = state.choose(file("b.png", "image/png"), stage);
    state.selectSource("scout");
    await pending;
    expect(state.source).toBe("scout");
    expect(state.reference).toBe("over");
    expect(state.image).toBeNull();
    expect(released).toEqual(["blob:a.png", "blob:b.png"]);
  });

  it("places even the initially selected preset under when selected from off", () => {
    const { state } = setup({});
    state.selectSource("wasp");
    expect(state.reference).toBe("under");
  });

  it("releases the image URL on dispose", async () => {
    const { state, released } = setup({ "a.png": [10, 10] });
    await state.choose(file("a.png", "image/png"), stage);
    state.dispose();
    expect(released).toEqual(["blob:a.png"]);
    expect(state.image).toBeNull();
  });
});
