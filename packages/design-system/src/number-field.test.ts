import { describe, expect, it } from "vitest";
import { parseNumberDraft } from "./number-field";

describe("parseNumberDraft", () => {
  it.each([
    ["-12.5", -12.5],
    ["0.025", 0.025],
    ["-.75", -0.75],
    [" 12 ", 12],
  ])("parses %s", (draft, expected) => {
    expect(parseNumberDraft(draft)).toBe(expected);
  });
  it.each(["", "-", "12.", "-.", "abc", "1.2.3", "Infinity", "1e3"])(
    "keeps %s incomplete or invalid",
    (draft) => {
      expect(parseNumberDraft(draft)).toBeUndefined();
    },
  );
});
