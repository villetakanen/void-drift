import { z } from "zod";

// The serialized recipe is deliberately independent of the UI and audio graph.
const PatchSchema = z
  .object({
    pitch: z.number().finite().min(40).max(600),
    tone: z.number().finite().min(100).max(8000),
    grit: z.number().finite().min(0).max(1),
    pulse: z.number().finite().min(0).max(1),
    rate: z.number().finite().min(0.2).max(30),
    attack: z.number().finite().min(0.005).max(2),
    release: z.number().finite().min(0.02).max(3),
    level: z.number().finite().min(0).max(1),
  })
  .strict();

export type Patch = z.infer<typeof PatchSchema>;
export const RecipeSchema = z
  .object({
    version: z.literal(1),
    name: z.string().trim().min(1).max(100),
    patch: PatchSchema,
  })
  .strict();

export const CONTROLS: ReadonlyArray<{
  key: keyof Patch;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: "pitch", label: "Pitch", unit: "Hz", min: 40, max: 600, step: 1 },
  {
    key: "tone",
    label: "Brightness",
    unit: "Hz",
    min: 100,
    max: 8000,
    step: 10,
  },
  { key: "grit", label: "Grit", unit: "", min: 0, max: 1, step: 0.01 },
  { key: "pulse", label: "Pulse depth", unit: "", min: 0, max: 1, step: 0.01 },
  {
    key: "rate",
    label: "Pulse rate",
    unit: "Hz",
    min: 0.2,
    max: 30,
    step: 0.1,
  },
  {
    key: "attack",
    label: "Attack",
    unit: "s",
    min: 0.005,
    max: 2,
    step: 0.005,
  },
  {
    key: "release",
    label: "Release",
    unit: "s",
    min: 0.02,
    max: 3,
    step: 0.01,
  },
  { key: "level", label: "Level", unit: "", min: 0, max: 1, step: 0.01 },
];

export const PRESETS: { name: string; patch: Patch }[] = [
  {
    name: "Stabilizers · dry jets",
    patch: {
      pitch: 320,
      tone: 2400,
      grit: 0.8,
      pulse: 0.12,
      rate: 18,
      attack: 0.012,
      release: 0.09,
      level: 0.65,
    },
  },
  {
    name: "Light ion · blue filament",
    patch: {
      pitch: 220,
      tone: 1900,
      grit: 0.24,
      pulse: 0.2,
      rate: 9,
      attack: 0.12,
      release: 0.24,
      level: 0.65,
    },
  },
  {
    name: "Heavy ion · iron hum",
    patch: {
      pitch: 82,
      tone: 700,
      grit: 0.38,
      pulse: 0.35,
      rate: 5,
      attack: 0.24,
      release: 0.5,
      level: 0.7,
    },
  },
  {
    name: "Service ion · steady drive",
    patch: {
      pitch: 145,
      tone: 1200,
      grit: 0.3,
      pulse: 0.18,
      rate: 7,
      attack: 0.18,
      release: 0.32,
      level: 0.65,
    },
  },
  {
    name: "Plasma · contained storm",
    patch: {
      pitch: 115,
      tone: 3100,
      grit: 0.65,
      pulse: 0.5,
      rate: 13,
      attack: 0.3,
      release: 0.65,
      level: 0.65,
    },
  },
  {
    name: "Fission · reactor kick",
    patch: {
      pitch: 58,
      tone: 520,
      grit: 0.7,
      pulse: 0.65,
      rate: 3.5,
      attack: 0.025,
      release: 0.85,
      level: 0.75,
    },
  },
];
