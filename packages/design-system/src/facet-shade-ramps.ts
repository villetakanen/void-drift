const ramps = [
  { id: "ship", label: "Ship" },
  { id: "weapon", label: "Weapon" },
  { id: "equipment", label: "Equipment" },
  { id: "adv-mk2", label: "ADVmk.2" },
  { id: "chrome", label: "Chrome" },
] as const;

const legacyRamp = { id: "legacy-ship", label: "Legacy ship" } as const;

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

// This is a standalone literal boundary, not a full CSS color validator.
// Nested functions (including calc), relative colors and contextual keywords are
// deliberately unsupported: an exported fill must not depend on a stylesheet.
const component = String.raw`(?:[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?(?:%|deg|grad|rad|turn)?|none)`;
const components = new RegExp(`^(?:${component}|[\\s,/])+$`, "i");
const contextualNames =
  /^(?:currentcolor|inherit|initial|unset|revert|revert-layer|canvas|canvastext|linktext|visitedtext|activetext|buttonface|buttontext|buttonborder|field|fieldtext|highlight|highlighttext|selecteditem|selecteditemtext|mark|marktext|graytext|accentcolor|accentcolortext|activeborder|activecaption|appworkspace|background|buttonhighlight|buttonshadow|captiontext|inactiveborder|inactivecaption|inactivecaptiontext|infobackground|infotext|menu|menutext|scrollbar|threeddarkshadow|threedface|threedhighlight|threedlightshadow|threedshadow|window|windowframe|windowtext)$/i;

function isStandaloneLiteral(value: string) {
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) return true;
  if (/^[a-z]+$/i.test(value)) return !contextualNames.test(value);
  const match =
    /^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(([^()]*)\)$/i.exec(
      value,
    );
  if (!match) return false;
  let args = match[2].trim();
  if (match[1].toLowerCase() === "color") {
    const space =
      /^(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz|xyz-d50|xyz-d65)\s+/i.exec(
        args,
      );
    if (!space) return false;
    args = args.slice(space[0].length);
  }
  return args.length > 0 && components.test(args);
}

// Read authored values, not the browser's serialized colors. Reject missing,
// extra, duplicate or reordered facet declarations rather than hiding drift.
// Mask comments without shifting offsets so values can still come from the source.
function parseRamps(css: string, includeLegacy: boolean) {
  const uncommented = css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\r\n]/g, " "),
  );
  const declarations = [
    ...uncommented.matchAll(/(--facet-[\w-]+)\s*:\s*([^;{}]+)(?:;|(?=\}))/g),
  ];
  const names = [...uncommented.matchAll(/--facet-[\w-]+/g)].map(
    (match) => match[0],
  );
  // Preserve the original four-ramp inputs, with or without legacy tokens.
  const originalInput =
    !includeLegacy &&
    (declarations.length === 4 * stops.length ||
      declarations[4 * stops.length]?.[1] === "--facet-legacy-ship-01");
  const sharedRamps = originalInput ? ramps.slice(0, 4) : ramps;
  const hasLegacy =
    includeLegacy ||
    declarations.length === (sharedRamps.length + 1) * stops.length;
  const definitions = hasLegacy ? [...sharedRamps, legacyRamp] : sharedRamps;
  const expected = definitions.flatMap(({ id }) =>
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
      "Facet shade ramp CSS must contain the expected declarations in order, exactly once.",
    );
  }

  return (includeLegacy ? definitions : sharedRamps).map((ramp, rampIndex) => ({
    id: ramp.id,
    label: ramp.label,
    shades: declarations
      .slice(rampIndex * stops.length, (rampIndex + 1) * stops.length)
      .map((declaration, index) => {
        const start =
          declaration.index + declaration[0].indexOf(declaration[2]);
        const value = css.slice(start, start + declaration[2].length).trim();
        if (!isStandaloneLiteral(value)) {
          throw new Error(
            `Facet shade ${declaration[1]} must be a standalone color literal.`,
          );
        }
        return {
          label: stops[index],
          name: declaration[1],
          value,
        };
      }),
  }));
}

/** Shared authored ramps, excluding the legacy compatibility ramp. */
export function parseFacetShadeRamps(css: string) {
  return parseRamps(css, false) as Array<{
    id: (typeof ramps)[number]["id"];
    label: (typeof ramps)[number]["label"];
    shades: { label: (typeof stops)[number]; name: string; value: string }[];
  }>;
}

/** All reference ramps, including the exact legacy ship compatibility ramp. */
export function parseAllFacetShadeRamps(css: string) {
  return parseRamps(css, true);
}
