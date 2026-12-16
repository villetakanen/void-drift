import type { PropulsionInterval } from "../schemas/propulsion-voice";

// Audition starting points, not approved gameplay tuning: electrical 30,
// exhaust 45, motor 100, tonal 28; the other shapes follow issue #66.
const MAX_VOICES = 32;
const LOOP_SECONDS = 4;
const PEAK = 0.6; // Leaves 0.15 for the independent hull voice.

function hash(id: string): number {
  let value = 2166136261;
  for (let i = 0; i < id.length; i++)
    value = Math.imul(value ^ id.charCodeAt(i), 16777619);
  return value >>> 0;
}

function randomStream(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

type Envelope = {
  param: AudioParam;
  value: number;
  target: number;
  time: number;
  constant: number;
};

function retarget(
  envelope: Envelope,
  target: number,
  time: number,
  constant: number,
  reset = false,
) {
  if (!reset && envelope.target === target) return;
  const value = reset
    ? 0
    : envelope.target +
      (envelope.value - envelope.target) *
        Math.exp(-Math.max(0, time - envelope.time) / envelope.constant);
  envelope.param.cancelScheduledValues(time);
  envelope.param.setValueAtTime(value, time);
  envelope.param.setTargetAtTime(target, time, constant);
  Object.assign(envelope, { value, target, time, constant });
}

type Voice = {
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  output: Envelope;
  motor: Envelope;
  active: boolean;
};

/** Immediate Ion machinery only; the caller owns playback boundaries and hull decay. */
export function createIonVoices(
  context: AudioContext,
  destination: AudioNode,
): {
  update(interval: PropulsionInterval, at: number, baseline: boolean): void;
  dispose(): void;
} {
  const limiter = context.createWaveShaper();
  // Web Audio clamps outside the curve domain, so even coincident devices
  // cannot exceed this peak. No dynamics-compressor attack can overshoot it.
  limiter.curve = new Float32Array([-PEAK, PEAK]);
  limiter.connect(destination);
  const voices = new Map<string, Voice>();
  let disposed = false;

  function stop(voice: Voice) {
    for (const source of voice.sources) {
      source.stop();
      source.disconnect();
    }
    for (const node of voice.nodes) node.disconnect();
  }

  function makeVoice(id: string, at: number, position: number): Voice {
    const seed = hash(id);
    const random = randomStream(seed);
    const length = Math.ceil(context.sampleRate * LOOP_SECONDS);
    const noise = context.createBuffer(1, length, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = random() * 2 - 1;

    // Three short snaps per cluster, then a real gap. Keep both loop edges
    // silent so the repeating buffer cannot create an accidental click.
    const electrical = context.createBuffer(1, length, context.sampleRate);
    const snaps = electrical.getChannelData(0);
    let next = 0.06 + random() * 0.06;
    while (next < LOOP_SECONDS - 0.12) {
      for (let snap = 0; snap < 3; snap++) {
        const start = Math.floor(next * context.sampleRate);
        const amplitude = 0.7 + random() * 0.3;
        const count = Math.ceil(context.sampleRate * 0.012);
        for (let i = 0; i < count && start + i < length; i++) {
          const envelope =
            Math.min(1, i / 3) * Math.exp(-i / (context.sampleRate * 0.0017));
          snaps[start + i] += (random() * 2 - 1) * amplitude * envelope;
        }
        next += 0.012 + random() * 0.012;
      }
      next += 0.065 + random() * 0.075;
    }

    const output = context.createGain();
    output.gain.value = 0;
    output.connect(limiter);
    const noiseSource = context.createBufferSource();
    noiseSource.buffer = noise;
    noiseSource.loop = true;
    const exhaustFilter = context.createBiquadFilter();
    exhaustFilter.type = "lowpass";
    exhaustFilter.frequency.value = 2275;
    exhaustFilter.Q.value = 0.84;
    const exhaust = context.createGain();
    exhaust.gain.value = 0.45 * (0.08 + 65 * 0.002) * 0.9;
    noiseSource.connect(exhaustFilter).connect(exhaust).connect(output);
    const motorFilter = context.createBiquadFilter();
    motorFilter.type = "lowpass";
    motorFilter.frequency.value = 310;
    motorFilter.Q.value = 1.625;
    const motor = context.createGain();
    motor.gain.value = 0;
    noiseSource.connect(motorFilter).connect(motor).connect(output);

    const discharge = context.createBufferSource();
    discharge.buffer = electrical;
    discharge.loop = true;
    const dischargeFilter = context.createBiquadFilter();
    dischargeFilter.type = "bandpass";
    dischargeFilter.frequency.value = 2520;
    dischargeFilter.Q.value = 0.7;
    const electricalGain = context.createGain();
    electricalGain.gain.value = 0.3 * 0.85 * 0.58 * 0.65;
    discharge.connect(dischargeFilter).connect(electricalGain).connect(output);

    const tone = context.createOscillator();
    tone.type = "triangle";
    tone.frequency.value = 155 * (0.97 + (seed % 61) / 1000);
    const toneFilter = context.createBiquadFilter();
    toneFilter.type = "lowpass";
    toneFilter.frequency.value = 1200;
    const toneGain = context.createGain();
    toneGain.gain.value = 0.28 * 0.12;
    tone.connect(toneFilter).connect(toneGain).connect(output);

    // Simulation position avoids replaying an onset or missed snaps on recovery.
    const offset = ((position % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
    noiseSource.start(at, offset);
    discharge.start(at, offset);
    tone.start(at);
    return {
      sources: [noiseSource, discharge, tone],
      nodes: [
        output,
        exhaustFilter,
        exhaust,
        motorFilter,
        motor,
        dischargeFilter,
        electricalGain,
        toneFilter,
        toneGain,
      ],
      output: {
        param: output.gain,
        value: 0,
        target: 0,
        time: at,
        constant: 0.015,
      },
      motor: {
        param: motor.gain,
        value: 0,
        target: 0,
        time: at,
        constant: 0.015,
      },
      active: false,
    };
  }

  return {
    update(interval, at, baseline) {
      if (disposed) return;
      const time = Math.max(context.currentTime, at);
      const seen = new Set<string>();
      for (const outlet of interval.outlets) {
        if (
          outlet.family !== "ion" ||
          outlet.strength <= 0 ||
          outlet.load <= 0 ||
          seen.has(outlet.id)
        )
          continue;
        seen.add(outlet.id);
        let voice = voices.get(outlet.id);
        if (!voice) {
          if (voices.size >= MAX_VOICES) {
            const idle = [...voices].find(([, candidate]) => !candidate.active);
            if (!idle) continue;
            stop(idle[1]);
            voices.delete(idle[0]);
          }
          voice = makeVoice(outlet.id, time, interval.start);
          voices.set(outlet.id, voice);
        }
        voice.active = true;
        const size = Math.sqrt(outlet.strength);
        const level =
          Math.min(1, Math.sqrt(outlet.load)) * Math.min(1.5, size) * 0.65;
        const motorLevel = (0.2 + 65 * 0.004) * 1.1 * Math.min(2, size);
        retarget(voice.output, level, time, 0.015, baseline);
        retarget(voice.motor, motorLevel, time, 0.015, baseline);
      }
      for (const [id, voice] of voices) {
        if (seen.has(id)) continue;
        voice.active = false;
        retarget(voice.output, 0, time, 0.01, baseline);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const voice of voices.values()) stop(voice);
      voices.clear();
      limiter.disconnect();
    },
  };
}
