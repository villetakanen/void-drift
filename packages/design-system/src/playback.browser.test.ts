import Playback from "@void-drift/design-system/Playback.svelte";
import Zoom from "@void-drift/design-system/Zoom.svelte";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test } from "vitest";
import { userEvent } from "vitest/browser";

test("zoom exposes framing and magnification choices", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  document.body.append(host);
  let value = "Fit";
  const component = mount(Zoom, {
    target: host,
    props: {
      framing: "Fit",
      get value() {
        return value;
      },
      set value(next) {
        value = next;
      },
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const radio = host.querySelector<HTMLInputElement>('input[value="2×"]');
  assert(radio?.parentElement);
  await userEvent.click(radio.parentElement);
  expect(value).toBe("2×");
  expect(host.querySelector('[aria-label="Zoom"]')).not.toBeNull();
});

test("playback pauses before seeking and shows elapsed time", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const events: string[] = [];
  const component = mount(Playback, {
    target: host,
    props: {
      tick: 30,
      duration: 100,
      tickRate: 20,
      playing: true,
      onplayingchange: (playing: boolean) => events.push(`playing:${playing}`),
      onseek: (tick: number) => events.push(`seek:${tick}`),
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  expect(host.textContent).toContain("1.50 s");
  const slider = host.querySelector<HTMLInputElement>('input[type="range"]');
  assert(slider);
  slider.value = "100";
  slider.dispatchEvent(new Event("input", { bubbles: true }));
  expect(events).toEqual(["playing:false", "seek:100"]);
});
