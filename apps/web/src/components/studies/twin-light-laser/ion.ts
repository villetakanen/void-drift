import { FxSparks } from "@void-drift/core";
import {
  defaultLoadout,
  drawIonBeamMark,
  drawIonCannon,
  ION_CANNON,
  ION_CANNON_MUZZLE,
  ION_CANNON_MUZZLE_SIDE,
  SalvageSystem,
  STEP,
  stampWeaponLight,
} from "@void-drift/mode-a";
import type { Experiment } from "./scene";

// Centre the three shots on the instrument's held frame.
export const shotInterval = Math.round(ION_CANNON.cooldown / STEP);
const middle = Math.round(1.5 / STEP);
export const shots = [middle - shotInterval, middle, middle + shotInterval];

export function ionFlash(tick: number) {
  return shots.some(
    (start) => tick >= start && (tick - start) * STEP < ION_CANNON.flashSeconds,
  );
}

export const ionBarrel: Experiment["barrel"] = (ctx) => {
  ctx.translate(-ION_CANNON_MUZZLE, -ION_CANNON_MUZZLE_SIDE);
  drawIonCannon(ctx);
};

export function ionCannon(): Experiment {
  // Practice has no salvage encounter. Supply only the staged collisions
  // to the game's light renderer, without applying damage to the fixture.
  const contact = new SalvageSystem(defaultLoadout("wasp"), 71);
  const sparks = new FxSparks();
  return {
    name: "Light Ion Cannon",
    barrel: ionBarrel,
    emit(ctx, pass, tick, gap, muzzle, y) {
      if (ionFlash(tick) && pass.budget.take(true)) {
        ctx.save();
        ctx.translate(muzzle, y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = pass.opacity;
        drawIonBeamMark(
          ctx,
          ION_CANNON.range,
          Math.min(gap, ION_CANNON.range),
          true,
        );
        ctx.restore();
      }
      const x = muzzle + gap;
      if (gap > ION_CANNON.range || !pass.visible(x, y, 70)) return;
      contact.time = tick * STEP;
      contact.events.length = 0;
      sparks.clear();
      let previous = 0;
      for (const [index, start] of shots.entries()) {
        if (start > tick) break;
        const id = (index + 1) * 2;
        contact.events.push({
          kind: "collision",
          id,
          x,
          y,
          endX: x,
          endY: y,
          time: start * STEP,
        });
        sparks.step((start - previous) * STEP);
        sparks.burst(x, y, 16, id);
        previous = start;
      }
      sparks.step((tick - previous) * STEP);
      stampWeaponLight(ctx, contact, pass);
      sparks.draw(ctx, pass);
    },
    light(ctx, tick, gap) {
      if (!ionFlash(tick)) return;
      ctx.globalCompositeOperation = "lighter";
      drawIonBeamMark(ctx, ION_CANNON.range, Math.min(gap, ION_CANNON.range));
    },
  };
}
