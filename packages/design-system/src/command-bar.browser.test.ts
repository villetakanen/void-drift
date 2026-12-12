import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import CommandBar from "@void-drift/design-system/CommandBar.svelte";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { assert, expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

function mountBar({ onTestFinished }: TestContext, initialAvailable = ["Add"]) {
  const host = document.createElement("section");
  const editor = document.createElement("button");
  editor.textContent = "Editor";
  const target = document.createElement("div");
  host.append(editor, target, document.createElement("ul"));
  document.body.append(host);

  const available = writable(initialAvailable);
  const state = fromStore(available);
  const activate = vi.fn<(name: string) => void>();
  const component = mount(CommandBar, {
    target,
    props: {
      label: "List commands",
      get commands() {
        return ["Add", "Rename", "Remove"].map((label) => ({
          id: label.toLowerCase(),
          label,
          available: state.current.includes(label),
          onActivate: () => activate(label),
        }));
      },
      icon: createRawSnippet<[string]>(() => ({
        render: () =>
          '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/></svg>',
      })),
    },
  });
  flushSync();
  onTestFinished(async () => {
    await unmount(component);
    host.remove();
  });
  return { host, activate, available, editor };
}

const group = () => page.getByRole("group", { name: "List commands" });
const button = (name: string) => group().getByRole("button", { name });
const hint = (name: string) => group().getByText(name, { exact: true });

test("Add works above an empty list and skips the unavailable commands on Tab", async (context) => {
  const { activate, editor } = mountBar(context);
  const add = button("Add");
  const rect = add.element().getBoundingClientRect();
  const svg = add.element().querySelector("svg");
  assert(svg);
  const icon = svg.getBoundingClientRect();
  expect([rect.width, rect.height, icon.width, icon.height]).toEqual([
    24, 24, 16, 16,
  ]);
  expect([icon.x - rect.x, icon.y - rect.y]).toEqual([4, 4]);

  editor.focus();
  await userEvent.keyboard("{Tab}");
  await expect.element(add).toHaveFocus();
  await expect.element(hint("Add")).toBeVisible();
  await userEvent.keyboard("{ArrowRight}{Enter}");
  expect(activate.mock.calls).toEqual([["Add"]]);
  await expect.element(add).not.toHaveAttribute("aria-pressed");
  await userEvent.keyboard("{Tab}");
  expect(group().element().contains(document.activeElement)).toBe(false);
});

test("Escape closes competing hints and only consumes the key for a focused hint", async (context) => {
  const { host, editor, activate } = mountBar(context);
  const escaped = vi.fn();
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented) escaped();
  });
  editor.focus();
  await userEvent.keyboard("{Tab}");
  await button("Rename").hover();
  await expect.element(hint("Add")).toBeVisible();
  expect(group().element().textContent).not.toContain("Rename");
  await userEvent.keyboard("{Escape}");
  expect(group().element().textContent).not.toContain("Add");
  expect(group().element().textContent).not.toContain("Rename");
  await expect.element(button("Add")).toHaveFocus();
  expect(escaped).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  expect(escaped).toHaveBeenCalledTimes(1);

  await page.getByRole("button", { name: "Editor" }).click();
  await button("Rename").hover();
  await expect.element(hint("Rename")).toBeVisible();
  await hint("Rename").hover();
  await expect.element(hint("Rename")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  expect(group().element().textContent).not.toContain("Rename");
  expect(escaped).toHaveBeenCalledTimes(2);
  expect(activate).not.toHaveBeenCalled();
});

test("Losing availability preserves focus and prevents Space from running Rename", async (context) => {
  const { activate, available, editor } = mountBar(context, [
    "Add",
    "Rename",
    "Remove",
  ]);
  editor.focus();
  await userEvent.keyboard("{Tab}{Tab}");
  const rename = button("Rename");
  await expect.element(rename).toHaveFocus();
  flushSync(() => available.set(["Add", "Remove"]));
  await expect.element(rename).toHaveFocus();
  await userEvent.keyboard("[Space]");
  expect(activate).not.toHaveBeenCalled();
  await userEvent.keyboard("{Tab}");
  await expect.element(button("Remove")).toHaveFocus();
});
