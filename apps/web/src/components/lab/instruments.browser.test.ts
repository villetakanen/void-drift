import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { FxPass, FxSurface } from "@void-drift/core";
import { FLIGHT_PASSES, FlightFx, Simulation } from "@void-drift/mode-a";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { drawGameField, PRACTICE_BACKGROUND } from "../../lib/game-field";
import { profiles } from "../studies/twin-light-laser/contact";
import FxInstrument from "../studies/twin-light-laser/FxInstrument.svelte";
import { impact, recipes } from "../studies/twin-light-laser/impact";
import { ionCannon, ionFlash } from "../studies/twin-light-laser/ion";
import { laser } from "../studies/twin-light-laser/laser";
import RayInstrument from "../studies/twin-light-laser/RayInstrument.svelte";
import { ray } from "../studies/twin-light-laser/ray";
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

test("ion volleys stamp only into the flight layers regardless of droplet count", ({
  onTestFinished,
}) => {
  const fx = document.createElement("canvas").getContext("2d");
  const live = document.createElement("canvas").getContext("2d");
  assert(fx && live);
  const pass = new FxPass();
  const draws = vi.spyOn(CanvasRenderingContext2D.prototype, "drawImage");
  onTestFinished(() => draws.mockRestore());
  for (const recipe of Object.values(recipes)) {
    const counts = [0, 20].map((beads) => {
      const experiment = impact({ ...recipe, beads }, "Volley", 3, 25, 0);
      const samples = [];
      for (let tick = 67; tick <= 145; tick++) {
        draws.mockClear();
        pass.begin(fx);
        experiment.emit(fx, pass, tick, 120, 20, 75);
        pass.end(fx);
        expect(draws.mock.calls.length).toBe(
          pass.budget.essential + pass.budget.decoration,
        );
        live.save();
        experiment.light(live, tick, 120);
        live.restore();
        expect(
          draws.mock.contexts.every((ctx) => ctx === fx || ctx === live),
        ).toBe(true);
        samples.push(draws.mock.calls.length);
      }
      return samples;
    });
    expect(counts[0]).toEqual(counts[1]);
  }
});

test("ion responses leave their history in the shared surface after emission stops", () => {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  assert(ctx);
  const frames = new Set<string>();
  for (const recipe of Object.values(recipes)) {
    for (const sequence of ["Single", "Volley"]) {
      const experiment = impact(recipe, sequence, 3, 25, 35);
      const surface = new FxSurface();
      const last = sequence === "Single" ? 90 : 110;
      let dark = "";
      let residual = "";
      for (let tick = 0; tick <= 180; tick++) {
        ctx.clearRect(0, 0, 480, 320);
        surface.draw(ctx, tick / 60, (dest, pass) =>
          experiment.emit(dest, pass, tick, 120, 40, 160),
        );
        if (tick === 0) dark = canvas.toDataURL();
        if (tick === last + 21) {
          expect(
            surface.pass.budget.essential + surface.pass.budget.decoration,
          ).toBe(0);
          residual = canvas.toDataURL();
          expect(residual === dark).toBe(false);
        }
        if (tick === 180) expect(canvas.toDataURL() === residual).toBe(false);
        ctx.save();
        ctx.translate(40, 160);
        experiment.light(ctx, tick, 120);
        ctx.restore();
        if (tick === 94) frames.add(canvas.toDataURL());
      }
    }
  }
  expect(frames.size).toBe(Object.keys(recipes).length * 2);
});

test("the full ray lights immediately and its peak travels through accumulated FX and live light", () => {
  const ctx = document.createElement("canvas").getContext("2d");
  assert(ctx);
  const current = ray(1, 1, false);
  const live = vi.spyOn(ctx, "drawImage");
  try {
    for (const n of [1, 2, 3, 4, 5]) {
      const shot = ray(n, 6 - n, true);
      const surface = new FxSurface();
      const centres = Array.from({ length: n }, (_, i) =>
        Math.floor(((i + 0.5) * 120) / n),
      );
      for (let age = 0; age < n; age++) {
        ctx.clearRect(0, 0, 300, 150);
        surface.draw(ctx, (90 + age) / 60, (target, pass) =>
          shot.emit(target, pass, 90 + age, 120, 0, 75),
        );
        const values = centres.map(
          (x) => ctx.getImageData(x, 75, 1, 1).data[2],
        );
        expect(
          Math.min(...values),
          JSON.stringify({ age, values }),
        ).toBeGreaterThan(0);
        expect(
          values.indexOf(Math.max(...values)),
          JSON.stringify(values),
        ).toBe(age);
        expect(ctx.getImageData(120, 75, 1, 1).data[2]).toBe(0);
      }
      const end = centres[n - 1];
      const peak = ctx.getImageData(end, 75, 1, 1).data[2];
      ctx.clearRect(0, 0, 300, 150);
      surface.draw(ctx, (89 + n + 6) / 60, (target, pass) =>
        shot.emit(target, pass, 89 + n + 6, 120, 0, 75),
      );
      const afterglow = ctx.getImageData(end, 75, 1, 1).data[2];
      expect(afterglow).toBeGreaterThan(0);
      expect(afterglow).toBeLessThan(peak);

      const longFlash = ray(n, 5, true);
      for (let age = 0; age < 5; age++) {
        ctx.clearRect(0, 0, 300, 150);
        ctx.save();
        ctx.translate(0, 75);
        longFlash.light(ctx, 90 + age, 120);
        ctx.restore();
        const values = centres.map(
          (x) => ctx.getImageData(x, 75, 1, 1).data[3],
        );
        expect(
          Math.min(...values),
          JSON.stringify({ age, values }),
        ).toBeGreaterThan(0);
        expect(values.indexOf(Math.max(...values))).toBe(Math.min(age, n - 1));
      }
      for (let tick = 0; tick <= 180; tick++) {
        live.mockClear();
        shot.light(ctx, tick, 120);
        const age = (tick + 10) % 20;
        expect(shot.sampleFx?.(tick)).toBe(age < n);
        expect(current.sampleFx?.(tick)).toBe(age < 5);
        const on = age < 6 - n;
        expect(live).toHaveBeenCalledTimes(on ? 1 : 0);
        if (on) expect(live.mock.calls[0].at(-2)).toBe(120);
      }
    }
  } finally {
    live.mockRestore();
  }
});

test("contact lights both layers on arrival and leaves only FX history", () => {
  const ctx = document.createElement("canvas").getContext("2d");
  assert(ctx);
  const frames = new Set<string>();
  for (const profile of profiles) {
    const shot = ray(3, 1, true, {
      profile,
      radius: 10,
      strength: 100,
      ticks: 2,
    });
    const surface = new FxSurface();
    for (const tick of [91, 92, 93, 94, 96, 100]) {
      const active = profile !== "Off" && tick >= 92;
      surface.draw(ctx, tick / 60, (target, pass) =>
        shot.emit(target, pass, tick, 120, 0, 40),
      );
      // Sample clear of the blue line, including the first tick after extinction.
      expect(ctx.getImageData(120, 42, 1, 1).data[2] > 0).toBe(active);
      expect(shot.sampleFx?.(tick)).toBe(
        tick <= 92 || (active && tick < (profile === "Blue flash" ? 96 : 94)),
      );
      ctx.clearRect(0, 0, 300, 150);
      ctx.save();
      ctx.translate(0, 40);
      shot.light(ctx, tick, 120);
      ctx.restore();
      expect(ctx.getImageData(120, 40, 1, 1).data[3] > 0).toBe(
        active && tick < (profile === "Blue flash" ? 100 : 94),
      );
      if (tick === 92) frames.add(ctx.canvas.toDataURL());
    }
    const draw = vi.spyOn(ctx, "drawImage");
    shot.light(ctx, 92, 301);
    const pass = new FxPass();
    pass.begin(ctx);
    shot.emit(ctx, pass, 93, 301, 0, 40);
    pass.end(ctx);
    expect(draw).not.toHaveBeenCalled();
    draw.mockRestore();
  }
  expect(frames.size).toBe(5);
});

test("delaying the gas keeps the fan on contact and isolates each layer from the ray", () => {
  const ctx = document.createElement("canvas").getContext("2d");
  assert(ctx);
  const pass = new FxPass();
  const options = {
    profile: "Open channel",
    radius: 30,
    strength: 100,
    ticks: 2,
  };
  const delayed = ray(3, 3, true, { ...options, gasDelay: 3 });
  const simultaneous = ray(3, 3, true, options);
  const bare = ray(3, 3, true);
  for (const fx of [false, true]) {
    const isolated = ray(3, 3, true, {
      ...options,
      gasDelay: 3,
      layers: fx ? "FX" : "LFX",
    });
    const hidden = ray(3, 3, true, {
      ...options,
      gasDelay: 3,
      layers: fx ? "LFX" : "FX",
    });
    function sample(shot: ReturnType<typeof ray>, tick: number) {
      assert(ctx);
      ctx.clearRect(0, 0, 300, 150);
      if (fx) {
        pass.begin(ctx);
        shot.emit(ctx, pass, tick, 120, 0, 75);
        pass.end(ctx);
      } else {
        ctx.save();
        ctx.translate(0, 75);
        shot.light(ctx, tick, 120);
        ctx.restore();
      }
      return ctx.canvas.toDataURL();
    }
    for (const tick of [91, 92, 93, 94, 95, 96, 97]) {
      const reference = sample(bare, tick);
      const full = sample(delayed, tick);
      expect(full !== reference).toBe([92, 93, 95, 96].includes(tick));
      expect(sample(simultaneous, tick) !== reference).toBe(
        tick === 92 || tick === 93,
      );
      if (tick === 92) expect(full === sample(simultaneous, tick)).toBe(false);
      expect(sample(isolated, tick) === full).toBe(true);
      expect(sample(hidden, tick) === reference).toBe(true);
    }
  }
});

test("playback and seek give each ray the same exposure through the delayed flare", () => {
  const canvas = () => document.createElement("canvas");
  const layers = { world: canvas(), fx: canvas(), lfx: canvas() };
  const shot = ray(3, 3, true, {
    profile: "Open channel",
    radius: 30,
    strength: 100,
    ticks: 4,
    gasDelay: 2,
  });
  const scene = stage(layers, shot, 1280, 720, 4, 120);
  assert(scene);
  const exposures: number[] = [];
  const emit = shot.emit;
  shot.emit = (ctx, pass, tick, ...args) => {
    if (shot.sampleFx?.(tick)) exposures.push(pass.opacity);
    emit(ctx, pass, tick, ...args);
  };
  scene.draw(7, false);
  scene.draw(18, true, 180);
  const playing = exposures.splice(0);
  expect(playing).toHaveLength(8);
  scene.draw(18, false);
  expect(exposures).toHaveLength(0);
  scene.draw(7, false);
  scene.draw(18, false);
  expect(exposures).toEqual(playing);
  scene.draw(179, true, 180);
  scene.draw(18, true, 180);
  expect(exposures).toHaveLength(10 * 8);
});

test("contact opens above the folded ray settings and can be switched off", async ({
  onTestFinished,
}) => {
  const element = host();
  const component = mount(RayInstrument, { target: element });
  onTestFinished(async () => {
    await unmount(component);
    element.remove();
  });
  flushSync();
  const info = element.querySelector("code");
  expect(info?.textContent).toBe(
    "Open channel 38°/30u/100%/4t Sweep:3t/3t t=92",
  );
  expect(element.textContent).not.toMatch(
    /Armour response|Droplets|Volley|Laser|Hull heat/,
  );
  const show = [...element.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "Show contact",
  );
  assert(show);
  show.click();
  flushSync();
  expect(element.querySelector('button[aria-label="Play"]')).toBeTruthy();
  expect(
    element.querySelector<HTMLInputElement>('input[max="180"]')?.value,
  ).toBe("92");
  const delay = element.querySelector<HTMLInputElement>(
    'input[min="0"][max="5"]',
  );
  const contactFx =
    element.querySelector<HTMLInputElement>('input[value="FX"]');
  assert(delay && contactFx?.parentElement);
  delay.value = "2";
  delay.dispatchEvent(new Event("input", { bubbles: true }));
  await userEvent.click(contactFx.parentElement);
  expect(info?.textContent).toContain("gas=+2t contact=FX");
  const folded = element.querySelector("details");
  assert(folded && !folded.open);
  const select = element.querySelector("select");
  assert(select);
  expect([...select.options].map((option) => option.value)).toEqual(profiles);
  for (const profile of profiles) {
    select.value = profile;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    flushSync();
    expect(info?.textContent).toContain(profile);
    expect(
      element.querySelector<HTMLInputElement>('input[max="180"]')?.value,
    ).toBe("92");
  }
  select.value = "Off";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  flushSync();
  expect(info?.textContent).toBe("Off Sweep:3t/3t t=92");
  folded.open = true;
  const travel = folded.querySelector<HTMLInputElement>(
    'input[type=range][max="5"]',
  );
  assert(travel);
  travel.value = "1";
  travel.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  expect(info?.textContent).toBe("Off Sweep:1t/3t t=92");
  const current = element.querySelector<HTMLInputElement>(
    'input[value="Current"]',
  );
  assert(current?.parentElement);
  await userEvent.click(current.parentElement);
  expect(info?.textContent).toBe("Off Current:5t/5t t=92");
  const distance = element.querySelector<HTMLInputElement>(
    'input[type=range][max="400"]',
  );
  const fx = element.querySelectorAll<HTMLInputElement>(
    "input[type=checkbox]",
  )[2];
  assert(distance && fx);
  distance.value = "200";
  distance.dispatchEvent(new Event("input", { bubbles: true }));
  fx.click();
  flushSync();
  expect(info?.textContent).toBe("Off Current:5t/5t t=92 d=200u -fx");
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
  const settings = element.querySelector("summary");
  assert(settings);
  await userEvent.click(settings);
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
    expect(element.querySelector("code")?.textContent).toContain("d=120u"),
  );
  distance.value = "200";
  distance.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  expect(element.querySelector("code")?.textContent).toContain("d=200u");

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
  const write = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue(undefined);
  onTestFinished(() => write.mockRestore());
  const copy = element.querySelector<HTMLButtonElement>(
    'button[aria-label="Copy settings"]',
  );
  const single = element.querySelector<HTMLInputElement>(
    'input[value="Single"]',
  );
  assert(copy && single?.parentElement);
  expect(copy.closest("aside")).toBeNull();
  await userEvent.click(single.parentElement);
  const text = element.querySelector("code")?.textContent;
  expect(text).toBe(
    "Ion/Spray t=90 z=Fit rate=1× paused d=200u layers=sky+world+fx hit=+0t range=300u Single flight=3t plate=0° drift=35u/s fan=36° w=49° reach=58u grit=90% drops=9 dust=32% veil=0% gas=80% delay=3t arc=0% heat=8t emit=68%",
  );
  await userEvent.click(copy);
  expect(write).toHaveBeenCalledWith(text);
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

test("opening the channel clears light from the incoming ray", () => {
  const ctx = document.createElement("canvas").getContext("2d");
  function centre(opening: number) {
    assert(ctx);
    const shot = ray(3, 1, true, {
      profile: "Open channel",
      opening,
      radius: 30,
      strength: 100,
      ticks: 4,
    });
    ctx.clearRect(0, 0, 300, 150);
    ctx.save();
    ctx.translate(0, 40);
    shot.light(ctx, 92, 120);
    ctx.restore();
    return ctx.getImageData(108, 40, 1, 1).data[3];
  }
  expect(centre(0)).toBeGreaterThan(centre(55));
});
