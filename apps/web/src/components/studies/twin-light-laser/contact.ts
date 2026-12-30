import type { FxPass } from "@void-drift/core";
import { ION_CANNON } from "@void-drift/mode-a";
import { impactMarks } from "./impact-marks";

export const profiles = [
  "Open channel",
  "Blue dust",
  "Violet crown",
  "Blue flash",
  "Off",
];

export interface Contact {
  profile: string;
  radius: number;
  strength: number;
  ticks: number;
  opening?: number;
  gasDelay?: number;
  layers?: string;
}

type Context = CanvasRenderingContext2D;

// Prepare the two sides of the breach once. Leave the ray-facing edge
// open so the channel can be widened without stretching the white core.
function lip(side: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contact requires Canvas 2D");
  ctx.translate(512, 192);
  ctx.globalCompositeOperation = "lighter";
  let seed = side + 13;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const heat = ctx.createLinearGradient(0, 0, -512, 0);
  heat.addColorStop(0, "#fff9ce");
  heat.addColorStop(0.18, "#ffaf53");
  heat.addColorStop(0.44, "#ff5c12");
  heat.addColorStop(1, "#ff781000");
  ctx.strokeStyle = heat;
  for (let i = 0; i < 380; i++) {
    const t = i / 380;
    const length =
      110 +
      270 * Math.sin(Math.PI * t) ** 3 +
      48 * Math.sin(37 * t + side) +
      77 * random();
    const y = (t - 0.5) * length * 1.14;
    ctx.globalAlpha = 0.06 + random() ** 8 * 0.9;
    ctx.lineWidth = 0.7 + random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-55, y * 0.68, -length * 0.54, y * 0.32, -length, y);
    ctx.stroke();
  }
  return canvas;
}

let lips: HTMLCanvasElement[] | undefined;
export function prepareContact({
  profile,
  radius,
  strength,
  ticks,
  opening = 38,
  gasDelay = 0,
}: Contact) {
  if (profile === "Blue flash") {
    const { blue, gold } = impactMarks();
    return {
      ticks: 4,
      draw(
        ctx: Context,
        age: number,
        gap: number,
        pass?: FxPass,
        muzzle = 0,
        y = 0,
      ) {
        if (age < 0 || age >= 8 || gap > ION_CANNON.range) return;
        const x = muzzle + gap;
        if (
          pass &&
          (age >= 4 || !pass.visible(x, y, 17, 16) || !pass.budget.take(true))
        )
          return;
        ctx.save();
        ctx.translate(x, y);
        if (pass) {
          ctx.globalAlpha = Math.min(
            1,
            pass.opacity * 0.68 * 1.8 * (1 - age / 4),
          );
          ctx.drawImage(blue, -17, -16, 34, 32);
        } else {
          ctx.globalAlpha = 1 - age / 8;
          ctx.drawImage(gold, -3, -6.5, 8, 13);
          if (age < 5) {
            ctx.globalAlpha = 1 - age / 5;
            ctx.drawImage(blue, -6, -12, 12, 24);
          }
        }
        ctx.restore();
      },
    };
  }
  if (profile === "Off") return;
  const marks = impactMarks();
  lips ??= [lip(0), lip(1)];
  const edges = lips;
  const crown = profile === "Violet crown";
  const dust = profile === "Blue dust";
  const angle = (opening * Math.PI) / 180;
  // Offset only the gas. Its size, motion and total exposure stay the
  // same when comparing a simultaneous flare with a later one.
  function paint(ctx: Context, phase: number, gas: boolean, pass?: FxPass) {
    const reach = radius * (0.68 + 0.65 * Math.sqrt(phase));
    const power =
      (strength / 100) * (1 - phase) * (pass ? pass.opacity * 0.65 : 1);
    function stamp(
      mark: HTMLCanvasElement,
      left: number,
      top: number,
      w: number,
      h: number,
      alpha: number,
      essential = false,
    ) {
      if (pass && !pass.budget.take(essential)) return;
      ctx.globalAlpha = power * alpha;
      ctx.drawImage(mark, left, top, w, h);
    }
    ctx.save();
    ctx.scale(reach, reach);
    if (!gas) {
      const core = 0.52 - phase * 0.34;
      stamp(
        pass ? marks.blue : marks.gold,
        -core,
        -core,
        2 * core,
        2 * core,
        1,
        true,
      );
      if (crown) {
        ctx.save();
        ctx.rotate(-0.15 * phase);
        stamp(marks.curtain, -1.25, -0.97, 1.25, 1.94, pass ? 0.55 : 1);
        ctx.restore();
      }
      if (dust) {
        stamp(marks.dust, -1.35, -0.73, 1.56, 1.46, 1);
        stamp(marks.blue, -1.18, -0.42, 1.32, 0.84, 0.64);
      }
    }
    for (const [i, edge] of edges.entries()) {
      const side = i === 0 ? -1 : 1;
      ctx.save();
      ctx.rotate(side * (angle + phase * 0.28));
      const span = (side === 1 ? 1.08 : 0.93) * (crown ? 0.52 : 1);
      ctx.scale(span, span);
      if (gas) {
        ctx.translate(-0.34, 0);
        ctx.rotate(side * (phase * 1.8 + 0.3));
        stamp(marks.gas[i], -0.52, -0.4, 0.94, 0.8, crown ? 0.46 : 1);
      } else {
        stamp(edge, -1.08, -0.4, 1.08, 0.8, dust ? 0.28 : 0.94);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    ticks: ticks + gasDelay,
    draw(
      ctx: Context,
      age: number,
      gap: number,
      pass?: FxPass,
      muzzle = 0,
      y = 0,
    ) {
      if (age < 0 || age >= ticks + gasDelay || gap > ION_CANNON.range) return;
      const x = muzzle + gap;
      if (pass && !pass.visible(x, y, radius * 2.2)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = "lighter";
      if (age < ticks) paint(ctx, age / ticks, false, pass);
      if (age >= gasDelay) paint(ctx, (age - gasDelay) / ticks, true, pass);
      ctx.restore();
    },
  };
}
