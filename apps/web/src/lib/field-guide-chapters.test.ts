import { expect, it } from "vitest";
import { articleGroups } from "./field-guide-chapters";

const entries = ["a", "b", "c"].map((slug) => ({
  data: { slug, title: slug.toUpperCase() },
}));

it("uses editorial order for chapters and links while retaining article titles and URLs", () => {
  expect(
    articleGroups(entries, [
      { label: "Z", articles: ["c", "a"] },
      { label: "Empty", articles: [] },
      { label: "A", articles: ["b"] },
    ]),
  ).toEqual([
    {
      label: "Z",
      links: [
        { label: "C", href: "/field-guide/c" },
        { label: "A", href: "/field-guide/a" },
      ],
    },
    { label: "A", links: [{ label: "B", href: "/field-guide/b" }] },
  ]);
});

it("reports unknown, repeated and missing articles", () => {
  for (const articles of [
    ["a", "b", "c", "d"],
    ["a", "a", "b", "c"],
    ["b", "c"],
  ])
    expect(() =>
      articleGroups(entries, [{ label: "Chapter", articles }]),
    ).toThrow(/chapters.json/);
});
