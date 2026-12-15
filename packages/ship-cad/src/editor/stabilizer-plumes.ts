import { paintBeam } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  LIGHT_ION_BEAM,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";
import type { StabilizerPair } from "../lib/model-schema";
import {
  type StabilizerPreviewCommand,
  stabilizerPreview,
} from "./stabilizer-preview";

/** Paint the production stabilizer beam in the editor's bow-up CAD coordinates. */
export function drawStabilizerPlumes(
  ctx: CanvasRenderingContext2D,
  pairs: readonly StabilizerPair[],
  command: StabilizerPreviewCommand,
) {
  const preview = stabilizerPreview(pairs, command);
  if (!preview.burn) return;
  for (const [index, outlet] of preview.outlets.entries()) {
    const pair = pairs[index];
    const { x, y } = outlet.exhaust;
    ctx.save();
    // Flight's emitter is one authored unit outboard of the mount.
    ctx.translate(outlet.side * pair.x + x, pair.y + y);
    // paintBeam extends along local -x, opposite the emitter's force axis.
    ctx.rotate(Math.atan2(-y, -x));
    // Flight geometry is scaled to world units; the beam itself is not.
    ctx.scale(1 / BUILD_FLIGHT_SCALE, 1 / BUILD_FLIGHT_SCALE);
    paintBeam(ctx, Math.sqrt(STABILIZER_STRENGTH), LIGHT_ION_BEAM);
    ctx.restore();
  }
}
