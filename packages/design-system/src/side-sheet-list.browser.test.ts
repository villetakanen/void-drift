import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import SideSheetList from "@void-drift/design-system/SideSheetList.svelte";
import { type ComponentProps, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { assert, expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

type ListProps = ComponentProps<typeof SideSheetList>;
type Inputs = Pick<ListProps, "entries" | "selectedIds" | "entryId">;

const entries = [
  { id: "a", label: "Alpha" },
  { id: "x", label: "Unavailable", disabled: true },
  { id: "b", label: "Bravo", trailing: "Ready" },
  { id: "c", label: "Charlie" },
];

function mountList(
  { onTestFinished }: TestContext,
  initial: Partial<Inputs> = {},
) {
  const host = document.createElement("section");
  host.innerHTML =
    '<header><h2 id="ships-title">Ships</h2><button>Edit</button><button>Add</button></header><div></div><button>Close</button>';
  document.body.append(host);
  const store = writable<Inputs>({
    entries,
    selectedIds: ["a"],
    entryId: undefined,
    ...initial,
  });
  const state = fromStore(store);
  const onactivate = vi.fn<(id: string) => void>();
  const onrename = vi.fn<(id: string, text: string) => void>();
  const target = host.querySelector("div");
  assert(target);
  const component = mount(SideSheetList, {
    target,
    props: {
      labelledby: "ships-title",
      get entries() {
        return state.current.entries;
      },
      get selectedIds() {
        return state.current.selectedIds;
      },
      get entryId() {
        return state.current.entryId;
      },
      onactivate,
      onrename: initial.entries ? onrename : undefined,
    },
  });
  flushSync();
  let teardown: Promise<void> | undefined;
  const destroy = () => (teardown ??= unmount(component));
  onTestFinished(async () => {
    await destroy();
    host.remove();
  });
  const list = page.getByRole("listbox", { name: "Ships" });
  return {
    destroy,
    onactivate,
    onrename,
    row: (name: string) => list.getByRole("option", { name, exact: true }),
    update(inputs: Partial<Inputs>) {
      flushSync(() => store.update((previous) => ({ ...previous, ...inputs })));
    },
  };
}

const key = (name: string) => userEvent.keyboard(`{${name}}`);
const button = (name: string) => page.getByRole("button", { name });

function mountRenameList(context: TestContext, selectedIds = ["a"]) {
  return mountList(context, {
    selectedIds,
    entryId: "b",
    entries: [
      entries[0],
      { ...entries[1], editable: true },
      {
        ...entries[2],
        label: "2. Bravo",
        editable: true,
        editableName: "Bravo",
      },
      { ...entries[3], editable: true },
    ],
  });
}

test("F2 edits the name and Enter reports the stable ID once", async (context) => {
  const { row, onrename, onactivate } = mountRenameList(context);
  const bravo = row("2. Bravo");
  await button("Add").click();
  await key("Tab");
  await expect.element(bravo).toHaveFocus();
  await expect.element(button("Rename 2. Bravo")).toBeVisible();
  await key("F2");
  const field = page.getByRole("textbox", { name: "Rename 2. Bravo" });
  await expect.element(field).toHaveFocus();
  const input = field.element() as HTMLInputElement;
  expect([input.value, input.selectionStart, input.selectionEnd]).toEqual([
    "Bravo",
    0,
    5,
  ]);
  await expect.element(page.getByText("Ready")).toBeVisible();
  await userEvent.keyboard("  Hull  {Enter}");
  expect(onrename.mock.calls).toEqual([["b", "  Hull  "]]);
  expect(onactivate).not.toHaveBeenCalled();
  await expect.element(bravo).toHaveFocus();
  await expect.element(bravo).toHaveAttribute("aria-selected", "false");
  await expect.element(row("Alpha")).toHaveAttribute("aria-selected", "true");
  await key("Tab");
  await expect.element(button("Close")).toHaveFocus();
});

test("Clicking the pencil edits a selected row and Escape restores its label", async (context) => {
  const { row, onrename, onactivate } = mountRenameList(context, ["b", "c"]);
  const charlie = row("Charlie");
  await charlie.hover();
  await button("Rename Charlie").click();
  const field = page.getByRole("textbox", { name: "Rename Charlie" });
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveValue("Charlie");
  await expect.element(charlie).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("Fin{Escape}");
  await expect.element(charlie).toHaveFocus();
  await expect.element(charlie.getByText("Charlie")).toBeVisible();
  expect(onrename).not.toHaveBeenCalled();
  expect(onactivate).not.toHaveBeenCalled();
});

test.for([
  ["{Tab}", "Close"],
  ["{Shift>}{Tab}{/Shift}", "Add"],
])("%s submits once and moves to %s", async ([keys, destination], context) => {
  const { onrename, onactivate } = mountRenameList(context);
  await button("Add").click();
  await key("Tab");
  await key("F2");
  await userEvent.keyboard(`Hull${keys}`);
  await expect.element(button(destination)).toHaveFocus();
  expect(onrename.mock.calls).toEqual([["b", "Hull"]]);
  expect(onactivate).not.toHaveBeenCalled();
});

test("Clicking another label submits once and activates the clicked row once", async (context) => {
  const { row, onrename, onactivate } = mountRenameList(context);
  await button("Add").click();
  await key("Tab");
  await key("F2");
  await userEvent.keyboard("Hull");
  await row("Alpha").getByText("Alpha").click();
  await expect.element(row("Alpha")).toHaveFocus();
  expect(onrename.mock.calls).toEqual([["b", "Hull"]]);
  expect(onactivate.mock.calls).toEqual([["a"]]);
  await key("F2");
  await expect.element(page.getByRole("textbox")).not.toBeInTheDocument();
  await row("Unavailable").hover();
  await expect.element(button("Rename Unavailable")).not.toBeInTheDocument();
});

test("Tab and arrows browse available rows; Enter leaves selection to the host", async (context) => {
  const { row, onactivate, update } = mountList(context);
  const alpha = row("Alpha");
  const bravo = row("Bravo");
  await button("Edit").click();
  await key("Tab");
  await expect.element(button("Add")).toHaveFocus();
  await key("Tab");
  await expect.element(alpha).toHaveFocus();
  await key("ArrowUp");
  await expect.element(alpha).toHaveFocus();
  await key("ArrowDown");
  await expect.element(bravo).toHaveFocus();
  expect(onactivate).not.toHaveBeenCalled();
  await key("Enter");
  expect(onactivate.mock.calls).toEqual([["b"]]);
  await expect.element(alpha).toHaveAttribute("aria-selected", "true");
  await expect.element(bravo).toHaveAttribute("aria-selected", "false");
  update({ selectedIds: ["b"] });
  await expect.element(bravo).toHaveFocus();
  await expect.element(alpha).toHaveAttribute("aria-selected", "false");
  await expect.element(bravo).toHaveAttribute("aria-selected", "true");
  await key("ArrowDown");
  await key("ArrowDown");
  await expect.element(row("Charlie")).toHaveFocus();
  await key("ArrowUp");
  await expect.element(bravo).toHaveFocus();
  await key("ArrowUp");
  await expect.element(alpha).toHaveFocus();
  await key("Tab");
  await expect.element(button("Close")).toHaveFocus();
});

test("Hover and keyboard focus coexist with both selected markers", async (context) => {
  const { row, onactivate } = mountList(context, { selectedIds: ["a", "b"] });
  const alpha = row("Alpha");
  const bravo = row("Bravo");
  const unavailable = row("Unavailable");
  await button("Add").click();
  await key("Tab");
  const selectedStyle = getComputedStyle(bravo.element());
  const fill = selectedStyle.backgroundColor;
  const edge = selectedStyle.boxShadow;
  expect(fill).not.toBe(
    getComputedStyle(row("Charlie").element()).backgroundColor,
  );
  expect(edge).not.toBe("none");
  const plainImage = selectedStyle.backgroundImage;
  await bravo.hover();
  await expect.element(bravo.getByText("Ready")).toBeVisible();
  expect(alpha.element().matches(":focus-visible")).toBe(true);
  expect(getComputedStyle(alpha.element()).outlineStyle).not.toBe("none");
  expect(getComputedStyle(alpha.element()).backgroundColor).toBe(fill);
  expect(getComputedStyle(alpha.element()).boxShadow).toBe(edge);
  expect(selectedStyle.backgroundImage).not.toBe(plainImage);
  expect(selectedStyle.backgroundColor).toBe(fill);
  expect(selectedStyle.boxShadow).toBe(edge);
  await bravo.getByText("Ready").click();
  await expect.element(unavailable).toBeDisabled();
  await unavailable.click({ force: true });
  expect(onactivate.mock.calls).toEqual([["b"]]);
  expect(selectedStyle.backgroundImage).toBe(plainImage);
  await expect.element(alpha).toHaveAttribute("aria-selected", "true");
  await expect.element(bravo).toHaveAttribute("aria-selected", "true");
});

test("Tab entry prioritizes the host ID, last focus, selection and first available row", async (context) => {
  const { row, update } = mountList(context, {
    selectedIds: ["b"],
    entryId: "x",
  });
  await button("Add").click();
  await key("Tab");
  await expect.element(row("Bravo")).toHaveFocus();
  update({ entryId: "a", entries: [...entries].reverse() });
  await expect.element(row("Bravo")).toHaveFocus();
  await key("Tab");
  await expect.element(button("Close")).toHaveFocus();
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(row("Alpha")).toHaveFocus();
  await key("Tab");
  update({ entryId: "missing", selectedIds: ["c"] });
  await expect.element(button("Close")).toHaveFocus();
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(row("Alpha")).toHaveFocus();
  await key("Tab");
  update({ entries: entries.slice(1), selectedIds: ["x"] });
  await expect.element(button("Close")).toHaveFocus();
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(row("Bravo")).toHaveFocus();
});

test("Removing and disabling focused rows repairs focus until no row is available", async (context) => {
  const { row, update } = mountList(context, {
    entryId: "a",
    selectedIds: ["x", "c"],
  });
  await button("Add").click();
  await key("Tab");
  await expect.element(row("Alpha")).toHaveFocus();
  update({ entries: entries.slice(1) });
  await expect.element(row("Charlie")).toHaveFocus();
  update({
    entries: entries
      .slice(1)
      .map((entry) =>
        entry.id === "c" ? { ...entry, disabled: true } : entry,
      ),
  });
  await expect.element(row("Bravo")).toHaveFocus();
  update({ entries: entries.map((entry) => ({ ...entry, disabled: true })) });
  await button("Add").click();
  await key("Tab");
  await expect.element(button("Close")).toHaveFocus();
  update({ entries });
  await expect.element(button("Close")).toHaveFocus();
});

test("Focus repair follows the available selection across successive updates", async (context) => {
  const { row, update } = mountList(context, {
    entryId: "a",
    selectedIds: ["c"],
  });
  await button("Add").click();
  await key("Tab");
  await expect.element(row("Alpha")).toHaveFocus();
  const remaining = entries.slice(1);
  update({ entries: remaining });
  update({
    entries: remaining.map((entry) =>
      entry.id === "c" ? { ...entry, disabled: true } : entry,
    ),
  });
  await expect.element(row("Bravo")).toHaveFocus();
});

test("Unmounting during focus repair leaves document focus alone", async (context) => {
  const { destroy, row, update } = mountList(context);
  await button("Add").click();
  await key("Tab");
  await expect.element(row("Alpha")).toHaveFocus();
  const errors: unknown[] = [];
  const onRejection = (event: PromiseRejectionEvent) =>
    errors.push(event.reason);
  const onFocus = vi.fn();
  window.addEventListener("unhandledrejection", onRejection);
  document.addEventListener("focusin", onFocus);
  try {
    update({ entries: entries.slice(1) });
    await destroy();
    // Let pending microtasks and Chromium's rejection reporting finish.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    expect(errors).toEqual([]);
    expect(onFocus).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);
  } finally {
    document.removeEventListener("focusin", onFocus);
    window.removeEventListener("unhandledrejection", onRejection);
  }
});
