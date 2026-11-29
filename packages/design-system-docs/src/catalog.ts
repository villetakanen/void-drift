export const designSystemPages: {
  href: string;
  title: string;
  purpose: string;
  group: "design-system";
  source: "production" | "record";
  defines?: string[];
  spec?: string;
}[] = [
  {
    href: "/lab/ds/component-frame",
    title: "Component frame",
    purpose: "Shows a component's own box and spacing, isolated from the page.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system-docs/src/components/ComponentFrame.svelte",
    ],
    spec: "docs/specs/factory/design-system/component-frame/spec.md#architecture",
  },
  {
    href: "/lab/ds/documents-grid",
    title: "Documents grid",
    purpose: "A width-aware layout for prose, asides, tables and examples.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/styles/documents-grid.css"],
    spec: "docs/specs/factory/design-system/documents-grid/spec.md#architecture",
  },
  {
    href: "/lab/ds/page-header",
    title: "Page header",
    purpose: "Page identity, navigation and controls in a single row.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/PageHeader.svelte"],
    spec: "docs/specs/factory/design-system/page-header/spec.md#architecture",
  },
  {
    href: "/lab/ds/tray",
    title: "Tray",
    purpose: "Grouped navigation with a quiet current-page indicator.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/Tray.svelte"],
    spec: "docs/specs/factory/design-system/tray/spec.md#architecture",
  },
  {
    href: "/lab/ds",
    title: "Overview",
    purpose: "Every shared part with its page, source files and contract.",
    group: "design-system",
    source: "record",
  },
  {
    href: "/lab/tokens",
    title: "Colour roles",
    purpose: "Colour tokens and the roles each one may play.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/styles/tokens.css",
      "packages/design-system/src/canvas/colors.ts",
    ],
    spec: "docs/specs/factory/design-system/colour/spec.md#architecture",
  },
  {
    href: "/lab/typography",
    title: "Typography",
    purpose: "Type families, scale and tracking.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/styles/typography.css",
      "packages/design-system/src/styles/fonts.css",
      "packages/design-system/src/canvas/typography.ts",
    ],
    spec: "docs/specs/factory/design-system/typography/spec.md#architecture",
  },
  {
    href: "/lab/surfaces",
    title: "Surfaces",
    purpose: "Cut surfaces, panels and their elevation.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/styles/surfaces.css",
      "packages/design-system/src/Dialog.svelte",
    ],
    spec: "docs/specs/factory/design-system/surfaces/spec.md#architecture",
  },
  {
    href: "/lab/ds/game-field-backdrop",
    title: "Game field backdrop",
    purpose:
      "Generated decorative system, outer orbit composition and shared scrim.",
    group: "design-system",
    source: "production",
    defines: [
      "apps/web/src/components/GameFieldBackdrop.svelte",
      "apps/web/src/lib/game-field.ts",
      "packages/mode-a/src/lib/solar-system.ts",
      "packages/mode-a/src/lib/flight-frame.ts",
      "packages/design-system/src/styles/surfaces.css",
    ],
    spec: "docs/specs/factory/design-system/game-field-backdrop/spec.md#architecture",
  },
  {
    href: "/lab/ds/choices",
    title: "Choices",
    purpose:
      "SegmentedControl for values; Switch for independent on/off settings.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/SegmentedControl.svelte",
      "packages/design-system/src/Switch.svelte",
    ],
    spec: "docs/specs/factory/design-system/choices/spec.md#architecture",
  },
  {
    href: "/lab/ds/initials",
    title: "Initials",
    purpose: "The three-letter leaderboard input.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/Initials.svelte"],
    spec: "docs/specs/factory/design-system/initials/spec.md#architecture",
  },
  {
    href: "/lab/ds/slider",
    title: "Slider",
    purpose: "Ring slider for bounded numeric values.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/RingSlider.svelte"],
    spec: "docs/specs/factory/design-system/inputs/spec.md#ring-slider",
  },
  {
    href: "/lab/ds/flight-controls",
    title: "Flight controls",
    purpose: "Paired deck flaps: Pause, Weapons choices and low-energy status.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/DeckFlap.svelte"],
    spec: "docs/specs/factory/design-system/inputs/spec.md#deck-flaps",
  },
  {
    href: "/lab/ds/actions",
    title: "Actions",
    purpose:
      "Action states and button groups with native or directional navigation.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/styles/buttons.css",
      "packages/design-system/src/ActionGroup.svelte",
    ],
    spec: "docs/specs/factory/design-system/actions/spec.md#architecture",
  },
  {
    href: "/lab/ds/toolbar",
    title: "Toolbar",
    purpose:
      "Compact exclusive tool modes and independent pressed tools for developer workbenches.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/design-system/src/Toolbar.svelte",
      "packages/design-system/src/ToolRail.svelte",
      "packages/design-system/src/ToolToggle.svelte",
    ],
    spec: "docs/specs/factory/design-system/toolbar/spec.md#architecture",
  },
  {
    href: "/lab/ds/tabs",
    title: "Tabs",
    purpose:
      "Tabs and their panels; when to use Tabs, SegmentedControl or Switch.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/Tabs.svelte"],
    spec: "docs/specs/factory/design-system/inputs/spec.md#tabs",
  },
  {
    href: "/lab/ds/parts",
    title: "Parts",
    purpose: "Part-design principles and optional fictional artwork markings.",
    group: "design-system",
    source: "production",
    defines: ["packages/mode-a/src/lib/testing-marking.ts"],
    spec: "docs/specs/factory/design-system/artwork/spec.md#testing-only-marking",
  },
  {
    href: "/lab/ds/weapons",
    title: "Weapons",
    purpose:
      "Unlit SVG master, shared catalog and Canvas artwork, and production fittings.",
    group: "design-system",
    source: "production",
    defines: ["packages/mode-a/src/lib/plasma-rifle-art.ts"],
    spec: "docs/specs/factory/design-system/artwork/spec.md#architecture",
  },
  {
    href: "/lab/ds/engines",
    title: "Engines",
    purpose:
      "Engine artwork: SVG masters, poses, plume and decorative markings.",
    group: "design-system",
    source: "production",
    defines: [
      "packages/mode-a/src/lib/art/engines/service-ion.svg",
      "packages/mode-a/src/lib/testing-marking.ts",
    ],
    spec: "docs/specs/factory/design-system/artwork/spec.md#architecture",
  },
  {
    href: "/lab/logomark",
    title: "Logomark",
    purpose: "The mark and its sizes.",
    group: "design-system",
    source: "production",
    defines: ["packages/design-system/src/Logo.svelte"],
    spec: "docs/specs/factory/design-system/identity/spec.md#architecture",
  },
  {
    href: "/lab/ds/instrument-parts",
    title: "Instrument parts",
    purpose:
      "Shared parts for instrumentation views, led by the parameter side sheet.",
    group: "design-system",
    source: "production",
    defines: [
      "apps/web/src/components/lab/instrument/BurnRow.svelte",
      "apps/web/src/components/lab/instrument/Legend.svelte",
      "apps/web/src/components/lab/instrument/PathPane.svelte",
      "apps/web/src/components/lab/instrument/SideSheet.svelte",
      "apps/web/src/components/lab/instrument/TimeGraph.svelte",
    ],
    spec: "docs/specs/factory/design-system/side-sheet/spec.md#architecture",
  },
];
