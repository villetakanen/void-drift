import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import InstrumentMeasurementExample from "./InstrumentMeasurementExample.svelte";
import PlaybackExample from "./PlaybackExample.svelte";

function guide() {
  const host = document.createElement("main");
  host.style.cssText = "width: 850px; margin: 0 auto";
  document.body.append(host);
  return host;
}

function seek(host: HTMLElement, tick: number) {
  const timeline = host.querySelector<HTMLInputElement>('input[type="range"]');
  assert(timeline);
  timeline.value = String(tick);
  timeline.dispatchEvent(new Event("input", { bubbles: true }));
}

test("guide playback keeps the graph and burn row aligned when seeking", async ({
  onTestFinished,
}) => {
  const host = guide();
  const component = mount(PlaybackExample, { target: host });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const burn = host.querySelector<HTMLInputElement>(
    'input[value="With BurnRow"]',
  );
  assert(burn?.parentElement);
  await userEvent.click(burn.parentElement);
  seek(host, 30);
  await vi.waitFor(() =>
    expect(
      host.querySelector('[aria-label^="Graph at tick 30 "]'),
    ).not.toBeNull(),
  );
  expect(host.textContent).toContain("0.50 s");
});

test("measurement guide keeps seeking available beside the burn row", async ({
  onTestFinished,
}) => {
  const host = guide();
  const component = mount(InstrumentMeasurementExample, { target: host });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  seek(host, 30);
  await vi.waitFor(() => expect(host.textContent).toContain("0.50 s"));
  const timeline = host.querySelector<HTMLInputElement>('input[type="range"]');
  assert(timeline);
  expect(timeline.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    host.getBoundingClientRect().bottom,
  );
});
