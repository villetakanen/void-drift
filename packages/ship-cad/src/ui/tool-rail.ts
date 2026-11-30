import type { ToolRailItem } from "@void-drift/design-system/tool-rail";

export function isEditableShortcutTarget(target: EventTarget | null): boolean {
  let element = target as
    | (EventTarget & {
        tagName?: string;
        type?: string;
        isContentEditable?: boolean;
        parentElement?: unknown;
      })
    | null;
  while (element) {
    if (element.isContentEditable) return true;
    const tag = element.tagName?.toLowerCase();
    if (tag === "input")
      return !["range", "button", "checkbox", "radio"].includes(
        element.type?.toLowerCase() ?? "text",
      );
    if (tag === "textarea" || tag === "select") return true;
    element = element.parentElement as typeof element;
  }
  return false;
}

export function matchToolRailShortcut<T extends string>(
  items: readonly ToolRailItem<T>[],
  key: string,
  modifiers: {
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    repeat: boolean;
  },
): T | null {
  if (
    modifiers.ctrlKey ||
    modifiers.metaKey ||
    modifiers.altKey ||
    modifiers.repeat ||
    key.length !== 1
  )
    return null;
  return (
    items.find(
      (item) =>
        !item.disabled &&
        item.shortcut?.length === 1 &&
        item.shortcut.toLowerCase() === key.toLowerCase(),
    )?.id ?? null
  );
}
