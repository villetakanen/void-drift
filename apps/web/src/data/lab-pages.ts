import { z } from "zod";

// The Lab's page map: the nav rail and the /lab index render from it.
// `source` says what a page shows: the game's own code, a study-local
// drawing, or a design record.
const labGroupSchema = z.enum([
  "design-system",
  "ships-and-world",
  "tools",
  "design-tools",
  "studies",
]);
export const labGroups: {
  id: z.infer<typeof labGroupSchema>;
  label: string;
}[] = [
  { id: "design-system", label: "Design system" },
  { id: "ships-and-world", label: "Ships and world" },
  { id: "tools", label: "Tools" },
  { id: "design-tools", label: "Design tools" },
  { id: "studies", label: "Studies" },
];

export const labPageSchema = z.object({
  href: z.string().regex(/^\/lab(?:\/[a-z0-9-]+)+$/),
  title: z.string().min(1),
  purpose: z.string().min(1),
  group: labGroupSchema,
  source: z.enum(["production", "sketch", "record"]),
  // Design-system pages: the shared files the page demonstrates, and the
  // section of the contract that defines them. /lab/ds lists both.
  defines: z.array(z.string().min(1)).optional(),
  spec: z
    .string()
    .regex(/^docs\/specs\/.+\.md#[a-z0-9-]+$/)
    .optional(),
});
export type LabPage = z.infer<typeof labPageSchema>;

export const labPages = z.array(labPageSchema).parse([
  {
    href: "/lab/sky-instrument",
    title: "Sky instrument",
    purpose:
      "Inspect the fixed Sol sky, seeded sightlines and the continuous galactic reach.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/system-instrument",
    title: "System instrument",
    purpose: "Generate and inspect the production solar system by seed.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/planet-inspector",
    title: "Planet Inspector",
    purpose:
      "Planet surface, spin, Sun-facing light, orbit and world HUD in a live preview.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/entities/derelict",
    title: "Derelict",
    purpose:
      "Watch a staged point-defence encounter, hull damage and derelict breakup in flight.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/entities/star",
    title: "Suns",
    purpose: "The standard Sun: collection, exposure and live field feedback.",
    group: "ships-and-world",
    source: "production",
  },
  {
    href: "/lab/movement-comparison",
    title: "Movement comparison",
    purpose: "Compare ship, drone and derelict movement and boundary rules.",
    group: "ships-and-world",
    source: "production",
  },
  {
    href: "/lab/resources",
    title: "Resources",
    purpose: "Hull and fuel readouts.",
    group: "ships-and-world",
    source: "production",
  },
  {
    href: "/lab/utility-artwork",
    title: "Utility artwork",
    purpose: "Utility machinery and the gravity coil across the fleet.",
    group: "ships-and-world",
    source: "production",
  },

  {
    href: "/lab/controls",
    title: "Flight controls",
    purpose: "Production touch thrust pads and their held-control feedback.",
    group: "tools",
    source: "production",
    defines: ["apps/web/src/components/controls/ThrustPads.svelte"],
    spec: "docs/specs/game/controls/spec.md#touch-pads",
  },
  {
    href: "/lab/instrument",
    title: "Ship tuning",
    purpose:
      "Compare ships on fixed burns, no gravity; copy the document back.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/flight-scene",
    title: "Flight scene",
    purpose:
      "One ship flying a fixed burn through the game's own layers and frame passes.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/physics",
    title: "Physics Bench",
    purpose:
      "Compare collision models as 18 Bugs or a mixed fleet fly and fire around Earth.",
    group: "tools",
    source: "production",
    spec: "docs/specs/lab/physics-bench/spec.md#scenarios",
  },
  {
    href: "/lab/targeting",
    title: "Targeting bench",
    purpose:
      "Measure mounted weapon acquisition and contact across three flight paths shared by eight Wasps and eight Fighters.",
    group: "tools",
    source: "production",
    spec: "docs/specs/lab/targeting-bench/spec.md#measurement",
  },
  {
    href: "/lab/gauntlet",
    title: "Gauntlet",
    purpose:
      "Play the Gauntlet roster through the production simulation and render stack.",
    group: "tools",
    source: "production",
    defines: [
      "packages/mode-a/src/lib/gauntlet.ts",
      "packages/mode-a/src/lib/flight-frame.ts",
      "packages/mode-a/src/lib/build-renderer.ts",
    ],
    spec: "docs/specs/lab/gauntlet-bench/spec.md#contract",
  },
  {
    href: "/lab/plasma-thrust-comparison",
    title: "Plasma thrust comparison",
    purpose:
      "Compare the production plasma plume with its accepted study reference.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/gravity-tuning",
    title: "Gravity tuning",
    purpose:
      "One well and the given ships on fixed burns; tune its mass and size.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/mount-planner",
    title: "Mount planner",
    purpose:
      "Inspect fitted ships, place engine and weapon mounts, and copy the plan.",
    group: "design-tools",
    source: "production",
  },
  {
    href: "/lab/ship-sound",
    title: "Ship Sound Bench",
    purpose: "Compare experimental machinery and hull sound in flight.",
    group: "tools",
    source: "sketch",
  },
  {
    href: "/lab/sound-studio",
    title: "Sound Studio",
    purpose: "Shape and compare propulsion sounds in flight.",
    group: "tools",
    source: "sketch",
  },
  {
    href: "/lab/propulsion-sound",
    title: "Propulsion sound bench",
    purpose: "Audition staged propulsion cues and compare sound tuning.",
    group: "tools",
    source: "sketch",
    spec: "docs/specs/lab/propulsion-sound-bench/spec.md#audition",
  },
  {
    href: "/lab/ship-propulsion",
    title: "Ship propulsion",
    purpose:
      "The shared installed-engine cruise ceiling and its flight behavior.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/fx",
    title: "Arcade FX",
    purpose: "FX workload bench with frame timings.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/render-model",
    title: "Render model",
    purpose:
      "Compare World, persistent FX and fresh LFX across browser blend modes.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/render-performance",
    title: "Render performance",
    purpose: "Measure overlapping production rendering with real FX budgets.",
    group: "tools",
    source: "production",
  },
  {
    href: "/lab/studies",
    title: "Design studies",
    purpose: "Every study with its phase and outcome.",
    group: "studies",
    source: "record",
  },
]);
