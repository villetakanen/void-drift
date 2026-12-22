import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import "../styles.css";
import "../styles/flight.css";
import { flushSync, mount, unmount } from "svelte";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { settings } from "../lib/stores/settings";
import { shipSetup, shipSetupStatus } from "../lib/stores/ship-setup";
import Settings from "./Settings.svelte";
import ShipBuilder from "./ShipBuilder.svelte";

const key = "void-drift:settings";
const original = localStorage.getItem(key);
const savedSetup = structuredClone(shipSetup.get());
const savedStatus = structuredClone(shipSetupStatus.get());
const storageKeys = ["void-drift-builds-v3", "void-drift:experimental"];
const savedStorage = storageKeys.map((name) => localStorage.getItem(name));
let host: HTMLDivElement;
let screen: ReturnType<typeof mount> | undefined;
afterEach(async () => {
  if (screen) await unmount(screen);
  screen = undefined;
  host?.remove();
  if (original === null) localStorage.removeItem(key);
  else localStorage.setItem(key, original);
  window.dispatchEvent(new Event("pageshow"));
  vi.restoreAllMocks();
  storageKeys.forEach((name, index) => {
    const value = savedStorage[index];
    if (value == null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  });
  shipSetup.set(savedSetup);
  shipSetupStatus.set(savedStatus);
  await page.viewport(1280, 720);
});
function start(component: typeof Settings) {
  host = document.createElement("div");
  document.body.append(host);
  screen = mount(component, { target: host });
  flushSync();
}

test("keyboard and click activation save a described setting once and restore it", async () => {
  await page.viewport(1366, 1024);
  localStorage.removeItem(key);
  start(Settings);
  const label = [...host.querySelectorAll("label")].find(
    (item) => item.textContent?.trim() === "Speed camera",
  );
  const input = label?.control;
  if (!(input instanceof HTMLInputElement))
    throw new Error("Missing Speed camera");
  expect(
    document.getElementById(input.getAttribute("aria-describedby") ?? "")
      ?.textContent,
  ).toContain("Zooms by speed");
  const writes = vi.spyOn(Storage.prototype, "setItem");
  input.focus();
  await userEvent.keyboard(" ");
  expect(input.checked).toBe(true);
  expect(writes).toHaveBeenCalledTimes(1);
  const saved = localStorage.getItem(key);
  settings.set({ ...settings.get(), speedCamera: false });
  if (saved === null) throw new Error("Setting was not saved");
  localStorage.setItem(key, saved);
  window.dispatchEvent(
    new PageTransitionEvent("pageshow", { persisted: true }),
  );
  flushSync();
  expect(input.checked).toBe(true);
  writes.mockClear();
  input.click();
  flushSync();
  expect(input.checked).toBe(false);
  expect(writes).toHaveBeenCalledTimes(1);
});

test("hangar preview preserves the selected mount and fitting", async () => {
  await page.viewport(1366, 1024);
  start(ShipBuilder);
  const mountButton = host.querySelector<HTMLButtonElement>(
    '.mount:not([disabled]):not([aria-pressed="true"])',
  );
  if (!mountButton) throw new Error("Missing mount");
  mountButton.click();
  flushSync();
  const name = mountButton.getAttribute("aria-label");
  const selected = host.querySelector<HTMLElement>(".parts h2")?.textContent;
  const view = host.querySelector<HTMLInputElement>(
    'input[type="radio"][value="View"]',
  );
  const plan = host.querySelector<HTMLInputElement>(
    'input[type="radio"][value="Plan"]',
  );
  if (!view || !plan) throw new Error("Missing preview modes");
  const builds = structuredClone(shipSetup.get().builds);
  view.click();
  flushSync();
  expect(view.checked).toBe(true);
  expect(shipSetup.get().builds).toEqual(builds);
  plan.click();
  flushSync();
  expect(plan.checked).toBe(true);
  expect(shipSetup.get().builds).toEqual(builds);
  expect(
    host
      .querySelector('.mount[aria-pressed="true"]')
      ?.getAttribute("aria-label"),
  ).toBe(name);
  expect(host.querySelector(".parts h2")?.textContent).toBe(selected);
});

test("manual chassis tabs move focus without changing the fitting until activation", async () => {
  await page.viewport(1366, 1024);
  start(ShipBuilder);
  const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const selected = tabs.find(
    (tab) => tab.getAttribute("aria-selected") === "true",
  );
  if (!selected || tabs.length < 2) throw new Error("Missing chassis tabs");
  const before = structuredClone(shipSetup.get().builds);
  selected.focus();
  await userEvent.keyboard("{ArrowRight}");
  let focused = document.activeElement as HTMLButtonElement;
  expect(focused).not.toBe(selected);
  expect(selected.getAttribute("aria-selected")).toBe("true");
  expect(shipSetup.get().builds).toEqual(before);
  for (
    let i = 1;
    i < tabs.length && focused.getAttribute("aria-disabled") === "true";
    i++
  ) {
    await userEvent.keyboard("{ArrowRight}");
    focused = document.activeElement as HTMLButtonElement;
  }
  expect(focused).not.toBe(selected);
  await userEvent.keyboard("{Enter}");
  flushSync();
  expect(focused.getAttribute("aria-selected")).toBe("true");
  expect(shipSetup.get().builds.activeChassis).not.toBe(before.activeChassis);
  const unavailable = tabs.find(
    (tab) => tab.getAttribute("aria-disabled") === "true",
  );
  if (!unavailable) throw new Error("Missing unavailable chassis");
  for (
    let i = 0;
    i < tabs.length && document.activeElement !== unavailable;
    i++
  ) {
    await userEvent.keyboard("{ArrowRight}");
  }
  expect(document.activeElement).toBe(unavailable);
  const current = structuredClone(shipSetup.get().builds);
  await userEvent.keyboard("{Enter}");
  flushSync();
  expect(shipSetup.get().builds).toEqual(current);
});
