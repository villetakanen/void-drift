import { expect, it } from "vitest";
import { buildMounts, drawSlot } from "./build-renderer";
import { starterLoadout } from "./schemas/loadout";

it("keeps slot text at the released anchors and sizes using normal Canvas fonts", () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.translate(128, 128);
  ctx.scale(16, 16);
  ctx.rotate(-Math.PI / 2);
  const initial = ctx.getTransform();
  const labels: [string, number, number, number][] = [];
  const paint = ctx.fillText.bind(ctx);
  ctx.fillText = (text, x, y) => {
    const transform = ctx.getTransform();
    const anchor = transform.transformPoint({ x, y });
    const px = Number(ctx.font.match(/([\d.]+)px/)?.[1]);
    expect(px).toBeGreaterThanOrEqual(8);
    labels.push([
      text,
      anchor.x,
      anchor.y,
      px * Math.hypot(transform.a, transform.b),
    ]);
    paint(text, x, y);
  };
  const [mount] = buildMounts(starterLoadout("wasp"));
  drawSlot(ctx, { ...mount, part: null }, 1, true, {
    dark: "#000",
    lime: "#0f0",
    ivory: "#fff",
  });
  expect(labels).toEqual([
    ["Q", 128, 128, expect.closeTo(47.542857, 4)],
    [
      "01",
      expect.closeTo(67.085714, 4),
      expect.closeTo(67.085714, 4),
      expect.closeTo(16.342857, 4),
    ],
    [
      "Equipment",
      76,
      expect.closeTo(181.485714, 4),
      expect.closeTo(11.885714, 4),
    ],
  ]);
  expect(ctx.getTransform().toString()).toBe(initial.toString());
});
