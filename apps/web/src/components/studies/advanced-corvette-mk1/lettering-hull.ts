import { drawHull } from "./corvette-art";
import { defaultCorvetteSlots, drawCorvetteSlots } from "./corvette-slots";

/** Draw the hull and optional default fittings in unshifted, bow-up CAD coordinates. */
export function drawLetteringHull(
  ctx: CanvasRenderingContext2D,
  fitted: boolean,
  paint: (ctx: CanvasRenderingContext2D) => void,
): void {
  ctx.save();
  try {
    // Invert drawHull's ship-local to CAD transform for the existing painters.
    ctx.rotate(-Math.PI / 2);
    ctx.translate(-9.9125, 0);
    if (fitted) {
      drawCorvetteSlots(
        ctx,
        defaultCorvetteSlots(),
        false,
        "forward",
        false,
        ["ion", "ion"],
        3,
        paint,
      );
    } else {
      drawHull(ctx, paint);
    }
  } finally {
    ctx.restore();
  }
}
