import { STEP } from "@void-drift/mode-a";

/** Per-device simulation-step stream. Offsets never extend beyond the current step. */
export function createDischarge(seed: number) {
  let randomState = seed >>> 0;
  let next = 0;
  let remaining = 0;
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 0x100000000;
  };
  return {
    step(
      output: number,
      strength: number,
      density: number,
      clusterSize: number,
      irregularity: number,
    ): number[] {
      if (output <= 0 || density <= 0 || strength <= 0) {
        next = 0;
        remaining = 0;
        return [];
      }
      const offsets: number[] = [];
      const rate =
        45 * (density / 100) * Math.sqrt(strength) * Math.sqrt(output);
      while (next < STEP && offsets.length < 8) {
        offsets.push(next);
        if (remaining === 0)
          remaining = Math.max(1, Math.round(1 + clusterSize / 25));
        remaining--;
        const variation = 1 + (random() * 2 - 1) * (irregularity / 100) * 0.6;
        // Short intra-cluster intervals, balanced by an actual inter-cluster gap.
        const multiplier =
          remaining > 0 ? 0.45 : 1 + 0.55 * Math.round(clusterSize / 25);
        next += Math.max(0.003, (multiplier * variation) / rate);
      }
      next = Math.max(0, next - STEP);
      return offsets;
    },
    random,
  };
}
