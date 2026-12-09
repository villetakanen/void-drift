import { DRONE_ART } from "./drone-art-envelope";

/** Nose-up faces from the production weapon masters in art/weapons. */
export const LAUNCHER_PATHS = [
  [
    "#cedb17",
    "M -4.251372 5.372182 L -2.056247 4.104826 L -2.056247 4.609976 L -4.251372 5.877331 Z",
  ],
  [
    "#cedb17",
    "M -4.25283 10.441606 L -2.057705 11.708962 L -2.057705 11.203812 L -4.25283 9.936457 Z",
  ],
  [
    "#cedb17",
    "M -4.251372 5.372182 L -4.252101 7.906894 L -3.814556 7.654445 L -3.813828 5.119733 Z",
  ],
  [
    "#cedb17",
    "M -4.252101 7.906894 L -4.25283 10.441606 L -3.815285 10.189157 L -3.814557 7.654445 Z",
  ],
  [
    "#cedb17",
    "M 4.251372 5.372182 L 2.056247 4.104826 L 2.056247 4.609976 L 4.251372 5.877331 Z",
  ],
  [
    "#cedb17",
    "M 4.25283 10.441606 L 2.057705 11.708962 L 2.057705 11.203812 L 4.25283 9.936457 Z",
  ],
  [
    "#cedb17",
    "M 4.251372 5.372182 L 4.252101 7.906894 L 3.814556 7.654445 L 3.813828 5.119733 Z",
  ],
  [
    "#cedb17",
    "M 4.252101 7.906894 L 4.25283 10.441606 L 3.815285 10.189157 L 3.814557 7.654445 Z",
  ],
  [
    "#21262c",
    "M -1.253671 16.200902 L -3.084595 17.421518 L -3.084595 19.69697 L -2.047071 22.138202 L 1.980961 22.138202 L 3.018485 19.69697 L 3.018485 17.421518 L 1.187561 16.200902 Z",
  ],
  [
    "#437e99",
    "M 2.591321 10.734431 L 3.986211 11.539767 L 3.986211 18.394103 L 2.591321 19.199439 Z",
  ],
  [
    "#83c7d0",
    "M -2.657426 10.734431 L -4.052316 11.539767 L -4.052316 18.394103 L -2.657426 19.199439 Z",
  ],
  [
    "#12171e",
    "M -1.165889 2.504055 L -1.525003 0.889266 L -2.223308 1.388051 L -2.841799 11.053071 L -2.40287 11.492 L -2.40287 14.145526 L -1.066131 14.085716 Z",
  ],
  [
    "#c8f4f0",
    "M -1.87097 14.924561 L -1.87097 0 L -3.534673 0.960541 L -3.534673 14.16636 Z",
  ],
  [
    "#1b1d1f",
    "M 1.150295 2.504055 L 1.509409 0.889266 L 2.207714 1.388051 L 2.826205 11.053071 L 2.387276 11.492 L 2.387276 14.145526 L 1.050537 14.085716 Z",
  ],
  [
    "#83c7d0",
    "M 1.855376 14.924561 L 1.855376 0 L 3.519079 0.960541 L 3.519079 14.16636 Z",
  ],
  [
    "#52575f",
    "M -2.657425 14.905084 L -2.657425 14.17116 L -0.033054 12.655979 L -0.033054 14.974654 Z",
  ],
  [
    "#52575f",
    "M -2.657425 14.905084 L -2.657425 20.257773 L -0.033054 21.772954 L -0.033054 14.835514 Z",
  ],
  [
    "#1b1d1f",
    "M 2.591321 19.523846 L 2.591321 20.25777 L -0.03305 21.772951 L -0.03305 19.454276 Z",
  ],
  [
    "#1b1d1f",
    "M 2.591321 19.523846 L 2.591321 14.171158 L -0.03305 12.655976 L -0.03305 19.593417 Z",
  ],
  [
    "#83c7d0",
    "M -3.271946 15.562783 L 3.98621 15.562783 L 3.98621 17.33577 L -3.271946 17.33577 Z",
  ],
  [
    "#cedb17",
    "M -2.22818 14.469833 L -0.033055 13.202477 L -0.033055 13.707627 L -2.22818 14.974982 Z",
  ],
  [
    "#cedb17",
    "M -2.22818 19.976431 L -0.033055 21.243787 L -0.033055 20.738637 L -2.22818 19.471282 Z",
  ],
  [
    "#cedb17",
    "M -2.228181 14.469832 L -1.130618 13.836155 L -1.130618 20.610108 L -2.228181 19.976431 Z",
  ],
  [
    "#87920f",
    "M 2.162066 14.469833 L -0.033059 13.202477 L -0.033059 13.707627 L 2.162066 14.974982 Z",
  ],
  [
    "#87920f",
    "M 2.162066 19.976431 L -0.033059 21.243787 L -0.033059 20.738637 L 2.162066 19.471282 Z",
  ],
  [
    "#87920f",
    "M 2.162067 14.469832 L 1.064504 13.836155 L 1.064504 20.610108 L 2.162067 19.976431 Z",
  ],
] as const;
export const DRONE_PATHS = [
  [
    "#21262c",
    "M -0.723305 6.934313 L -1.808259 7.657616 L -1.808259 7.947654 L -1.193451 9.39426 L 1.193448 9.39426 L 1.80826 7.947654 L 1.80826 7.657616 L 0.723302 6.934313 Z",
  ],
  [
    "#52575f",
    "M -0.000011 7.145155 L -0.000011 7.879079 L -1.193463 9.39426 L -1.193463 7.075585 Z",
  ],
  [
    "#1b1d1f",
    "M -0.000007 7.145155 L -0.000007 7.879079 L 1.19344 9.39426 L 1.19344 7.075585 Z",
  ],
  [
    "url(#ion-exhaust-gradient)",
    "M -0.000009 7.879079 L -1.193449 9.39426 L 1.193441 9.39426 Z",
  ],
  [
    "#c8f4f0",
    "M 0 0 L -0.726684 7.466304 L -2.714251 8.95697 L -1.442182 4.759169 L -1.156573 4.692489 L -0.902348 3.853552 L -1.017845 3.358865 Z",
  ],
  [
    "#437e99",
    "M 0 0 L 0.726684 7.466304 L 2.714251 8.95697 L 1.442182 4.759169 L 1.156573 4.692489 L 0.902348 3.853552 L 1.017845 3.358865 Z",
  ],
  ["#83c7d0", "M 0 0 L -0.726686 7.466304 L 0.726683 7.466304 Z"],
] as const;

const scale = DRONE_ART.scale;
export const LAUNCHER_ANCHOR = 17 * 0.68;
export const DRONE_SEAT =
  LAUNCHER_ANCHOR - ((13.202477 + 21.243787) / 2) * scale;
export const DRONE_NOZZLE = (7.879079 - DRONE_ART.length / 2) * scale;
export const LAUNCHER_ENVELOPE = LAUNCHER_PATHS.flatMap(([, path]) => {
  const points = Array.from(path.matchAll(/-?\d+(?:\.\d+)?/g), (match) =>
    Number(match[0]),
  );
  const vertices: [number, number][] = [];
  for (let i = 0; i < points.length; i += 2)
    vertices.push([LAUNCHER_ANCHOR - points[i + 1] * scale, points[i] * scale]);
  return vertices;
});
const paths = new Map<string, Path2D>();
function draw(
  ctx: CanvasRenderingContext2D,
  faces: readonly (readonly [string, string])[],
  unit: number,
  offset: number,
  omitExhaust = false,
) {
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.scale(scale / unit, scale / unit);
  ctx.translate(0, -offset);
  for (const [color, d] of faces) {
    if (omitExhaust && color === "url(#ion-exhaust-gradient)") continue;
    let path = paths.get(d);
    if (!path) {
      path = new Path2D(d);
      paths.set(d, path);
    }
    if (color.startsWith("url(")) {
      const gradient = ctx.createLinearGradient(0, 7.879079, 0, 9.39426);
      gradient.addColorStop(0, "#29baff");
      gradient.addColorStop(1, "#29baff00");
      ctx.fillStyle = gradient;
    } else ctx.fillStyle = color;
    ctx.fill(path);
  }
  ctx.restore();
}
export function drawDroneLauncher(ctx: CanvasRenderingContext2D, unit: number) {
  draw(ctx, LAUNCHER_PATHS, unit, LAUNCHER_ANCHOR / scale);
}
export function drawDrone(
  ctx: CanvasRenderingContext2D,
  options?: { omitExhaust?: boolean },
) {
  draw(ctx, DRONE_PATHS, 1, DRONE_ART.length / 2, options?.omitExhaust);
}
