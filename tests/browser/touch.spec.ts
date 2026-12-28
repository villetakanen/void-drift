import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";

async function padPoint(page: Page, pad: string) {
  return page
    .locator(`[data-pad="${pad}"]`)
    .evaluate((polygon: SVGPolygonElement) => {
      const points = polygon.points;
      let x = 0;
      let y = 0;
      for (let i = 0; i < points.numberOfItems; i++) {
        x += points.getItem(i).x;
        y += points.getItem(i).y;
      }
      const matrix = polygon.getScreenCTM();
      if (!matrix) throw new Error("Thrust pad has no screen transform");
      const p = new DOMPoint(
        x / points.numberOfItems,
        y / points.numberOfItems,
      ).matrixTransform(matrix);
      return { x: p.x, y: p.y };
    });
}

test("Cancelled touch", async ({ newLocalContext }) => {
  const context = await newLocalContext({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "PRESS START" }).tap();
  const flight = page.locator(".flight-page");
  await expect(flight).toHaveAttribute("data-phase", "playing", {
    timeout: 10_000,
  });
  const point = await padPoint(page, "rightLower");
  const client = await context.newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...point, id: 1 }],
  });
  // Controls are inverted by default, so the right burn resolves to LF.
  await expect(flight).toHaveAttribute("data-action", "LF");
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await expect(flight).toHaveAttribute("data-action", "none");
  await expect(flight.locator('[data-lit="true"]')).toHaveCount(0);
});

test("Fly area is inert", async ({ newLocalContext }) => {
  const context = await newLocalContext({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "PRESS START" }).tap();
  const flight = page.locator(".flight-page");
  await expect(flight).toHaveAttribute("data-phase", "playing", {
    timeout: 10_000,
  });
  const stage = await page.locator("[data-stage]").boundingBox();
  if (!stage) throw new Error("Stage missing");
  const client = await context.newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: stage.x + stage.width * 0.4, y: stage.y + stage.height / 2, id: 1 },
      { x: stage.x + stage.width * 0.6, y: stage.y + stage.height / 2, id: 2 },
    ],
  });
  // The game keeps ticking while the touches change nothing.
  const ticks = await flight.getAttribute("data-ticks");
  await page.clock.runFor(300);
  await expect(flight).not.toHaveAttribute("data-ticks", ticks ?? "");
  await expect(flight).toHaveAttribute("data-action", "none");
  await expect(flight.locator('[data-lit="true"]')).toHaveCount(0);
});

// A keyboard on a touch device still drives the flight deck; the pads are
// visible there, so "hidden" after the blur is a change and not a given.
test("Focus lost while thrusting", async ({ newLocalContext }) => {
  const context = await newLocalContext({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "PRESS START" }).tap();
  const flight = page.locator(".flight-page");
  await expect(flight).toHaveAttribute("data-phase", "playing", {
    timeout: 10_000,
  });
  const pads = page.locator(".thrust-pads");
  await expect(pads).toHaveCount(2);
  await expect(pads.first()).toBeVisible();
  await page.keyboard.down("ArrowUp");
  // The held key must reach the deck, or "no action" below proves nothing.
  await expect(flight).not.toHaveAttribute("data-action", "none");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const paused = page.getByRole("dialog", { name: "Paused" });
  await expect(paused).toBeVisible();
  await expect(flight).toHaveAttribute("data-action", "none");
  await expect(flight.locator('[data-lit="true"]')).toHaveCount(0);
  await expect(pads.first()).toBeHidden();
  await expect(pads.last()).toBeHidden();
  // The run stays paused: the clock moves and the simulation does not.
  const ticks = await flight.getAttribute("data-ticks");
  await page.clock.runFor(1000);
  await expect(paused).toBeVisible();
  await expect(flight).toHaveAttribute("data-ticks", ticks ?? "");
  await paused.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(paused).toBeHidden();
  await page.clock.runFor(300);
  await expect(flight).not.toHaveAttribute("data-ticks", ticks ?? "");
  await context.close();
});
