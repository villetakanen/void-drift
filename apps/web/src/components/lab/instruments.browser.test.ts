import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import FxInstrument from "../studies/twin-light-laser/FxInstrument.svelte";
import InstrumentSceneExample from "./InstrumentSceneExample.svelte";

function host() {
  const element = document.createElement("div");
  element.style.cssText = "width: 1280px; height: 720px";
  document.body.append(element);
  return element;
}

test("laser opens at its inspection instant and permits zoom and seek", async ({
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
  assert(zoom.parentElement);
  await userEvent.click(zoom.parentElement);
  expect(zoom.checked).toBe(true);
  expect(timeline.value).toBe("90");
  const fit = element.querySelector<HTMLInputElement>('input[value="Fit"]');
  assert(fit?.parentElement);
  await userEvent.click(fit.parentElement);
  expect(fx.toDataURL() === contact).toBe(true);
  timeline.focus();
  await userEvent.keyboard("{Home}");
  await vi.waitFor(() => expect(element.textContent).toContain("0.00 s"));
  expect(fx.toDataURL() === contact).toBe(false);
  timeline.value = "90";
  timeline.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  expect(fx.toDataURL() === contact).toBe(true);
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
