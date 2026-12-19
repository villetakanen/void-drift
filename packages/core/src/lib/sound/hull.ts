import type { PropulsionInterval } from "../schemas/propulsion-voice";

// The final waveshaper bounds this voice to 0.15 peak, independent of the
// number of outlets or coincident resonances. The caller still owns mix headroom.
const PEAK = 0.15;

/** One shared structural response. Dispose and recreate at playback boundaries. */
export function createHullVoice(
  context: AudioContext,
  destination: AudioNode,
): {
  update(interval: PropulsionInterval, at: number, baseline: boolean): void;
  dispose(): void;
} {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 2,
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  let seed = 0x91827364;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 0x80000000 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const limiter = context.createWaveShaper();
  limiter.curve = new Float32Array([-PEAK, PEAK]);
  limiter.connect(destination);

  function layer(type: BiquadFilterType, frequency: number, q: number) {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(limiter);
    return { filter, gain };
  }
  const low = layer("lowpass", 180, 0.7);
  const metal = layer("bandpass", 225, 5);
  const overtone = layer("bandpass", 389, 7);
  const rattle = layer("bandpass", 550, 1.4);
  source.start();

  let rumble = 0;
  let ring = 0;
  let previous = new Map<string, number>();
  let disposed = false;

  return {
    update(interval, at, baseline) {
      if (disposed) return;
      if (baseline) {
        rumble = 0;
        ring = 0;
        previous.clear();
      }
      let load = 0;
      let impulse = 0;
      const current = new Map<string, number>();
      for (const outlet of interval.outlets) {
        if (outlet.family !== "ion") continue;
        const work = outlet.load * outlet.strength;
        current.set(outlet.id, work);
        load += work;
        if (!baseline)
          impulse += Math.max(0, work - (previous.get(outlet.id) ?? 0));
      }
      previous = current;
      const target = 1 - Math.exp(-load * 0.65);
      const time = target > rumble ? 0.7 : 1.4;
      rumble += (target - rumble) * (1 - Math.exp(-interval.duration / time));
      ring *= Math.exp(-interval.duration / 0.7);
      ring += (1 - ring) * (1 - Math.exp(-impulse));
      // Retarget from the current automated value, not the previous target.
      for (const [param, value] of [
        [low.gain.gain, rumble * 0.22],
        [metal.gain.gain, ring * 0.12],
        [overtone.gain.gain, ring * 0.08],
        [rattle.gain.gain, (rumble + ring) * 0.05],
      ] as const) {
        if (baseline) {
          param.cancelScheduledValues(at);
          param.setValueAtTime(0, at);
        } else {
          param.cancelAndHoldAtTime(at);
        }
        param.setTargetAtTime(value, at, 0.015);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      source.stop();
      source.disconnect();
      for (const node of [low, metal, overtone, rattle]) {
        node.filter.disconnect();
        node.gain.disconnect();
      }
      limiter.disconnect();
      previous.clear();
    },
  };
}
