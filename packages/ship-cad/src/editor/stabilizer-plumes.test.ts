import { paintBeam } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  LIGHT_ION_BEAM,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawStabilizerPlumes } from "./stabilizer-plumes";

vi.mock("@void-drift/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@void-drift/core")>()),
  paintBeam: vi.fn(),
}));

const pairs = [
  { x: 5, y: -10, aim: 90, side: 1 as const },
  { x: 5, y: 10, aim: 90, side: -1 as const },
];

function context() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

describe("stabilizer plumes", () => {
  beforeEach(() => vi.mocked(paintBeam).mockClear());
  it("draws the production light beam from each selected outlet in CAD units", () => {
    const ctx = context();
    drawStabilizerPlumes(ctx, pairs, "left");
    expect(paintBeam).toHaveBeenCalledTimes(2);
    expect(paintBeam).toHaveBeenCalledWith(
      ctx,
      Math.sqrt(STABILIZER_STRENGTH),
      LIGHT_ION_BEAM,
    );
    expect(ctx.translate).toHaveBeenNthCalledWith(1, -6, -10);
    expect(ctx.translate).toHaveBeenNthCalledWith(2, 6, 10);
    expect(ctx.rotate).toHaveBeenNthCalledWith(1, expect.closeTo(0));
    expect(ctx.rotate).toHaveBeenNthCalledWith(2, expect.closeTo(Math.PI));
    expect(ctx.scale).toHaveBeenCalledWith(
      1 / BUILD_FLIGHT_SCALE,
      1 / BUILD_FLIGHT_SCALE,
    );
  });
  it("draws nothing at idle or when the turn cancels", () => {
    const ctx = context();
    drawStabilizerPlumes(ctx, pairs, "idle");
    drawStabilizerPlumes(ctx, [pairs[0], { ...pairs[1], side: 1 }], "left");
    expect(paintBeam).not.toHaveBeenCalled();
    expect(ctx.save).not.toHaveBeenCalled();
  });
});
