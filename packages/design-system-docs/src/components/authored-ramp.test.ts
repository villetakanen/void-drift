import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { afterEach, expect, it, vi } from "vitest";

it("propagates an edited token to the reference, resolved faces and standalone SVG", async () => {
  const value = "lch(61.25% 23.8 222.5)";
  const edited = css.replace(/(--facet-ship-40\s*:\s*)[^;]+/, `$1${value}`);
  expect(edited).not.toBe(css);
  vi.resetModules();
  vi.doMock(
    "@void-drift/design-system/styles/facet-shade-ramps.css?raw",
    () => ({ default: edited }),
  );
  const { artScales } = await import("./art-scales");
  const { seedModel } = await import("../../../ship-cad/src/lib/body");
  const { resolveFaces } = await import("../../../ship-cad/src/lib/model");
  const { toSvgMaster } = await import("../../../ship-cad/src/lib/svg-master");
  expect(artScales[0].shades[5]).toMatchObject({
    name: "--facet-ship-40",
    value,
  });
  const model = seedModel();
  expect(
    resolveFaces(model).some(
      (face) => face.shade === 5 && face.color === value,
    ),
  ).toBe(true);
  const svg = toSvgMaster(model);
  expect(svg).toContain(`fill="${value}"`);
  expect(svg).not.toContain("var(--facet-");
});

afterEach(() => {
  vi.doUnmock("@void-drift/design-system/styles/facet-shade-ramps.css?raw");
  vi.resetModules();
});
