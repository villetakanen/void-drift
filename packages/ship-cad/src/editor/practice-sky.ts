import { SKY_BANK, SKY_TILE_PERIOD } from "@void-drift/core";
import { SOL_SKY } from "@void-drift/mode-a";

// The prepared Practice flight sky, decoded once per page and shared by the
// Previews and the stage Backdrop.
const PRACTICE_SKY_URL = "/skies/sol.png";
let decoded: Promise<HTMLImageElement> | undefined;

export function loadPracticeSky(): Promise<HTMLImageElement> {
  if (!decoded) {
    const image = new Image();
    image.src = PRACTICE_SKY_URL;
    decoded = image.decode().then(
      () => image,
      (error) => {
        // Let a later caller try again.
        decoded = undefined;
        throw error;
      },
    );
  }
  return decoded;
}

// Fill the context's canvas with the Practice sky at the stationary camera
// pose. `width` and `height` are the canvas's CSS size; the stage is laid out
// 1080 logical pixels high, as in flight. The browser scales the tile.
export function paintPracticeSky(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const pattern = ctx.createPattern(image, "repeat");
  if (!pattern || !width || !height) return;
  const period = SKY_TILE_PERIOD * SOL_SKY.scale;
  const skyScale = height / 1080;
  const matrix = new DOMMatrix()
    .scale(ctx.canvas.width / width, ctx.canvas.height / height)
    .translate(width / 2, height / 2)
    .scale(skyScale)
    .translate(SOL_SKY.offsetX, SOL_SKY.offsetY)
    .rotate(SOL_SKY.heading)
    .translate(-SKY_BANK.x * period, -SKY_BANK.y * period)
    .scale(period / image.naturalWidth);
  pattern.setTransform(matrix);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}
