import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { assert, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import WorkbenchTestFixture from "../test-fixtures/WorkbenchTestFixture.svelte";

test("nested panes resize, contain scrolling and preserve edits when a sheet collapses", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  host.style.cssText = "width:800px;height:400px;--side-sheet-width:200px";
  document.body.append(host);
  const component = mount(WorkbenchTestFixture, { target: host });
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  flushSync();
  const editor = host.querySelector<HTMLElement>('[aria-label="Editor"]');
  const preview = host.querySelector<HTMLElement>("[data-preview]");
  const results = host.querySelector<HTMLElement>('[aria-label="Results"]');
  const draft = host.querySelector<HTMLInputElement>('[aria-label="Draft"]');
  const sheet = host.querySelector<HTMLElement>(
    '[aria-label="Preview settings"]',
  );
  assert(editor && preview && results && draft && sheet);
  expect(editor.offsetWidth).toBe(200);
  expect(
    Math.abs(preview.offsetHeight - results.offsetHeight * 2),
  ).toBeLessThanOrEqual(2);
  const body = draft.parentElement;
  assert(body);
  expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
  body.scrollTop = body.scrollHeight;
  expect(body.scrollTop).toBeGreaterThan(0);
  expect(
    editor.querySelector("header")?.getBoundingClientRect().top,
  ).toBeLessThan(body.getBoundingClientRect().top);
  expect(
    editor.querySelector("footer")?.getBoundingClientRect().top,
  ).toBeGreaterThan(body.getBoundingClientRect().top);
  draft.value = "12.";
  const width = preview.offsetWidth;
  await userEvent.click(sheet.querySelector("button") as HTMLButtonElement);
  expect(preview.offsetWidth).toBe(width + 164);
  expect(draft.value).toBe("12.");
  host.style.width = "1000px";
  expect(editor.offsetWidth).toBe(200);
  expect(draft.value).toBe("12.");
});
