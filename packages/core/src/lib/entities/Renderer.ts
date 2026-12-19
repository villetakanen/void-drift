import { COLOR } from "@void-drift/design-system/canvas";
import { starReferenceRadius } from "../../world/yellow-star-family";
import { drawPlanet } from "../assets/planet";
import { drawShip } from "../assets/ship";
import {
  drawStar,
  prepareWhiteDwarfAppearance,
  yellowStarPalette,
} from "../assets/star";
import { getParticleAlpha, type Particle } from "../effects/particles";
import type { Camera } from "../physics/Camera";
import type { GameObject, Planet, Star } from "../physics/Physics";
import { forEachStar, type WorldRect } from "./starfield";

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;

  private stars: Array<{ x: number; y: number; size: number; alpha: number }> =
    [];

  constructor(canvas: HTMLCanvasElement) {
    let seed = 2026;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get 2D context");
    this.ctx = ctx;
    this.resize(canvas.width, canvas.height);

    // Generate static background stars
    for (let i = 0; i < 200; i++) {
      this.stars.push({
        x: (random() - 0.5) * 3000 + 1920 / 2,
        y: (random() - 0.5) * 3000 + 1080 / 2,
        size: random() * 2 + 0.5,
        alpha: random() * 0.5 + 0.1,
      });
    }
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.ctx.canvas.width = w;
    this.ctx.canvas.height = h;
  }

  /** Fills the whole canvas, whatever transform is in force. */
  clear() {
    this.ctx.save();
    this.ctx.resetTransform();
    this.ctx.fillStyle = COLOR.void;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.ctx.restore();
  }

  private drawBackgroundStar = (
    x: number,
    y: number,
    size: number,
    alpha: number,
  ) => {
    this.ctx.globalAlpha = alpha;
    this.ctx.beginPath();
    this.ctx.arc(x, y, size, 0, Math.PI * 2);
    this.ctx.fill();
  };

  /**
   * Draws background stars inside the current world transform. With a `view`
   * (the camera's visible world rectangle) the seeded starfield covers the
   * whole view at any zoom; without one, the fixed 3000-unit star square is
   * drawn for Lab fixtures that use the finite star list.
   */
  drawBackground(view?: WorldRect) {
    this.ctx.fillStyle = "#ffffff";
    if (view) {
      forEachStar(view, this.drawBackgroundStar);
      this.ctx.globalAlpha = 1.0;
      return;
    }
    for (const star of this.stars) {
      this.ctx.globalAlpha = star.alpha;
      this.ctx.beginPath();
      this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1.0;
  }

  drawArenaBoundary(radius: number) {
    const cx = 960;
    const cy = 540;
    this.ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  beginCamera(camera: Camera) {
    this.ctx.save();
    camera.applyTransform(this.ctx);
  }
  endCamera() {
    this.ctx.restore();
  }

  private renderWrapped(
    _x: number,
    _y: number,
    _radius: number,
    draw: (offX: number, offY: number) => void,
  ) {
    draw(0, 0);
  }

  drawShip(
    ship: GameObject,
    tint?: string,
    variant: "wasp" | "scout" | "fighter" | "corvette" = "fighter",
  ) {
    this.renderWrapped(ship.pos.x, ship.pos.y, ship.radius, (offX, offY) => {
      drawShip(this.ctx, {
        x: ship.pos.x + offX,
        y: ship.pos.y + offY,
        rotation: ship.rotation,
        color: tint ?? "#00ffcc",
        variant,
      });
    });
  }

  private dwarf?: ReturnType<typeof prepareWhiteDwarfAppearance>;

  /** Bind the current system outside the frame loop; discard the previous artwork. */
  prepareStar(star: Star) {
    this.dwarf = undefined;
    if (star.appearance === "white-dwarf")
      this.dwarf = prepareWhiteDwarfAppearance(star.temperature ?? 25000);
  }

  drawDwarf(
    layer: "World" | "Fx" | "Lfx",
    star: Star,
    timeSec: number,
    ctx: CanvasRenderingContext2D,
    camera: Camera,
  ) {
    if (star.appearance !== "white-dwarf" || !this.dwarf) return;
    const view = camera.getViewRect();
    const r = this.dwarf.extent * star.radius;
    if (
      star.pos.x + r < view.x ||
      star.pos.x - r > view.x + view.width ||
      star.pos.y + r < view.y ||
      star.pos.y - r > view.y + view.height
    )
      return;
    this.dwarf[`draw${layer}`](
      ctx,
      star.pos.x,
      star.pos.y,
      star.radius,
      timeSec,
    );
  }

  drawStar(star: Star, time: number) {
    if (star.appearance === "white-dwarf") return;
    this.renderWrapped(
      star.pos.x,
      star.pos.y,
      star.radius * 4,
      (offX, offY) => {
        drawStar(this.ctx, {
          x: star.pos.x + offX,
          y: star.pos.y + offY,
          radius: star.radius,
          ...(star.appearance === "yellow-family"
            ? {
                yellowPalette: yellowStarPalette(starReferenceRadius(star)),
              }
            : {}),
          color: star.color,
          glowColor: star.glowColor,
          time: time,
          pulseSpeed: star.pulseSpeed,
          ...(star.appearance ? { appearance: star.appearance } : {}),
        });
      },
    );
  }

  drawPlanet(planet: Planet, { body = true }: { body?: boolean } = {}) {
    if (body)
      this.renderWrapped(
        planet.pos.x,
        planet.pos.y,
        planet.radius,
        (offX, offY) => {
          drawPlanet(this.ctx, {
            x: planet.pos.x + offX,
            y: planet.pos.y + offY,
            radius: planet.radius,
            color: planet.color,
          });
        },
      );
  }

  drawParticles(particles: Particle[]) {
    this.ctx.save();
    for (const p of particles) {
      this.renderWrapped(p.x, p.y, p.size, (offX, offY) => {
        this.ctx.fillStyle = `hsla(${p.hue}, 100%, 50%, ${getParticleAlpha(p.life)})`;
        this.ctx.beginPath();
        this.ctx.arc(p.x + offX, p.y + offY, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      });
    }
    this.ctx.restore();
  }
}
