import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";

const ramps = [
  { id: "ship", label: "Ship" },
  { id: "weapon", label: "Weapon" },
  { id: "equipment", label: "Equipment" },
  { id: "adv-mk2", label: "ADVmk.2" },
] as const;

const stops = [
  "01",
  "05",
  "10",
  "20",
  "30",
  "40",
  "50",
  "60",
  "70",
  "80",
  "95",
] as const;

// Read authored values, not the browser's serialized colors. Reject missing,
// extra, duplicate or reordered facet declarations rather than hiding drift.
// Mask comments without shifting offsets so values can still come from the source.
const uncommented = css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
  comment.replace(/[^\r\n]/g, " "),
);
const declarations = [
  ...uncommented.matchAll(/(--facet-[\w-]+)[ \t]*:[ \t]*([^;{}\r\n]+);/g),
];
const names = [...uncommented.matchAll(/--facet-[\w-]+/g)].map(
  (match) => match[0],
);
const expected = ramps.flatMap(({ id }) =>
  stops.map((stop) => `--facet-${id}-${stop}`),
);
if (
  declarations.length !== expected.length ||
  names.length !== expected.length ||
  declarations.some(
    (declaration, index) => declaration[1] !== expected[index],
  ) ||
  names.some((name, index) => name !== expected[index])
) {
  throw new Error(
    "Facet shade ramp CSS must contain the 44 expected declarations in order, exactly once.",
  );
}

export const artScales = ramps.map((ramp, rampIndex) => ({
  label: ramp.label,
  shades: declarations
    .slice(rampIndex * stops.length, (rampIndex + 1) * stops.length)
    .map((declaration, index) => {
      const start = declaration.index + declaration[0].indexOf(declaration[2]);
      return {
        label: stops[index],
        name: declaration[1],
        value: css.slice(start, start + declaration[2].length).trim(),
      };
    }),
}));
