import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { FxPass } from "@void-drift/core";
import { FLIGHT_PASSES, FlightFx, Simulation } from "@void-drift/mode-a";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { drawGameField, PRACTICE_BACKGROUND } from "../../lib/game-field";
import FxInstrument from "../studies/twin-light-laser/FxInstrument.svelte";
import { ionCannon, ionFlash } from "../studies/twin-light-laser/ion";
import { laser } from "../studies/twin-light-laser/laser";
import { stage } from "../studies/twin-light-laser/scene";
import InstrumentSceneExample from "./InstrumentSceneExample.svelte";

function host() {
  const element = document.createElement("div");
  element.style.cssText = "width: 1280px; height: 720px";
  document.body.append(element);
  return element;
}

test("laser dispatches the production ship, accumulated light and live light on one flight frame", ({
  onTestFinished,
}) => {
  const spies = ["ship", "accumulated-light", "ion-beams"].map((id) => {
    const pass = FLIGHT_PASSES.find((item) => item.id === id);
    assert(pass);
    return vi.spyOn(pass, "draw");
  });
  onTestFinished(() => {
    for (const spy of spies) spy.mockRestore();
  });
  const canvas = () => document.createElement("canvas");
  const canvases = {
    world: canvas(),
    fx: canvas(),
    lfx: canvas(),
    fxGlow: canvas(),
  };
  const scene = stage(canvases, laser(), 1280, 720, "Fit", 120);
  assert(scene);
  scene.draw(0, false);
  for (const spy of spies) spy.mockClear();
  scene.draw(3, true);
  const frame = spies[0].mock.calls[0][0];
  expect(frame.sim).toBeInstanceOf(Simulation);
  expect(frame.sim.ticks).toBe(3);
  expect(frame.fx).toBeInstanceOf(FlightFx);
  for (const [index, layer] of (["world", "fx", "lfx"] as const).entries()) {
    expect(spies[index]).toHaveBeenCalledTimes(1);
    const [actual, ctx] = spies[index].mock.calls[0];
    expect(actual).toBe(frame);
    expect(ctx.canvas).toBe(canvases[layer]);
  }
  expect(canvases.fxGlow.width).toBe(240);

  // Redraw the held exposure through FlightDeck's default passes. Only
  // the experimental barrel (left half) and live laser should disappear.
  scene.draw(90, false);
  const target = canvas();
  target.width = canvases.world.width / 2;
  target.height = canvases.world.height;
  const targetPixels = () => {
    const ctx = target.getContext("2d");
    assert(ctx);
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(canvases.world, -target.width, 0);
    return target.toDataURL();
  };
  const wasp = targetPixels();
  const exposure = canvases.fx.toDataURL();
  const glow = canvases.fxGlow.toDataURL();
  const live = canvases.lfx.toDataURL();
  drawGameField(frame, PRACTICE_BACKGROUND);
  expect(targetPixels() === wasp).toBe(true);
  expect(canvases.fx.toDataURL() === exposure).toBe(true);
  expect(canvases.fxGlow.toDataURL() === glow).toBe(true);
  expect(canvases.lfx.toDataURL() === live).toBe(false);
});

test("ion fire leaves collision light only within reach", () => {
  const cannon = ionCannon();
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  const ctx = canvas.getContext("2d");
  const pass = new FxPass();
  function exposure(gap: number) {
    assert(ctx);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pass.begin(ctx);
    cannon.emit(ctx, pass, 75, gap, 20, 75);
    pass.end(ctx);
    return canvas.toDataURL();
  }
  const dark = canvas.toDataURL();
  expect(exposure(300) === dark).toBe(false);
  expect(exposure(301) === dark).toBe(true);
  const flashes = Array.from({ length: 181 }, (_, tick) => tick).filter(
    ionFlash,
  );
  expect(flashes).toEqual([
    70, 71, 72, 73, 74, 90, 91, 92, 93, 94, 110, 111, 112, 113, 114,
  ]);
});

test("ion cannon opens on a flash and preserves the selected instant across weapons, zoom and seek", async ({
  onTestFinished,
}) => {
  const element = host();
  const component = mount(FxInstrument, { target: element });
  onTestFinished(async () => {
    await unmount(component);
    element.remove();
  });
  flushSync();
  await vi.waitFor(() => expect(element.textContent).toContain("1.50 s"));

  const zoom = element.querySelector<HTMLInputElement>('input[value="2×"]');
  const timeline = element.querySelector<HTMLInputElement>(
    'input[type="range"]',
  );
  assert(zoom && timeline);
  const fx = element.querySelector<HTMLCanvasElement>(
    'canvas[data-layer="fx"]',
  );
  assert(fx);
  await vi.waitFor(() => expect(fx.height).toBe(1080));
  const contact = fx.toDataURL();
  const ion = element.querySelector<HTMLInputElement>(
    'input[value="Ion cannon"]',
  );
  const laserOption = element.querySelector<HTMLInputElement>(
    'input[value="Laser"]',
  );
  assert(ion?.checked && laserOption?.parentElement && ion.parentElement);
  await userEvent.click(laserOption.parentElement);
  expect(fx.toDataURL() === contact).toBe(false);
  await userEvent.click(ion.parentElement);
  expect(fx.toDataURL() === contact).toBe(true);
  assert(zoom.parentElement);
  await userEvent.click(zoom.parentElement);
  expect(zoom.checked).toBe(true);
  expect(timeline.value).toBe("90");
  const fit = element.querySelector<HTMLInputElement>('input[value="Fit"]');
  assert(fit?.parentElement);
  await userEvent.click(fit.parentElement);
  expect(fx.toDataURL() === contact).toBe(true);
  timeline.focus();
  await userEvent.keyboard("{End}");
  expect(timeline.value).toBe("180");
  await userEvent.keyboard("{Home}");
  await vi.waitFor(() => expect(element.textContent).toContain("0.00 s"));
  expect(fx.toDataURL() === contact).toBe(false);
  timeline.value = "90";
  timeline.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  expect(fx.toDataURL() === contact).toBe(true);
});

test("FX instrument updates distance and toggles FX and its glow together", async ({
  onTestFinished,
}) => {
  const element = host();
  const component = mount(FxInstrument, { target: element });
  onTestFinished(async () => {
    await unmount(component);
    element.remove();
  });
  flushSync();
  const distance = element.querySelector<HTMLInputElement>(
    'input[type="range"][max="400"]',
  );
  assert(distance);
  const summary = element.querySelector("summary");
  assert(summary);
  await userEvent.click(summary);
  await vi.waitFor(() =>
    expect(element.querySelector("dd")?.textContent?.trim()).toBe("120 u"),
  );
  distance.value = "200";
  distance.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  expect(element.querySelector("dd")?.textContent?.trim()).toBe("200 u");

  const switches = [
    ...element.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  expect(switches).toHaveLength(4);
  const fx = element.querySelector<HTMLElement>('[data-layer="fx"]');
  const lfx = element.querySelector<HTMLElement>('[data-layer="lfx"]');
  const glow = element.querySelector<HTMLElement>("[data-fx-glow]");
  assert(fx && glow && lfx);
  await userEvent.click(switches[2]);
  expect(getComputedStyle(fx).visibility).toBe("hidden");
  expect(getComputedStyle(glow).visibility).toBe("hidden");
  expect(getComputedStyle(lfx).visibility).toBe("visible");
  await userEvent.click(switches[3]);
  await userEvent.click(switches[2]);
  expect(getComputedStyle(fx).visibility).toBe("visible");
  expect(getComputedStyle(glow).visibility).toBe("visible");
  expect(getComputedStyle(lfx).visibility).toBe("hidden");
  expect(element.textContent).not.toContain("Copy snapshot");
  expect(element.textContent).not.toContain("Focus");
});

test("flight scene replays each burn at the selected timeline tick", async ({
  onTestFinished,
}) => {
  const element = host();
  const component = mount(InstrumentSceneExample, { target: element });
  onTestFinished(async () => {
    await unmount(component);
    element.remove();
  });
  flushSync();
  const scene = element.querySelector<HTMLElement>(
    'figure[aria-label="Flight scene"]',
  );
  assert(scene);
  await vi.waitFor(() => expect(scene.dataset.rendered).toBe("true"), {
    timeout: 10000,
  });

  const timeline = element.querySelector<HTMLInputElement>(
    'input[type="range"]',
  );
  assert(timeline);
  timeline.value = "120";
  timeline.dispatchEvent(new Event("input", { bubbles: true }));
  for (const [label, burn] of [
    ["B1", "course"],
    ["B2", "turn"],
    ["B3", "weave"],
  ]) {
    const option = element.querySelector<HTMLInputElement>(
      `input[value="${label}"]`,
    );
    assert(option);
    assert(option.parentElement);
    await userEvent.click(option.parentElement);
    await vi.waitFor(
      () => {
        expect(scene.dataset.drawnTick).toBe("120");
        expect(scene.dataset.drawnBurn).toBe(burn);
      },
      { timeout: 10000 },
    );
  }
  const play = element.querySelector<HTMLButtonElement>('[aria-label="Play"]');
  assert(play);
  await userEvent.click(play);
  await vi.waitFor(() =>
    expect(Number(scene.dataset.tick)).toBeGreaterThan(120),
  );
  element.style.display = "none";
  await new Promise((resolve) => setTimeout(resolve, 200));
  const hiddenTick = scene.dataset.tick;
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(scene.dataset.tick).toBe(hiddenTick);
  element.style.display = "block";
  await vi.waitFor(() =>
    expect(Number(scene.dataset.tick)).toBeGreaterThan(Number(hiddenTick)),
  );
});
