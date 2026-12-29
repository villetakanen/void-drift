import type { Experiment } from "./scene";

function stamp(core: string, edge: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Laser stamp requires Canvas 2D");
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, core);
  gradient.addColorStop(0.38, edge);
  gradient.addColorStop(1, `${edge.slice(0, 7)}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  return canvas;
}

export function laser(): Experiment {
  const steam = stamp("#b9a2ffb0", "#9789e153");
  const spark = stamp("#fffde4", "#ffa354a0");
  const flash = stamp("#ffffff", "#b787ffa0");
  // A fixed sequence of ejecta makes the same plume available on every seek.
  let seed = 127;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const ejecta = Array.from({ length: 60 }, (_, i) => ({
    angle: (random() - 0.5) * 2.65,
    speed: 0.6 + random() * 1.9,
    life: 10 + random() * 20,
    size: 0.45 + random() * 0.85,
    smoke: i % 2 === 0,
  }));
  return {
    firstEmission: 60,
    emit(ctx, pass, tick, gap) {
      if (tick < 60 || tick >= 150 || !pass.visible(gap, 0, 90)) return;
      ctx.translate(gap, 0);
      for (let i = Math.max(0, tick - 89); i <= Math.min(59, tick - 60); i++) {
        const { angle, speed, life, size, smoke } = ejecta[i];
        const age = tick - 60 - i;
        if (age >= life) continue;
        const radius = smoke ? 2 + age * 0.42 : size;
        const travel = age * speed * (smoke ? 0.44 : 1);
        const length = smoke
          ? radius * 3.2
          : Math.max(radius * 3.2, speed * 2.4);
        ctx.save();
        ctx.rotate(angle);
        ctx.globalAlpha = pass.opacity * (1 - age / life) * (smoke ? 0.55 : 3);
        ctx.drawImage(
          smoke ? steam : spark,
          -travel - length / 2,
          -radius,
          length,
          radius * 2,
        );
        ctx.restore();
      }
      for (const start of [68, 91, 108]) {
        const age = tick - start;
        const x = start === 91 ? 54 : 28;
        if (age < 0 || age > 14 || x >= gap) continue;
        const r = 2 + age * 0.75;
        ctx.globalAlpha = pass.opacity * (1 - age / 15);
        ctx.drawImage(age < 3 ? spark : steam, -x - r, -r, 2 * r, 2 * r);
      }
      if (tick < 120) {
        ctx.globalAlpha = pass.opacity * 0.6;
        ctx.drawImage(flash, -12, -9, 18, 18);
      }
    },
    light(ctx, tick, gap) {
      if (tick < 30 || tick >= 120) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (tick - 30) / 30);
      ctx.fillStyle = tick < 60 ? "#ab7eff" : "#fffaff";
      ctx.fillRect(-24, -0.55, 23, 1.1);
      ctx.drawImage(flash, -4, -4, 8, 8);
      if (tick >= 60) {
        const line = Math.max(0.42, 1 / ctx.getTransform().a);
        ctx.fillStyle = "#67299bd9";
        ctx.fillRect(0, -line / 2, gap, line);
        ctx.drawImage(flash, gap - 6, -6, 12, 12);
        ctx.fillStyle = "#fffaff";
        ctx.beginPath();
        ctx.arc(gap, 0, 1.25, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
