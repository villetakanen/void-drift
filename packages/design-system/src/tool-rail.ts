export interface ToolRailItem<T extends string = string> {
  id: T;
  label: string;
  /** Advertised as aria-keyshortcuts and in the hint; not a key binding. */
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
  const index = enabled.findIndex((item) => item.id === currentId);
  if (index < 0) return null;
  switch (key) {
    case "Home":
      return enabled[0].id;
    case "End":
      return enabled[enabled.length - 1].id;
    case "ArrowDown":
    case "ArrowRight":
      return enabled[(index + 1) % enabled.length].id;
    case "ArrowUp":
    case "ArrowLeft":
      return enabled[(index + enabled.length - 1) % enabled.length].id;
    default:
      return null;
  }
}
