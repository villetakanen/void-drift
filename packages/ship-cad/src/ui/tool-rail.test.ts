import { describe, expect, it } from "vitest";
import {
  isEditableShortcutTarget,
  matchToolRailShortcut,
  resolveToolRailTabStop,
  stepToolRailValue,
} from "./tool-rail";

const items = [
  { id: "a", label: "A", shortcut: "A" },
  { id: "b", label: "B", shortcut: "B", disabled: true },
  { id: "c", label: "C", shortcut: "C" },
] as const;
describe("tool rail navigation", () => {
  it("resolves the selected enabled item or the first enabled fallback", () => {
    expect(resolveToolRailTabStop(items, "c")).toBe("c");
    expect(resolveToolRailTabStop(items, "b")).toBe("a");
    expect(resolveToolRailTabStop([], "a")).toBeNull();
  });
  it("wraps, skips disabled items and handles endpoints", () => {
    for (const key of ["ArrowDown", "ArrowRight"])
      expect(stepToolRailValue(items, "c", key)).toBe("a");
    for (const key of ["ArrowUp", "ArrowLeft"])
      expect(stepToolRailValue(items, "a", key)).toBe("c");
    expect(stepToolRailValue(items, "a", "ArrowDown")).toBe("c");
    expect(stepToolRailValue(items, "c", "Home")).toBe("a");
    expect(stepToolRailValue(items, "a", "End")).toBe("c");
    expect(stepToolRailValue(items, "a", "Escape")).toBeNull();
    expect(stepToolRailValue([items[1]], "b", "Home")).toBeNull();
  });
  it("matches only unmodified single enabled shortcuts", () => {
    const plain = {
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      repeat: false,
    };
    expect(matchToolRailShortcut(items, "a", plain)).toBe("a");
    expect(matchToolRailShortcut(items, "B", plain)).toBeNull();
    expect(matchToolRailShortcut(items, "ArrowDown", plain)).toBeNull();
    for (const modifier of ["ctrlKey", "metaKey", "altKey", "repeat"])
      expect(
        matchToolRailShortcut(items, "a", { ...plain, [modifier]: true }),
      ).toBeNull();
  });
  it("detects editable targets and their descendants without browser globals", () => {
    const target = (shape: object) => shape as EventTarget;
    expect(isEditableShortcutTarget(null)).toBe(false);
    expect(isEditableShortcutTarget(target({}))).toBe(false);
    for (const tagName of ["TEXTAREA", "SELECT"])
      expect(isEditableShortcutTarget(target({ tagName }))).toBe(true);
    for (const type of ["text", "number", "search"])
      expect(isEditableShortcutTarget(target({ tagName: "INPUT", type }))).toBe(
        true,
      );
    expect(isEditableShortcutTarget(target({ tagName: "INPUT" }))).toBe(true);
    for (const type of ["range", "button", "checkbox", "radio"])
      expect(isEditableShortcutTarget(target({ tagName: "INPUT", type }))).toBe(
        false,
      );
    expect(isEditableShortcutTarget(target({ isContentEditable: true }))).toBe(
      true,
    );
    expect(
      isEditableShortcutTarget(
        target({ tagName: "SPAN", parentElement: { isContentEditable: true } }),
      ),
    ).toBe(true);
    expect(
      isEditableShortcutTarget(
        target({ tagName: "SPAN", parentElement: { tagName: "SELECT" } }),
      ),
    ).toBe(true);
    expect(
      isEditableShortcutTarget(
        target({ isContentEditable: false, parentElement: null }),
      ),
    ).toBe(false);
  });
});
