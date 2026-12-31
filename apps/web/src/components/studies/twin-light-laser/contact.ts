import type { FxPass } from "@void-drift/core";
import { ION_CANNON } from "@void-drift/mode-a";
import { cloud } from "./impact-marks";

export interface Contact {
  flash: boolean;
  radius: number;
  spray: boolean;
  density: number;
  speed: number;
  emission: number;
}

export const initialContact: Contact = {
  flash: true,
  radius: 5,
  spray: true,
  density: 75,
  speed: 9,
  emission: 65,
};

type Context = CanvasRenderingContext2D;

function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Contact requires Canvas 2D");
  return ctx;
}

// The terminal mark shares the ray's live layer. Its outer falloff lets
// the underlying facets show through the hard-light blend.
function contactLight() {
  const ctx = surface(128);
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "#ffffff");
  light.addColorStop(0.16, "#ffffff");
  light.addColorStop(0.27, "#d5faff");
  light.addColorStop(0.48, "#86caff99");
  light.addColorStop(1, "#8080ff00");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  return ctx.canvas;
}

// Prepare one broken fan. Its origin is the centre of the right edge.
// The same folds and grains stay in register across settings and seeks.
function pulverisedArmour() {
  let seed = 43;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const dust = surface(512);
  const grit = surface(512);
  const wisp = cloud(random, "#4279ed", "#cdfbff");
  dust.globalCompositeOperation = "lighter";
  dust.translate(512, 256);
  grit.translate(512, 256);
  // Overlapping wisps run back towards the plate, with clear space
  // between the outer ones. Scaling the stamp opens all of them at once.
  for (let i = 0; i < 29; i++) {
    const angle = (random() - 0.5) * 1.86;
    const length = 130 + random() * 220;
    const width = 36 + random() * 132;
    dust.save();
    dust.rotate(angle);
    dust.globalAlpha = 0.5 + 0.5 * random();
    dust.drawImage(wisp, -length * 1.14, -width / 2, length, width);
    dust.restore();
  }
  // A soft wake tapers back from the leading edge of each bright grain.
  const grain = surface(64);
  const tail = grain.createRadialGradient(13, 32, 0, 37, 32, 27);
  tail.addColorStop(0, "#ffffff");
  tail.addColorStop(0.24, "#d4faffec");
  tail.addColorStop(0.6, "#68bfff66");
  tail.addColorStop(1, "#5399ff00");
  grain.fillStyle = tail;
  grain.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 700; i++) {
    const angle = (random() + random() - 1) * 1.2;
    const distance = (55 + random() * 445) * (1 - 0.46 * Math.abs(angle));
    const size = 3 + 10 * random() ** 12;
    grit.save();
    grit.rotate(angle);
    grit.translate(-distance, 0);
    grit.drawImage(grain.canvas, 0, -size / 2, size * (2 + 5 * random()), size);
    grit.restore();
  }
  return { dust: dust.canvas, grit: grit.canvas };
}

let point: HTMLCanvasElement | undefined;
let fan: ReturnType<typeof pulverisedArmour> | undefined;
export const sprayTicks = 6;

export function prepareContact(settings: Contact) {
  const { flash, radius, spray, density, speed, emission } = settings;
  if (flash) point ??= contactLight();
  if (spray && emission > 0) fan ??= pulverisedArmour();
  const light = flash && point;
  const marks = spray && emission > 0 && fan;
  return {
    ticks: marks ? sprayTicks : 0,
    light(ctx: Context, age: number, gap: number) {
      if (!light || age !== 0 || gap > ION_CANNON.range) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(light, gap - radius, -radius, 2 * radius, 2 * radius);
      ctx.restore();
    },
    emit(
      ctx: Context,
      pass: FxPass,
      age: number,
      gap: number,
      muzzle: number,
      y: number,
    ) {
      if (!marks || age < 0 || age >= sprayTicks || gap > ION_CANNON.range)
        return;
      const x = muzzle + gap;
      const reach = speed * (age + 1);
      const halfWidth = reach * 0.72;
      if (!pass.visible(x - reach / 2, y, reach / 2, halfWidth)) return;
      const energy = pass.opacity * (emission / 100) * (1 - age / sprayTicks);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      if (density && pass.budget.take()) {
        ctx.globalAlpha = Math.min(1, energy * 4 * (density / 100));
        ctx.drawImage(
          marks.dust,
          x - reach,
          y - halfWidth,
          reach,
          2 * halfWidth,
        );
      }
      if (pass.budget.take()) {
        ctx.globalAlpha = Math.min(1, energy * 6);
        ctx.drawImage(
          marks.grit,
          x - reach,
          y - halfWidth,
          reach,
          2 * halfWidth,
        );
      }
      ctx.restore();
    },
  };
}
