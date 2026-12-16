import { PARTS, partIon, STEP } from "@void-drift/mode-a";

export type PhaseKind =
  | "idle"
  | "correction"
  | "burn"
  | "charge"
  | "drift"
  | "ignition"
  | "recovery";
export interface Phase {
  label: string;
  kind: PhaseKind;
  start: number;
  end: number;
}
export interface Sequence {
  id: string;
  label: string;
  duration: number;
  phases: readonly Phase[];
}
export interface Source {
  id: string;
  label: string;
  family: "stabilizers" | "ion" | "plasma" | "fission";
  sequences: readonly Sequence[];
  baselineHz: number;
}

// Seconds are staged inputs, not a flight simulation. Coast includes the release tail.
const corrections: Sequence = {
  id: "corrections",
  label: "Powered corrections",
  duration: 2.4,
  phases: [
    { label: "Correction", kind: "correction", start: 0.15, end: 0.32 },
    { label: "Coast", kind: "drift", start: 0.32, end: 0.75 },
    { label: "Correction", kind: "correction", start: 0.75, end: 0.92 },
    { label: "Coast", kind: "drift", start: 0.92, end: 1.4 },
    { label: "Correction", kind: "correction", start: 1.4, end: 1.57 },
    { label: "Coast", kind: "drift", start: 1.57, end: 2.4 },
  ],
};
const burn: Sequence = {
  id: "burn",
  label: "Steady burn and cutoff",
  duration: 3.5,
  phases: [
    { label: "Powered burn", kind: "burn", start: 0.15, end: 2.15 },
    { label: "Cutoff · unpowered drift", kind: "drift", start: 2.15, end: 3.5 },
  ],
};
const charge = PARTS.plasma.chargeSeconds;
const plasmaInterrupted: Sequence = {
  id: "interrupted",
  label: "Interrupted charge",
  duration: 1.3,
  phases: [
    { label: "Charging", kind: "charge", start: 0.15, end: 0.15 + charge / 2 },
    {
      label: "Released before thrust · drift",
      kind: "drift",
      start: 0.15 + charge / 2,
      end: 1.3,
    },
  ],
};
const plasmaComplete: Sequence = {
  id: "completed",
  label: "Charge, burn and cutoff",
  duration: 3.2,
  phases: [
    { label: "Charging", kind: "charge", start: 0.15, end: 0.15 + charge },
    { label: "Powered burn", kind: "burn", start: 0.15 + charge, end: 1.8 },
    { label: "Cutoff · unpowered drift", kind: "drift", start: 1.8, end: 3.2 },
  ],
};
const recoveryEnd = 0.15 + PARTS.fusion.recoveryTicks * STEP;
const fission: Sequence = {
  id: "recovery",
  label: "Paid ignition and recovery request",
  duration: 1.5,
  phases: [
    {
      label: "Paid ignition",
      kind: "ignition",
      start: 0.15,
      end: 0.15 + STEP,
    },
    {
      label: "Recovery",
      kind: "recovery",
      start: 0.15 + STEP,
      end: 0.15 + (PARTS.fusion.recoveryTicks * STEP) / 2,
    },
    {
      label: "Request during recovery · no ignition",
      kind: "recovery",
      start: 0.15 + (PARTS.fusion.recoveryTicks * STEP) / 2,
      end: recoveryEnd,
    },
    { label: "Unpowered drift", kind: "drift", start: recoveryEnd, end: 1.5 },
  ],
};

// Catalog strength supplies a reproducible starting point for any future ion member.
const ions: Source[] = Object.values(PARTS).flatMap((part) => {
  const ion = partIon(part);
  return ion
    ? [
        {
          id: part.id,
          label: part.name,
          family: "ion" as const,
          sequences: [burn],
          baselineHz: Math.round(150 / Math.sqrt(ion.strength)),
        },
      ]
    : [];
});
export const SOURCES: readonly Source[] = [
  {
    id: "stabilizers",
    label: "Stabilizers",
    family: "stabilizers",
    sequences: [corrections],
    baselineHz: 320,
  },
  ...ions,
  {
    id: PARTS.plasma.id,
    label: PARTS.plasma.name,
    family: "plasma",
    sequences: [plasmaInterrupted, plasmaComplete],
    baselineHz: 115,
  },
  {
    id: PARTS.fusion.id,
    label: PARTS.fusion.name,
    family: "fission",
    sequences: [fission],
    baselineHz: 85,
  },
];

export const FREQUENCY_CONTROL = {
  label: "Fundamental frequency",
  unit: "Hz",
  min: 40,
  max: 600,
  step: 1,
} as const;
export interface Tuning {
  frequencyHz: number;
}

/** Independent, instance-local sound settings. Returned values are copies. */
export function createTuning() {
  const values = new Map(
    SOURCES.map((source) => [source.id, source.baselineHz]),
  );
  function sourceFor(id: string) {
    const source = SOURCES.find((item) => item.id === id);
    if (!source) throw new Error(`Unknown propulsion source: ${id}`);
    return source;
  }
  return {
    get(id: string): Tuning {
      const source = sourceFor(id);
      return { frequencyHz: values.get(id) ?? source.baselineHz };
    },
    set(id: string, tuning: Tuning): Tuning {
      sourceFor(id);
      if (!Number.isFinite(tuning.frequencyHz))
        throw new Error("Frequency must be finite");
      const frequencyHz = Math.max(
        FREQUENCY_CONTROL.min,
        Math.min(FREQUENCY_CONTROL.max, tuning.frequencyHz),
      );
      values.set(id, frequencyHz);
      return { frequencyHz };
    },
    reset(id: string): Tuning {
      const source = sourceFor(id);
      values.set(id, source.baselineHz);
      return { frequencyHz: source.baselineHz };
    },
  };
}
