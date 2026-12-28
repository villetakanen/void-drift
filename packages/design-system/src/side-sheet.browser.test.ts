import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { assert, expect, test } from "vitest";
import { userEvent } from "vitest/browser";

test("placement changes only the space reserved beside the activity", async ({
  onTestFinished,
}) => {
  const host = document.createElement("section");
  host.style.cssText =
    "display:flex;position:relative;container-type:size;width:800px;height:320px;--side-sheet-width:240px";
  const activity = document.createElement("div");
  activity.style.flex = "1";
  host.append(activity);
  document.body.append(host);
  const placement = fromStore(writable<"docked" | "overlay">("overlay"));
  const component = mount(SideSheet, {
    target: host,
    props: {
      title: "Orbit",
      label: "Orbit settings",
      get placement() {
        return placement.current;
      },
      children: createRawSnippet(() => ({
        render: () => '<input aria-label="Draft">',
      })),
    },
  });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const sheet = host.querySelector("aside");
  const input = host.querySelector("input");
  assert(sheet && input);
  expect(sheet.offsetWidth).toBe(240);
  expect(activity.offsetWidth).toBe(800);
  input.focus();
  input.value = "12.";
  flushSync(() => {
    placement.current = "docked";
  });
  expect(document.activeElement).toBe(input);
  expect(sheet.offsetWidth).toBe(240);
  expect(activity.offsetWidth).toBe(560);
  host.querySelector("button")?.focus();
  await userEvent.keyboard("{Enter}");
  expect(activity.offsetWidth).toBe(764);
  flushSync(() => {
    placement.current = "overlay";
  });
  expect(activity.offsetWidth).toBe(800);
  expect(sheet.offsetWidth).toBe(36);
  expect(document.activeElement?.getAttribute("aria-label")).toBe(
    "Restore Orbit",
  );
  await userEvent.keyboard("{Enter}");
  expect(document.activeElement?.getAttribute("aria-label")).toBe(
    "Collapse Orbit",
  );
  expect(host.querySelector("input")?.value).toBe("12.");
  expect(activity.offsetWidth).toBe(800);
});
