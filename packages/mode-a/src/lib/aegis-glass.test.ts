import { FIGHTER_MK1_DRAWING } from "@void-drift/core";
import { expect, it, vi } from "vitest";
import { drawAegisGlass, drawAegisMk2Glass } from "./cockpit-material";

it("uses the Fighter outline for both the glass clip and perimeter", () => {
  const paths: number[][][] = [];
  let path: number[][] = [];
  const ctx = {
    save() {},
    restore() {},
    beginPath() {
      path = [];
    },
    moveTo(x: number, y: number) {
      path.push([x, y]);
    },
    lineTo(x: number, y: number) {
      path.push([x, y]);
    },
    closePath() {},
    clip() {
      paths.push(path);
    },
    stroke() {
      paths.push(path);
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    fillRect: vi.fn(),
    translate() {},
    rotate() {},
    quadraticCurveTo() {},
    fill() {},
  };
  drawAegisGlass(
    ctx as unknown as CanvasRenderingContext2D,
    -79,
    -39,
    "#427fe0",
    0.32,
  );
  expect(paths).toEqual([
    FIGHTER_MK1_DRAWING.cockpit,
    FIGHTER_MK1_DRAWING.cockpit,
  ]);
  expect(ctx.fillRect).toHaveBeenCalledWith(
    5.85,
    -1.95,
    expect.closeTo(11.05, 12),
    3.9,
  );
});

it("draws the Mk.2 cubics in local flight coordinates with the SVG material", () => {
  const paths: (string | number)[][][] = [];
  let path: (string | number)[][] = [];
  let depth = 0;
  const alphas: number[] = [];
  const reflectionAlphas: number[] = [];
  const gradient = { addColorStop: vi.fn() };
  const ctx = {
    globalAlpha: 0.5,
    save() {
      depth++;
      alphas.push(this.globalAlpha);
    },
    restore() {
      depth--;
      this.globalAlpha = alphas.pop() as number;
    },
    beginPath() {
      path = [];
    },
    moveTo(...p: number[]) {
      path.push(["move", ...p]);
    },
    lineTo(...p: number[]) {
      path.push(["line", ...p]);
    },
    bezierCurveTo(...p: number[]) {
      path.push(["cubic", ...p]);
    },
    quadraticCurveTo(...p: number[]) {
      path.push(["quadratic", ...p]);
    },
    closePath() {
      path.push(["close"]);
    },
    clip() {
      paths.push(path);
    },
    stroke() {
      paths.push(path);
    },
    createLinearGradient: vi.fn(
      (_x1: number, _y1: number, _x2: number, _y2: number) => gradient,
    ),
    fillRect: vi.fn(),
    rotate: vi.fn(),
    fill: vi.fn(() => reflectionAlphas.push(ctx.globalAlpha)),
  };
  drawAegisMk2Glass(ctx as unknown as CanvasRenderingContext2D);
  expect(depth).toBe(0);
  expect(paths[0]).toEqual(paths[1]);
  expect(paths[0]).toEqual([
    ["move", 5.525, 0],
    [
      "cubic",
      expect.closeTo(2.630862, 12),
      -2.0207915,
      expect.closeTo(0.382954),
      -1.949987,
      -4.225,
      -1.949987,
    ],
    ["line", expect.closeTo(-5.525, 12), 0],
    ["line", -4.225, 1.949987],
    [
      "cubic",
      expect.closeTo(0.376285),
      1.949987,
      2.618876,
      2.1067345,
      5.525,
      0,
    ],
    ["close"],
  ]);
  const [x1, y1, x2, y2] = ctx.createLinearGradient.mock.calls[0];
  expect(x1).toBeCloseTo(2.2242376252098306 * Math.cos((-79 * Math.PI) / 180));
  expect(y1).toBeCloseTo(2.2242376252098306 * Math.sin((-79 * Math.PI) / 180));
  expect(x2).toBeCloseTo(-2.7203410131888472 * Math.cos((-79 * Math.PI) / 180));
  expect(y2).toBeCloseTo(-2.7203410131888472 * Math.sin((-79 * Math.PI) / 180));
  expect(gradient.addColorStop).toHaveBeenCalledTimes(6);
  expect(ctx.rotate).toHaveBeenCalledWith((-39 * Math.PI) / 180);
  expect(ctx.fill).toHaveBeenCalledOnce();
  expect(reflectionAlphas).toEqual([0.16]);
  expect(ctx.globalAlpha).toBe(0.5);
});
