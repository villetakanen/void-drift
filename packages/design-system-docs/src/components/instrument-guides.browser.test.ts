import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import InstrumentCompositionExample from "./InstrumentCompositionExample.svelte";
import ZoomExample from "./ZoomExample.svelte";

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

test("guide examples keep their activity and controls connected", async ({
  onTestFinished,
}) => {
  const host = guide();
  const component = mount(InstrumentCompositionExample, { target: host });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  seek(host, 30);
  await vi.waitFor(() =>
    expect(
      host.querySelector('[aria-label="Marker at tick 30"]'),
    ).not.toBeNull(),
  );
  const zoom = host.querySelector<HTMLInputElement>('input[value="2×"]');
  assert(zoom?.parentElement);
  await userEvent.click(zoom.parentElement);
  expect(host.querySelector('[aria-label="Marker at tick 30"]')).not.toBeNull();
});

test("standalone zoom applies the selected magnification", async ({
  onTestFinished,
}) => {
  const host = guide();
  const component = mount(ZoomExample, { target: host });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const zoom = host.querySelector<HTMLInputElement>('input[value="2×"]');
  assert(zoom?.parentElement);
  await userEvent.click(zoom.parentElement);
  expect(host.querySelector('[aria-label="Subject at 2×"]')).not.toBeNull();
});
