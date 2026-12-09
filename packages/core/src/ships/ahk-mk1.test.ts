import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import { describe, expect, it } from "vitest";
import { AHK_MK1_DRAWING } from "./ahk-mk1";

// Read the authored CSS here with a small regex of its own, independent of
// the design system's parser and Canvas table.
function authored(ramp: string, stop: string) {
  const found = [
    ...css.matchAll(
      new RegExp(`--facet-${ramp}-${stop}\\s*:\\s*([^;]+);`, "g"),
    ),
  ];
  expect(found).toHaveLength(1);
  return found[0][1].trim();
}

describe("A/H-K Mk.1 drawing", () => {
  it("draws every face in the authored colour of its named ramp stop", () => {
    for (const face of AHK_MK1_DRAWING.facets)
      expect(face.color).toBe(authored(face.ramp, face.stop));
  });

  it("holds no colour of its own: faces name only the weapon and adv-mk2 ramps", () => {
    expect(
      [...new Set(AHK_MK1_DRAWING.facets.map((face) => face.ramp))].sort(),
    ).toEqual(["adv-mk2", "weapon"]);
  });

  it("keeps the outline and colours the game drew before the move", () => {
    const { facets, width } = AHK_MK1_DRAWING;
    expect(width).toBe(20);
    expect(facets).toHaveLength(50);
    const xs = facets.flatMap((f) => f.points.map(([x]) => x));
    const ys = facets.flatMap((f) => f.points.map(([, y]) => y));
    expect(Math.min(...xs)).toBeCloseTo(-21.946902654867255, 12);
    expect(Math.max(...xs)).toBeCloseTo(21.946902654867255, 12);
    expect(Math.min(...ys)).toBeCloseTo(-20, 12);
    expect(Math.max(...ys)).toBeCloseTo(20, 12);
    expect(facets.map((f) => f.color)).toEqual(COLORS);
    for (const [index, expected] of EXACT) {
      expect(facets[index].color).toBe(expected.color);
      facets[index].points.forEach(([x, y], i) => {
        expect(x).toBeCloseTo(expected.points[i][0], 12);
        expect(y).toBeCloseTo(expected.points[i][1], 12);
      });
    }
    const checksum = facets.reduce(
      (sum, f, i) =>
        sum +
        f.points.reduce(
          (t, [x, y], j) => t + (x * (j + 1) + y * (2 * j + 3)) * (i + 1),
          0,
        ),
      0,
    );
    expect(checksum).toBeCloseTo(CHECKSUM, 6);
  });
});

// Captured from the Mode A drawing before it moved to Core.
const CHECKSUM = -13517.876106194686;
const EXACT: readonly [
  number,
  { color: string; points: readonly (readonly number[])[] },
][] = [
  [
    0,
    {
      color: "lch(33.0% 5.0 260.1)",
      points: [
        [8.31858407079646, -6.902654867256637],
        [-15.398230088495575, -17.876106194690266],
        [-13.274336283185841, -20],
      ],
    },
  ],
  [
    6,
    {
      color: "oklch(77% 0.062 162)",
      points: [
        [21.946902654867255, 0],
        [3.3628318584070795, -7.256637168141593],
        [8.141592920353983, -7.964601769911504],
      ],
    },
  ],
  [
    49,
    {
      color: "lch(22.1% 4.6 259.2)",
      points: [
        [-5.3097345132743365, 1.592920353982301],
        [-13.274336283185841, 7.964601769911504],
        [-15.221238938053098, 3.185840707964602],
      ],
    },
  ],
];
const COLORS: readonly string[] = [
  "lch(33.0% 5.0 260.1)",
  "lch(18.5% 4.5 258.9)",
  "lch(22.1% 4.6 259.2)",
  "lch(29.4% 4.9 259.8)",
  "lch(22.1% 4.6 259.2)",
  "lch(29.4% 4.9 259.8)",
  "oklch(77% 0.062 162)",
  "oklch(77% 0.062 162)",
  "oklch(59% 0.078 226)",
  "oklch(59% 0.078 226)",
  "oklch(59% 0.078 226)",
  "oklch(59% 0.078 226)",
  "oklch(59% 0.078 226)",
  "oklch(59% 0.078 226)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(77% 0.062 162)",
  "oklch(41% 0.085 260)",
  "oklch(86% 0.050 125)",
  "oklch(50% 0.090 248)",
  "oklch(50% 0.090 248)",
  "oklch(32% 0.072 272)",
  "oklch(50% 0.090 248)",
  "oklch(50% 0.090 248)",
  "oklch(32% 0.072 272)",
  "oklch(32% 0.072 272)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(41% 0.085 260)",
  "oklch(41% 0.085 260)",
  "oklch(86% 0.050 125)",
  "oklch(86% 0.050 125)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(77% 0.062 162)",
  "oklch(41% 0.085 260)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "oklch(68% 0.068 195)",
  "lch(33.0% 5.0 260.1)",
  "lch(18.5% 4.5 258.9)",
  "lch(25.8% 4.8 259.5)",
  "lch(22.1% 4.6 259.2)",
];
