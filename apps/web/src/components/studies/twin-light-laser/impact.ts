import type { FxPass } from "@void-drift/core";
import { ION_CANNON, STEP } from "@void-drift/mode-a";
import { impactMarks, spraySource } from "./impact-marks";
import { ionBarrel, shots } from "./ion";
import type { Experiment } from "./scene";

const spray = {
  split: 36,
  width: 49,
  reach: 58,
  grit: 90,
  dust: 32,
  gas: 80,
  delay: 3,
  heat: 8,
  beads: 9,
  veil: 0,
  arc: 0,
  wake: 68,
};
export const recipes: Record<string, typeof spray> = {
  Spray: spray,
  Dust: {
    ...spray,
    split: 12,
    width: 60,
    grit: 32,
    dust: 95,
    delay: 2,
    gas: 55,
    wake: 32,
  },
  Molten: {
    ...spray,
    split: 65,
    width: 21,
    reach: 35,
    heat: 34,
    beads: 18,
    grit: 28,
    gas: 45,
    wake: 90,
  },
  Crown: {
    ...spray,
    split: 32,
    width: 54,
    veil: 90,
    grit: 18,
    gas: 25,
    beads: 4,
    wake: 20,
  },
  Arc: {
    ...spray,
    split: 36,
    width: 42,
    veil: 32,
    arc: 100,
    delay: 2,
    beads: 6,
    gas: 72,
  },
};
type Context = CanvasRenderingContext2D;
const rad = Math.PI / 180;
const single = [shots[1]];

export function impact(
  t: typeof spray,
  sequence: string,
  travel: number,
  tilt: number,
  drift: number,
): Experiment {
  const marks = impactMarks();
  const fans = [-1, 1].map((side, index) => ({
    side,
    spray: spraySource(t.grit, t.beads, side),
    chips: side > 0 ? marks.chips : marks.grit,
    gas: marks.gas[index],
  }));
  const split = t.split * rad;
  const spread = 2 * Math.tan((t.width * rad) / 2);
  const starts = sequence === "Single" ? single : shots;
  const angle = tilt * rad;
  const target = (tick: number) => ({
    angle,
    offset:
      sequence === "Single"
        ? Math.min(1, Math.max(0, (tick - shots[1]) * STEP)) * drift
        : 0,
  });
  // The only drawing destinations are the two flight contexts. The
  // shared surface owns the exposure, decay and bloom of every shot.
  function paint(ctx: Context, tick: number, gap: number, pass?: FxPass) {
    const exposure = pass ? (pass.opacity * t.wake) / 100 : 1;
    if (!exposure) return;
    const range = Math.min(ION_CANNON.range, gap);
    function stamp(
      image: HTMLCanvasElement,
      x: number,
      w: number,
      h: number,
      alpha: number,
      essential = false,
    ) {
      if (alpha <= 0 || (pass && !pass.budget.take(essential))) return;
      ctx.globalAlpha = Math.min(1, alpha * exposure);
      ctx.drawImage(image, x - w / 2, -h / 2, w, h);
    }
    for (const start of starts) {
      const age = tick - start;
      if (age <= -travel || age >= (pass ? 20 : Math.max(17, t.heat))) continue;
      if (age <= 2 && (!pass || age >= 0)) {
        const head = range * Math.min(1, 1 + age / travel);
        const intensity = age <= 0 ? 1 : 1 - age / 3;
        stamp(
          marks.ray,
          head / 2,
          head,
          Math.max(7, 3 / ctx.getTransform().a),
          intensity * (pass ? 2.7 : 1),
          true,
        );
      }
      if (age < 0 || gap > ION_CANNON.range) continue;
      ctx.save();
      ctx.translate(gap, 0);
      if (!pass && age < t.heat) {
        ctx.save();
        ctx.translate(0, target(tick).offset);
        ctx.rotate(angle);
        stamp(marks.gold, 1, 8, 13, 1 - age / t.heat);
        ctx.restore();
      }
      ctx.rotate(angle);
      if (pass) stamp(marks.blue, 0, 34, 32, 1.8 * (1 - age / 4), true);
      else stamp(marks.blue, 0, 12, 24, 1 - age / 5);
      const extent = t.reach * (1 - Math.exp(-(age + 1) / 4.7));
      const fade = Math.max(0, 1 - age / 17);
      const flare = age - t.delay;
      const burn = flare < 0 ? 0 : (Math.max(0, 1 - flare / 10) * t.gas) / 100;
      const distance = extent * (0.43 + Math.max(0, flare) * 0.022);
      if (pass)
        stamp(
          marks.dust,
          -extent * 0.31,
          extent * 1.14,
          extent * 1.24,
          (fade * t.dust) / 46,
        );
      for (const fan of fans) {
        const bias = Math.sin(start * 0.23 + fan.side * 2) * 0.23;
        const length = extent * (1 + bias);
        const width = length * spread;
        ctx.save();
        ctx.rotate(fan.side * split);
        if (pass) {
          if (t.grit || t.beads) {
            const front = length * (1.08 + age * 0.042);
            stamp(fan.spray, -front / 2, front, front * spread, fade * 1.25);
          }
          if (burn) {
            const radius = length * (0.44 + 0.035 * flare);
            ctx.translate(-distance, 0);
            ctx.rotate(bias * flare);
            stamp(fan.gas, 0, radius * 1.5, radius * 1.32, burn * 7.5);
          }
        } else {
          // Hard light keeps the unlit faces visible against hot gas.
          stamp(fan.chips, -length / 2, length, width, (fade * t.grit) / 78);
          if (t.veil) {
            ctx.scale(1, fan.side);
            stamp(
              marks.curtain,
              -length / 2,
              length,
              width * 1.5,
              (fade * t.veil) / 60,
            );
          }
        }
        ctx.restore();
      }
      if (!pass && burn && t.arc && flare < 6 && split > 0) {
        const span = distance * Math.sin(split);
        stamp(
          marks.arcs[flare % 3],
          -distance * Math.cos(split),
          span * 2,
          span * 2,
          t.arc / 75,
        );
      }
      ctx.restore();
    }
  }
  return {
    name: "Light Ion Cannon",
    barrel: ionBarrel,
    target,
    emit(ctx, pass, tick, gap, muzzle, y) {
      if (!pass.visible(muzzle + gap / 2, y, gap / 2 + 160, 160)) return;
      ctx.translate(muzzle, y);
      paint(ctx, tick, gap, pass);
    },
    light(ctx, tick, gap) {
      paint(ctx, tick, gap);
    },
  };
}
