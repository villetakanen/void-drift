import { describe, expect, it } from "vitest";
import { seedModel } from "../lib/body";
import { toSvgMaster } from "../lib/svg-master";
import { BackdropState } from "./backdrop-state.svelte";

const svg = (body: string, name = "reference.svg") =>
  new File([body], name, { type: "" });
const root = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -20 20 30">${body}</svg>`;

describe("SVG stage references", () => {
  it("uses the actual exporter viewBox without importing its model", async () => {
    const state = new BackdropState();
    const master = toSvgMaster(seedModel());
    const viewBox = new DOMParser()
      .parseFromString(master, "image/svg+xml")
      .documentElement.getAttribute("viewBox");
    if (!viewBox) throw new Error("Missing exported viewBox");
    const [x, y, width, height] = viewBox.split(/\s+/).map(Number);
    await state.choose(svg(master));
    expect(state.image?.rect).toEqual({ x, y, width, height });
    state.dispose();
  });

  it.each([0, "1.0.0", "1.8.2", undefined])(
    "converts the legacy viewBox once for version %s",
    async (version) => {
      const state = new BackdropState();
      const metadata = JSON.stringify({ ...seedModel(), version });
      await state.choose(
        svg(root(`<metadata id="shipcad-model">${metadata}</metadata>`)),
      );
      expect(state.image?.rect).toEqual({
        x: -5.2,
        y: -13,
        width: 13,
        height: 19.5,
      });
      state.dispose();
    },
  );

  it("registers masters, centres generic images and retains the previous image on malformed SVG", async () => {
    const state = new BackdropState();
    await state.choose(
      svg(
        root(
          '<metadata id="shipcad-model">not imported</metadata><rect x="-8" y="-20" width="20" height="30"/>',
        ),
      ),
    );
    expect(state.image?.rect).toEqual({ x: -8, y: -20, width: 20, height: 30 });
    const original = state.image?.url;
    await state.choose(svg("<svg>"));
    expect(state.image?.url).toBe(original);
    expect(state.error).toBeTruthy();
    await state.choose(
      svg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100"/></svg>',
      ),
    );
    expect(state.image?.rect).toEqual({
      x: -100,
      y: -50,
      width: 200,
      height: 100,
    });
    expect(state.error).toBe("");
    state.dispose();
  });
});
