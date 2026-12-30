import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import Instrument from "@void-drift/design-system/Instrument.svelte";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { assert, expect, test, vi } from "vitest";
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
      readout: createRawSnippet(() => ({
        render: () => "<span data-readout>Reading</span>",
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
  expect(host.querySelector('[aria-label="Copy snapshot"]')).toBeNull();
  const geometry = () => {
    const { x, y, width, height } = activity.getBoundingClientRect();
    return { x, y, width, height };
  };
  const readout = host.querySelector<HTMLElement>("[data-readout]");
  assert(readout);
  const controlsBounds = () =>
    control.parentElement?.getBoundingClientRect().toJSON();
  const initialControls = controlsBounds();
  expect(readout.getBoundingClientRect().right).toBeLessThanOrEqual(
    sheet.getBoundingClientRect().left,
  );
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
  expect(controlsBounds()).toEqual(initialControls);
  const restore = host.querySelector<HTMLButtonElement>(
    '[aria-label="Restore Settings"]',
  );
  assert(restore);
  await userEvent.click(restore);
  expect(open.current).toBe(true);
  expect(geometry()).toEqual(initial);
  expect(input.value).toBe("edited");
});

test("copies each snapshot and confirms the latest result", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  host.style.cssText = "width:1000px;height:500px";
  document.body.append(host);
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writes: string[] = [];
  const pending: Array<() => void> = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        writes.push(text);
        return new Promise<void>((resolve) => pending.push(resolve));
      },
    },
  });
  let value = "first";
  let captures = 0;
  const component = mount(Instrument, {
    target: host,
    props: {
      sheetTitle: "Settings",
      sheetLabel: "Instrument settings",
      activity: createRawSnippet(() => ({ render: () => "<div></div>" })),
      sheet: createRawSnippet(() => ({ render: () => "<div>Settings</div>" })),
      snapshot: () => {
        captures++;
        return value;
      },
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator, "clipboard");
  });
  flushSync();
  const button = host.querySelector<HTMLButtonElement>(
    '[aria-label="Copy snapshot"]',
  );
  assert(button);
  await userEvent.click(button);
  value = "second";
  await userEvent.click(button);
  expect(captures).toBe(2);
  expect(writes).toEqual(["first", "second"]);
  pending[1]?.();
  await vi.waitFor(() =>
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Copied"),
  );
  pending[0]?.();
  expect(host.querySelector("textarea")).toBeNull();
});

test("keeps the captured text available for manual copying when clipboard fails", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  host.style.cssText = "width:1000px;height:500px";
  document.body.append(host);
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.reject(new Error("denied")) },
  });
  let value = "Time: 1 s\nSpeed: 3 m/s";
  const component = mount(Instrument, {
    target: host,
    props: {
      sheetTitle: "Settings",
      sheetLabel: "Instrument settings",
      activity: createRawSnippet(() => ({ render: () => "<div></div>" })),
      sheet: createRawSnippet(() => ({ render: () => "<div>Settings</div>" })),
      snapshot: () => value,
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator, "clipboard");
  });
  flushSync();
  const button = host.querySelector<HTMLButtonElement>(
    '[aria-label="Copy snapshot"]',
  );
  assert(button);
  await userEvent.click(button);
  value = "Time: 2 s";
  await vi.waitFor(() =>
    expect(host.querySelector("textarea")?.value).toBe(
      "Time: 1 s\nSpeed: 3 m/s",
    ),
  );
  const field = host.querySelector("textarea");
  assert(field);
  expect(field.readOnly).toBe(true);
  expect(field.closest("label")?.textContent).toContain("Snapshot text");
  expect(host.querySelector('[role="status"]')?.textContent).toContain(
    "Copy failed",
  );
  field.select();
  expect(field.selectionEnd - field.selectionStart).toBe(field.value.length);
});
