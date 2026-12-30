import { drawIonBeamMark, ION_CANNON, STEP } from "@void-drift/mode-a";
import { type Contact, prepareContact } from "./contact";
import { ionBarrel, shotInterval, shots } from "./ion";
import type { Experiment } from "./scene";

export const flashTicks = Math.ceil(ION_CANNON.flashSeconds / STEP);
// Keep the reference shot at 1.50 s for frame stepping.
const phase = shots[1] % shotInterval;
const shotAge = (tick: number) => (tick + shotInterval - phase) % shotInterval;

// Prepare the exposure masks once per setting. Stretch the bright end of
// the game stamp along the ray so its muzzle falloff doesn't pin the peak.
const exposures = new Map<string, HTMLCanvasElement>();
function exposure(ticks: number, age: number, dispersal: boolean) {
  const key = `${ticks}/${age}/${dispersal}`;
  const cached = exposures.get(key);
  if (cached) return cached;
  const stamp = document.createElement("canvas");
  stamp.width = ION_CANNON.range * 4;
  stamp.height = 24;
  const ctx = stamp.getContext("2d");
  if (!ctx) throw new Error("Ray exposure requires Canvas 2D");
  ctx.translate(0, 12);
  ctx.scale(16, 4);
  drawIonBeamMark(ctx, ION_CANNON.range, ION_CANNON.range / 4, dispersal);
  ctx.resetTransform();

  const step = stamp.width / ticks;
  const centre = step * (age + 0.5);
  const mask = ctx.createLinearGradient(centre - step, 0, centre + step, 0);
  // LFX redraws the full line. FX lights it once, then leaves the wake
  // to the shared surface and adds only the advancing crest.
  const floor = dispersal ? (age === 0 ? 0.24 : 0) : 0.26;
  mask.addColorStop(0, `rgba(0,0,0,${floor})`);
  mask.addColorStop(0.5, "black");
  mask.addColorStop(1, `rgba(0,0,0,${floor})`);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, stamp.width, stamp.height);
  exposures.set(key, stamp);
  return stamp;
}

export const arrivalTick = (sweep: boolean, fxTicks: number) =>
  shots[1] + (sweep ? fxTicks - 1 : 0);

export function ray(
  fxTicks: number,
  liveTicks: number,
  sweep: boolean,
  settings?: Contact,
): Experiment {
  const contact = settings && prepareContact(settings);
  const trace = settings?.layers === "LFX" ? undefined : contact;
  const live = settings?.layers === "FX" ? undefined : contact;
  const arrival = arrivalTick(sweep, fxTicks) - shots[1];
  const duration = sweep ? fxTicks : flashTicks;
  const lastEmission = Math.max(duration, trace ? arrival + trace.ticks : 0);
  const flash = sweep ? liveTicks : flashTicks;
  const moving = sweep && duration > 1;
  const fx = moving
    ? Array.from({ length: duration }, (_, i) => exposure(duration, i, true))
    : [];
  const lfx = moving
    ? Array.from({ length: Math.min(duration, flash) }, (_, i) =>
        exposure(duration, i, false),
      )
    : [];
  return {
    name: "Light Ion Cannon",
    barrel: ionBarrel,
    sampleFx: (tick) => shotAge(tick) < lastEmission,
    emit(ctx, pass, tick, gap, muzzle, y) {
      const age = shotAge(tick);
      if (age >= lastEmission) return;
      trace?.draw(ctx, age - arrival, gap, pass, muzzle, y);
      if (age >= duration) return;
      const length = Math.min(gap, ION_CANNON.range);
      if (
        !pass.visible(muzzle + length / 2, y, length / 2, 3) ||
        !pass.budget.take(true)
      )
        return;
      ctx.save();
      ctx.translate(muzzle, y);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = pass.opacity;
      if (moving) ctx.drawImage(fx[age], 0, -3, length, 6);
      else drawIonBeamMark(ctx, ION_CANNON.range, length, true);
      ctx.restore();
    },
    light(ctx, tick, gap) {
      const age = shotAge(tick);
      if (age < flash) {
        const length = Math.min(gap, ION_CANNON.range);
        ctx.globalCompositeOperation = "lighter";
        if (moving)
          ctx.drawImage(lfx[Math.min(age, duration - 1)], 0, -3, length, 6);
        else drawIonBeamMark(ctx, ION_CANNON.range, length);
      }

      live?.draw(ctx, age - arrival, gap);
    },
  };
}
