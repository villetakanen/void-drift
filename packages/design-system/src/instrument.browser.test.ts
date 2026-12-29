import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import Instrument from "@void-drift/design-system/Instrument.svelte";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { assert, expect, test } from "vitest";
import { userEvent } from "vitest/browser";

test("overlay sheet preserves activity geometry and independent controls", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  host.style.cssText = "width:1000px;height:500px;--side-sheet-width:240px";
  document.body.append(host);
  const open = fromStore(writable(true));
  const component = mount(Instrument, {
    target: host,
    props: {
      sheetTitle: "Settings",
      sheetLabel: "Instrument settings",
      get sheetOpen() {
        return open.current;
      },
      set sheetOpen(value: boolean) {
        open.current = value;
      },
      activity: createRawSnippet(() => ({
        render: () =>
          '<div data-activity style="width:100%;height:100%"></div>',
      })),
      controls: createRawSnippet(() => ({
        render: () => '<button type="button">Operate</button>',
      })),
      sheet: createRawSnippet(() => ({
        render: () => '<input aria-label="Value" value="initial">',
      })),
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const activity = host.querySelector<HTMLElement>("[data-activity]");
  const sheet = host.querySelector("aside");
  const input = host.querySelector("input");
  const control = [...host.querySelectorAll("button")].find(
    (button) => button.textContent === "Operate",
  );
  assert(activity && sheet && input && control);
  const geometry = () => {
    const { x, y, width, height } = activity.getBoundingClientRect();
    return { x, y, width, height };
  };
  const initial = geometry();
  expect(initial.width).toBe(1000);
  expect(initial.height).toBe(500);
  expect(sheet.getAttribute("aria-label")).toBe("Instrument settings");
  expect(sheet.offsetWidth).toBe(240);
  input.value = "edited";
  let operated = false;
  control.addEventListener("click", () => {
    operated = true;
  });
  await userEvent.click(control);
  expect(operated).toBe(true);
  expect(open.current).toBe(true);
  const collapse = host.querySelector<HTMLButtonElement>(
    '[aria-label="Collapse Settings"]',
  );
  assert(collapse);
  await userEvent.click(collapse);
  expect(open.current).toBe(false);
  expect(geometry()).toEqual(initial);
  expect(sheet.offsetWidth).toBe(36);
  const restore = host.querySelector<HTMLButtonElement>(
    '[aria-label="Restore Settings"]',
  );
  assert(restore);
  await userEvent.click(restore);
  expect(open.current).toBe(true);
  expect(geometry()).toEqual(initial);
  expect(input.value).toBe("edited");
});
