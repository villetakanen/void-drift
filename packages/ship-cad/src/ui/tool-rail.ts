export interface ToolRailItem<T extends string = string> {
  id: T;
  label: string;
  shortcut?: string;
  disabled?: boolean;
}

export function resolveToolRailTabStop<T extends string>(
  items: readonly ToolRailItem<T>[],
  value: T,
): T | null {
  return (
    items.find((item) => item.id === value && !item.disabled)?.id ??
    items.find((item) => !item.disabled)?.id ??
    null
  );
}

export function stepToolRailValue<T extends string>(
  items: readonly ToolRailItem<T>[],
  currentId: T,
  key: string,
): T | null {
  const enabled = items.filter((item) => !item.disabled);
  if (!enabled.length) return null;
  if (key === "Home") return enabled[0].id;
  if (key === "End") return enabled[enabled.length - 1].id;
  const delta =
    key === "ArrowDown" || key === "ArrowRight"
      ? 1
      : key === "ArrowUp" || key === "ArrowLeft"
        ? -1
        : 0;
  if (!delta) return null;
  const index = enabled.findIndex((item) => item.id === currentId);
  return enabled[
    index < 0
      ? delta > 0
        ? 0
        : enabled.length - 1
      : (index + delta + enabled.length) % enabled.length
  ].id;
}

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
