import { FIGHTER_MK1_DRAWING } from "@void-drift/core";
import { expect, it, vi } from "vitest";
import { drawAegisGlass } from "./cockpit-material";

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
  expect(ctx.fillRect).toHaveBeenCalledWith(9, -3, 17, 6);
});
