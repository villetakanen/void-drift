import { paintBeam } from "@void-drift/core";
import { LIGHT_ION_BEAM, STABILIZER_STRENGTH } from "@void-drift/mode-a";
import type { StabilizerPair } from "../lib/model-schema";
import { LEGACY_TO_WU } from "../lib/world-units";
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
    ctx.translate(
      outlet.side * pair.x + x * LEGACY_TO_WU,
      pair.y + y * LEGACY_TO_WU,
    );
    // paintBeam extends along local -x, opposite the emitter's force axis.
    ctx.rotate(Math.atan2(-y, -x));
    paintBeam(ctx, Math.sqrt(STABILIZER_STRENGTH), LIGHT_ION_BEAM);
    ctx.restore();
  }
}
