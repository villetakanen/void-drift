import { z } from "zod";

const LayerSchema = z
  .object({
    level: z.number().finite().min(0).max(100),
    muted: z.boolean(),
    controls: z.record(z.number().finite()),
  })
  .strict();
const ElectricalControlsSchema = z
  .record(z.number().finite())
  .superRefine((controls, ctx) => {
    for (const key of [
      "density",
      "clusterSize",
      "sharpness",
      "energy",
      "irregularity",
      "intensity",
    ]) {
      const value = controls[key];
      if (value !== undefined && (value < 0 || value > 100))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: "Expected 0–100",
        });
    }
  });
export const MixSchema = z
  .object({
    electrical: LayerSchema.extend({ controls: ElectricalControlsSchema }),
    exhaust: LayerSchema,
    motor: LayerSchema,
    tonal: LayerSchema,
  })
  .strict();
export type Mix = z.infer<typeof MixSchema>;
export type LayerKey = keyof Mix;

type Control = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
};
const percent = (key: string, label: string): Control => ({
  key,
  label,
  min: 0,
  max: 100,
  step: 1,
  unit: "%",
});
export const LAYERS: readonly {
  key: LayerKey;
  label: string;
  controls: readonly Control[];
}[] = [
  {
    key: "electrical",
    label: "Electrical",
    controls: [
      percent("density", "Density"),
      percent("clusterSize", "Cluster size"),
      percent("sharpness", "Sharpness"),
      percent("energy", "Energy"),
      percent("irregularity", "Irregularity"),
    ],
  },
  {
    key: "exhaust",
    label: "Exhaust",
    controls: [
      percent("pressure", "Pressure"),
      percent("turbulence", "Turbulence"),
      percent("brightness", "Brightness"),
      percent("flutter", "Flutter"),
    ],
  },
  {
    key: "motor",
    label: "Motor",
    controls: [
      percent("weight", "Weight"),
      percent("roughness", "Roughness"),
      percent("loadVariation", "Load variation"),
      percent("resonance", "Resonance"),
    ],
  },
  {
    key: "tonal",
    label: "Tonal",
    controls: [
      { key: "pitch", label: "Pitch", min: 40, max: 600, step: 1, unit: "Hz" },
      { key: "tone", label: "Tone", min: 200, max: 6000, step: 10, unit: "Hz" },
    ],
  },
];
function preset(
  levels: [number, number, number, number],
  original = false,
): Mix {
  return {
    electrical: {
      level: levels[0],
      muted: false,
      controls: {
        density: original ? 50 : 65,
        sharpness: original ? 50 : 70,
        irregularity: original ? 50 : 65,
        clusterSize: 50,
        energy: 50,
      },
    },
    exhaust: {
      level: levels[1],
      muted: false,
      controls: { pressure: 65, turbulence: 60, brightness: 55, flutter: 45 },
    },
    motor: {
      level: levels[2],
      muted: false,
      controls: { weight: 65, roughness: 60, loadVariation: 50, resonance: 45 },
    },
    tonal: {
      level: levels[3],
      muted: false,
      controls: { pitch: 155, tone: 1200 },
    },
  };
}
export const MIX_PRESETS: readonly { name: string; mix: Mix }[] = [
  { name: "Industrial ion", mix: preset([65, 45, 35, 0]) },
  { name: "Arc welder", mix: preset([100, 10, 0, 0]) },
  { name: "Plasma wind", mix: preset([15, 100, 0, 0]) },
  { name: "Traction motor", mix: preset([10, 15, 100, 5]) },
  { name: "Electrical storm", mix: preset([90, 60, 10, 0]) },
  { name: "Original", mix: preset([100, 0, 0, 100], true) },
];
