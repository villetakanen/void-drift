import { type FxPass, FxSurface } from "@void-drift/core";
import {
  type FlightLayerCanvases,
  presentFlightFx,
  STEP,
} from "@void-drift/mode-a";

type Context = CanvasRenderingContext2D;
export interface Experiment {
  firstEmission: number;
  emit(ctx: Context, pass: FxPass, tick: number, gap: number): void;
  light(ctx: Context, tick: number, gap: number): void;
}

function fixtures(ctx: Context, gap: number, scale: number) {
  ctx.save();
  ctx.lineWidth = 1 / scale;
  ctx.strokeStyle = "#5fffc955";
  ctx.setLineDash([3 / scale, 7 / scale]);
  ctx.beginPath();
  ctx.arc(gap, 1380, 1300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const steel = ctx.createLinearGradient(0, -5, 0, 5);
  for (const [at, color] of [
    [0, "#293245"],
    [0.22, "#abbad1"],
    [0.4, "#68788d"],
    [0.72, "#283248"],
    [1, "#101724"],
  ] as const)
    steel.addColorStop(at, color);
  ctx.fillStyle = steel;
  ctx.fillRect(-32, -3, 32, 6);
  ctx.fillRect(-35, -5, 9, 10);
  ctx.fillRect(-5, -4, 5, 8);
  ctx.fillStyle = "#101521";
  ctx.fillRect(-26, -3, 1, 6);
  ctx.fillRect(-6, -3, 1, 6);
  ctx.fillRect(-1, -3, 1, 6);
  const ball = ctx.createRadialGradient(gap + 10, -8, 0, gap + 16, 0, 16);
  ball.addColorStop(0, "#fffdf3");
  ball.addColorStop(0.52, "#c6c6bf");
  ball.addColorStop(0.83, "#53586a");
  ball.addColorStop(0.97, "#242637");
  ball.addColorStop(1, "#676780");
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(gap + 16, 0, 16, 0, 2 * Math.PI);
  ctx.fill();
}

// Fit includes the fixtures and space for the contact effect around the ball.
export function projection(
  width: number,
  height: number,
  gap: number,
  zoom: number | "Fit",
  anchor: string,
) {
  const centre =
    zoom === "Fit" || anchor === "Centre"
      ? (gap - 3) / 2
      : anchor === "Pipe"
        ? 0
        : gap + 16;
  // Keep the experiment centred even when the 296px sheet covers the right edge.
  const scale =
    zoom === "Fit"
      ? Math.min(Math.max(1, width - 2 * 296) / (gap + 220), height / 220)
      : zoom;
  return { centre, scale };
}

// World coordinates run from the mouth of the pipe to the near surface.
export function stage(
  canvases: FlightLayerCanvases,
  experiment: Experiment,
  width: number,
  height: number,
  zoom: number | "Fit",
  gap: number,
  anchor: string,
) {
  const { world, fx, lfx } = canvases;
  if (!world || !fx || !lfx || !width || !height) return;
  const { centre, scale } = projection(width, height, gap, zoom, anchor);
  const ratio = 1080 / height;
  function setup(canvas: HTMLCanvasElement) {
    canvas.width = Math.round(width * ratio);
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("FX instrument requires Canvas 2D");
    // Account for rounding the backing width before applying the CSS-pixel zoom.
    ctx.scale(canvas.width / width, ratio);
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-centre, 0);
    return ctx;
  }
  fixtures(setup(world), gap, scale);
  const target = setup(fx);
  const live = setup(lfx);
  const history = new FxSurface();
  function clear(ctx: Context) {
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
  let painted = -1;
  return (tick: number) => {
    if (tick < painted) {
      history.clear();
      painted = -1;
    }
    // The first stamp has no prior history to reconstruct.
    if (painted < experiment.firstEmission) {
      painted = Math.min(tick, experiment.firstEmission - 1);
      clear(target);
    }
    while (painted < tick) {
      painted++;
      // Only FxSurface retains history. Its presentation target starts clean.
      clear(target);
      history.draw(target, painted * STEP, (ctx, pass) =>
        experiment.emit(ctx, pass, painted, gap),
      );
    }
    presentFlightFx(fx, canvases.fxGlow);
    clear(live);
    experiment.light(live, tick, gap);
  };
}
