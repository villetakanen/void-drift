import { describe, expect, it } from "vitest";
import { resolveToolRailTabStop, stepToolRailValue } from "./tool-rail";

const items = [
  { id: "a", label: "A" },
  { id: "b", label: "B", disabled: true },
  { id: "c", label: "C" },
] as const;

describe("tool rail navigation", () => {
  it("tabs to the checked enabled tool or the first enabled fallback", () => {
    expect(resolveToolRailTabStop(items, "c")).toBe("c");
    expect(resolveToolRailTabStop(items, "b")).toBe("a");
    expect(resolveToolRailTabStop(items, "missing")).toBe("a");
    expect(resolveToolRailTabStop([items[1]], "b")).toBeNull();
    expect(resolveToolRailTabStop([], "a")).toBeNull();
  });

  it("skips unavailable tools, wraps both ways and supports endpoints", () => {
    for (const key of ["ArrowDown", "ArrowRight"]) {
      expect(stepToolRailValue(items, "a", key)).toBe("c");
      expect(stepToolRailValue(items, "c", key)).toBe("a");
    }
    for (const key of ["ArrowUp", "ArrowLeft"]) {
      expect(stepToolRailValue(items, "c", key)).toBe("a");
      expect(stepToolRailValue(items, "a", key)).toBe("c");
    }
    expect(stepToolRailValue(items, "c", "Home")).toBe("a");
    expect(stepToolRailValue(items, "a", "End")).toBe("c");
    expect(stepToolRailValue([items[0], items[1]], "a", "ArrowUp")).toBe("a");
  });

  it("does not navigate from missing or disabled tools or handle unrelated keys", () => {
    expect(stepToolRailValue(items, "missing", "ArrowDown")).toBeNull();
    expect(stepToolRailValue(items, "b", "End")).toBeNull();
    expect(stepToolRailValue([items[1]], "b", "Home")).toBeNull();
    expect(stepToolRailValue([], "a", "ArrowDown")).toBeNull();
    for (const key of ["Tab", "Escape", "Enter", " ", "a"])
      expect(stepToolRailValue(items, "a", key)).toBeNull();
  });
});
