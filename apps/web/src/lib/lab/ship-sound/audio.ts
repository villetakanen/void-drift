import { z } from "zod";
import { type Patch, RecipeSchema } from "../sound-studio/recipe";
import { createDischarge } from "./discharge";
import { ionFamilyStrength } from "./ion-family";
import { type LayerKey, MIX_PRESETS, type Mix, MixSchema } from "./mixer";

export const HullSchema = z
  .object({
    weight: z.number().finite().min(0).max(1),
    settling: z.number().finite().min(0.1).max(8),
    ringing: z.number().finite().min(0).max(1),
    damping: z.number().finite().min(0.1).max(8),
    resonance: z.number().finite().min(80).max(1200),
    rattle: z.number().finite().min(0).max(1),
  })
  .strict();
export type Hull = z.infer<typeof HullSchema>;
export const HULL_CONTROLS: ReadonlyArray<{
  key: keyof Hull;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: "weight", label: "Weight", unit: "", min: 0, max: 1, step: 0.01 },
  {
    key: "settling",
    label: "Settling",
    unit: "s",
    min: 0.1,
    max: 8,
    step: 0.1,
  },
  { key: "ringing", label: "Ringing", unit: "", min: 0, max: 1, step: 0.01 },
  {
    key: "damping",
    label: "Ring decay",
    unit: "s",
    min: 0.1,
    max: 8,
    step: 0.1,
  },
  {
    key: "resonance",
    label: "Resonance",
    unit: "Hz",
    min: 80,
    max: 1200,
    step: 1,
  },
  { key: "rattle", label: "Rattle", unit: "", min: 0, max: 1, step: 0.01 },
];
export const HULL_PRESETS: ReadonlyArray<{ name: string; hull: Hull }> = [
  {
    name: "Loose plating",
    hull: {
      weight: 0.8,
      settling: 1.4,
      ringing: 0.28,
      damping: 0.7,
      resonance: 225,
      rattle: 0.7,
    },
  },
  {
    name: "Resonant frame",
    hull: {
      weight: 0.7,
      settling: 2,
      ringing: 0.45,
      damping: 1.2,
      resonance: 340,
      rattle: 0.2,
    },
  },
];
export type ShipDevice = {
  id: string;
  part: string;
  output: number;
  charge: number;
  ignited: boolean;
};
export type Solo = "all" | "machinery" | "hull" | { device: string };
export type ShipAudioConfig = {
  hull?: Hull;
  ionTake?: 0 | 1 | 2;
  patch?: Patch | null;
  solo?: Solo;
  mix?: Mix;
  soloLayer?: LayerKey | null;
};

const clamp = (n: number) =>
  Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function smooth(p: AudioParam, value: number, t: number, tau = 0.025) {
  p.cancelAndHoldAtTime(t);
  p.setTargetAtTime(value, t, tau);
}

// Each tick renews a finite envelope; a stopped simulation cannot leave a voice sounding.
function envelope(
  p: AudioParam,
  value: number,
  t: number,
  attack: number,
  release: number,
) {
  smooth(p, value, t, attack);
  p.setTargetAtTime(0, t + 0.1, release / 5);
  p.setValueAtTime(0, t + 0.1 + release);
}
type Voice = {
  part: string;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  gain: GainNode;
  bus: GainNode;
  tone: OscillatorNode;
  filter: BiquadFilterNode;
  noiseGain: GainNode;
  noiseFilter: BiquadFilterNode;
  previous: number;
  idleSince?: number;
  ion?: {
    electrical: GainNode;
    tonal: GainNode;
    exhaust: GainNode;
    exhaustFilter: BiquadFilterNode;
    exhaustSource: AudioBufferSourceNode;
    motor: GainNode;
    motorFilter: BiquadFilterNode;
    motorSource: AudioBufferSourceNode;
    discharge: ReturnType<typeof createDischarge>;
    flutter: GainNode;
    loadVariation: GainNode;
  };
};

/** Lab-only instrument. Call unlock from a gesture, tick exactly once per simulation step. */
export function createShipAudio(
  createContext: () => AudioContext = () => new AudioContext(),
) {
  let ctx: AudioContext | undefined;
  let disposed = false;
  let generation = 0;
  let hull = { ...HULL_PRESETS[0].hull };
  let ionTake: 0 | 1 | 2 = 0;
  let patch: Patch | null = null;
  let solo: Solo = "all";
  let mix = MixSchema.parse(MIX_PRESETS[0].mix);
  let soloLayer: LayerKey | null = null;
  let rumble = 0;
  let ring = 0;
  let master: GainNode | undefined;
  let hullBus: GainNode | undefined;
  let lowGain: GainNode | undefined;
  let ringGain: GainNode | undefined;
  let rattleGain: GainNode | undefined;
  let ringFilter: BiquadFilterNode | undefined;
  let ringFilter2: BiquadFilterNode | undefined;
  let sharedSources: AudioScheduledSourceNode[] = [];
  let sharedNodes: AudioNode[] = [];
  const voices = new Map<string, Voice>();
  const transients = new Set<{
    source: AudioScheduledSourceNode;
    nodes: AudioNode[];
    voice?: Voice;
  }>();
  let noiseBuffers: AudioBuffer[] = [];
  let dischargeBuffers: AudioBuffer[] = [];
  // Retain stream position when idle jets are retired or unrelated controls change.
  const dischargeStreams = new Map<
    string,
    ReturnType<typeof createDischarge>
  >();

  function stopSource(source: AudioScheduledSourceNode) {
    source.onended = null;
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source.disconnect();
  }
  function clear() {
    master?.disconnect();
    for (const v of voices.values()) {
      for (const s of v.sources) stopSource(s);
      for (const n of v.nodes) n.disconnect();
    }
    voices.clear();
    for (const s of sharedSources) stopSource(s);
    for (const n of sharedNodes) n.disconnect();
    for (const t of transients) {
      stopSource(t.source);
      for (const n of t.nodes) n.disconnect();
    }
    transients.clear();
    sharedSources = [];
    sharedNodes = [];
    noiseBuffers = [];
    dischargeBuffers = [];
    dischargeStreams.clear();
    master = undefined;
    hullBus = undefined;
    lowGain = undefined;
    ringGain = undefined;
    rattleGain = undefined;
    ringFilter = undefined;
    ringFilter2 = undefined;
    rumble = 0;
    ring = 0;
  }
  function build() {
    if (!ctx || master) return;
    const c = ctx;
    master = c.createGain();
    master.gain.value = 0.35;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    master.connect(limiter).connect(c.destination);
    sharedNodes.push(limiter);
    // The three loops contain different deterministic sparse crackle distributions.
    noiseBuffers = [0, 1, 2].map((take) => {
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const a = b.getChannelData(0);
      let seed = 0x12345678 + take * 7919;
      let crackle = 0;
      let body = 0;
      for (let i = 0; i < a.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const x = seed / 0x80000000 - 1;
        // Independent high bits determine events; the sample itself supplies polarity.
        if ((seed & 65535) < [90, 300, 35][take])
          crackle += x * [0.55, 0.4, 0.95][take];
        crackle *= [0.91, 0.94, 0.98][take];
        body += (x - body) * 0.025;
        a[i] = Math.max(-1, Math.min(1, x * 0.14 + body * 0.7 + crackle));
      }
      return b;
    });
    // Short, finite noise impulses with an explicit zero tail; never a noise bed.
    dischargeBuffers = [0, 1, 2].map((take) => {
      const buffer = c.createBuffer(
        1,
        Math.ceil(c.sampleRate * 0.018),
        c.sampleRate,
      );
      const data = buffer.getChannelData(0);
      let seed = 0x791234 + take * 7919;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const x = seed / 0x80000000 - 1;
        const seconds = i / c.sampleRate;
        data[i] =
          x * Math.min(1, i / 3) * Math.exp(-seconds / (0.0015 + take * 0.001));
      }
      data[data.length - 1] = 0;
      return buffer;
    });
    // A single reusable turbulent loop, independent of the sparse discharge loops.
    const turbulent = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const samples = turbulent.getChannelData(0);
    let turbulenceSeed = 0x91827364;
    for (let i = 0; i < samples.length; i++) {
      turbulenceSeed = (Math.imul(turbulenceSeed, 1664525) + 1013904223) >>> 0;
      samples[i] = turbulenceSeed / 0x80000000 - 1;
    }
    noiseBuffers.push(turbulent);
    hullBus = c.createGain();
    hullBus.gain.value =
      !soloLayer && (solo === "all" || solo === "hull") ? 1 : 0;
    hullBus.connect(master);
    sharedNodes.push(hullBus);
    const low = c.createBufferSource();
    low.buffer = noiseBuffers[2];
    low.loop = true;
    const lowFilter = c.createBiquadFilter();
    lowFilter.type = "lowpass";
    lowFilter.frequency.value = 180;
    lowGain = c.createGain();
    lowGain.gain.value = 0;
    low.connect(lowFilter).connect(lowGain).connect(hullBus);
    const metal = c.createBufferSource();
    metal.buffer = noiseBuffers[0];
    metal.loop = true;
    ringFilter = c.createBiquadFilter();
    ringFilter.type = "bandpass";
    ringFilter.frequency.value = hull.resonance;
    ringFilter.Q.value = 5;
    ringFilter2 = c.createBiquadFilter();
    ringFilter2.type = "bandpass";
    ringFilter2.frequency.value = hull.resonance * 1.73;
    ringFilter2.Q.value = 7;
    ringGain = c.createGain();
    ringGain.gain.value = 0;
    metal.connect(ringFilter).connect(ringGain);
    metal.connect(ringFilter2).connect(ringGain);
    ringGain.connect(hullBus);
    const noise = c.createBufferSource();
    noise.buffer = noiseBuffers[1];
    noise.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 550;
    filter.Q.value = 1.4;
    rattleGain = c.createGain();
    rattleGain.gain.value = 0;
    noise.connect(filter).connect(rattleGain).connect(hullBus);
    sharedSources.push(low, metal, noise);
    sharedNodes.push(
      lowFilter,
      lowGain,
      ringFilter,
      ringFilter2,
      ringGain,
      filter,
      rattleGain,
    );
    for (const s of sharedSources) s.start();
  }
  function makeVoice(id: string, part: string): Voice | undefined {
    const c = ctx;
    if (!c || !master) return;
    const family =
      part === "plasma"
        ? "plasma"
        : part === "fusion"
          ? "fusion"
          : ionFamilyStrength(part) > 0
            ? "ion"
            : "stabilizers";
    const bus = c.createGain();
    bus.gain.value = audible(id, part) ? 1 : 0;
    bus.connect(master);
    const output = c.createGain();
    output.gain.value = 0;
    output.connect(bus);
    const osc = c.createOscillator();
    osc.type = family === "plasma" ? "sawtooth" : "triangle";
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    const noise = c.createBufferSource();
    noise.buffer = noiseBuffers[family === "ion" ? 0 : 1];
    noise.loop = true;
    noise.playbackRate.value = 0.96 + (hash(id) % 81) / 1000;
    const nf = c.createBiquadFilter();
    nf.type = "bandpass";
    nf.Q.value = 0.7;
    const ng = c.createGain();
    const toneGain = c.createGain();
    toneGain.gain.value = 0.12;
    osc.connect(filter).connect(toneGain).connect(output);
    if (family !== "ion") noise.connect(nf);
    nf.connect(ng).connect(family === "ion" ? bus : output);
    const variation = 0.97 + (hash(id) % 61) / 1000;
    osc.frequency.value =
      (patch?.pitch ??
        (family === "plasma"
          ? 110
          : family === "fusion"
            ? 58
            : family === "stabilizers"
              ? 300
              : 155)) * variation;
    filter.frequency.value = patch?.tone ?? (family === "plasma" ? 700 : 1200);
    nf.frequency.value = patch?.tone ?? (family === "plasma" ? 1300 : 2100);
    ng.gain.value = patch?.grit ?? (family === "plasma" ? 1 : 0.85);
    const sources: AudioScheduledSourceNode[] = [osc, noise];
    const nodes: AudioNode[] = [bus, output, filter, toneGain, nf, ng];
    let ion: Voice["ion"];
    if (family === "ion") {
      const streamKey = `${id}:${part}`;
      let discharge = dischargeStreams.get(streamKey);
      if (!discharge) {
        discharge = createDischarge(hash(streamKey));
        // Bound retained streams even if a bench supplies changing device IDs.
        if (dischargeStreams.size >= 64) {
          const oldest = dischargeStreams.keys().next().value;
          if (oldest !== undefined) dischargeStreams.delete(oldest);
        }
        dischargeStreams.set(streamKey, discharge);
      }
      const offset = (hash(id) % 1900) / 1000;
      const exhaustSource = c.createBufferSource();
      exhaustSource.buffer = noiseBuffers[3];
      exhaustSource.loop = true;
      const exhaustFilter = c.createBiquadFilter();
      exhaustFilter.type = "lowpass";
      const exhaust = c.createGain();
      const exhaustMotion = c.createGain();
      exhaustMotion.gain.value = 0.75;
      const flutterOsc = c.createOscillator();
      flutterOsc.frequency.value = 7 + (hash(id) % 30) / 10;
      const flutter = c.createGain();
      flutterOsc.connect(flutter).connect(exhaustMotion.gain);
      exhaustSource
        .connect(exhaustFilter)
        .connect(exhaustMotion)
        .connect(exhaust)
        .connect(output);
      const motorSource = c.createBufferSource();
      motorSource.buffer = noiseBuffers[3];
      motorSource.loop = true;
      const motorFilter = c.createBiquadFilter();
      motorFilter.type = "lowpass";
      const motor = c.createGain();
      const motorMotion = c.createGain();
      motorMotion.gain.value = 0.75;
      const loadOsc = c.createOscillator();
      loadOsc.frequency.value = 2.3 + (hash(id) % 17) / 10;
      const loadVariation = c.createGain();
      loadOsc.connect(loadVariation).connect(motorMotion.gain);
      motorSource
        .connect(motorFilter)
        .connect(motorMotion)
        .connect(motor)
        .connect(output);
      exhaustSource.start(0, offset);
      motorSource.start(0, (offset + 0.73) % 2);
      flutterOsc.start();
      loadOsc.start();
      sources.push(exhaustSource, motorSource, flutterOsc, loadOsc);
      nodes.push(
        exhaustFilter,
        exhaustMotion,
        flutter,
        exhaust,
        motorFilter,
        motorMotion,
        loadVariation,
        motor,
      );
      ion = {
        electrical: ng,
        tonal: toneGain,
        exhaust,
        exhaustFilter,
        exhaustSource,
        motor,
        motorFilter,
        motorSource,
        discharge,
        flutter,
        loadVariation,
      };
    }
    osc.start();
    noise.start(0, (hash(id) % 1900) / 1000);
    const voice: Voice = {
      part,
      sources,
      nodes,
      gain: output,
      bus,
      tone: osc,
      filter,
      noiseGain: ng,
      noiseFilter: nf,
      previous: 0,
      ion,
    };
    if (ion) updateIon(id, voice, c.currentTime, true);
    return voice;
  }
  function updateIon(id: string, v: Voice, t: number, initial = false) {
    const ion = v.ion;
    if (!ion) return;
    const set = (param: AudioParam, value: number, time: number) => {
      if (initial) param.value = value;
      else smooth(param, value, time);
    };
    const control = (
      layer: LayerKey,
      key: string,
      fallback: number,
      min = 0,
      max = 100,
    ) => Math.max(min, Math.min(max, mix[layer].controls[key] ?? fallback));
    const level = (layer: LayerKey) => {
      const item = mix[layer];
      if (soloLayer !== null)
        return soloLayer === layer ? (item.level || 100) / 100 : 0;
      return item.muted ? 0 : item.level / 100;
    };
    const strength = ionFamilyStrength(v.part);
    // Relative to the light ion: small jets are restrained, heavy drives gain body.
    const size = Math.sqrt(strength);
    const sharpness = control("electrical", "sharpness", 50);
    const intensity = control(
      "electrical",
      "energy",
      mix.electrical.controls.intensity ?? 50,
    );
    set(
      ion.electrical.gain,
      (level("electrical") * (patch?.grit ?? 0.85) * intensity * 0.58 * size) /
        50,
      t,
    );
    set(v.noiseFilter.frequency, 2100 * (0.5 + sharpness / 100), t);
    set(v.noiseFilter.Q, 0.7, t);
    set(ion.tonal.gain, level("tonal") * 0.12 * size, t);
    set(
      v.tone.frequency,
      (patch?.pitch ?? control("tonal", "pitch", 155, 40, 600)) *
        (0.97 + (hash(id) % 61) / 1000),
      t,
    );
    set(
      v.filter.frequency,
      patch?.tone ?? control("tonal", "tone", 1200, 200, 6000),
      t,
    );
    const pressure = control("exhaust", "pressure", 65);
    const turbulence = control("exhaust", "turbulence", 60);
    const brightness = control("exhaust", "brightness", 55);
    const flutter = control("exhaust", "flutter", 45);
    set(
      ion.exhaust.gain,
      level("exhaust") * (0.08 + pressure * 0.002) * size * 0.9,
      t,
    );
    set(ion.exhaustFilter.frequency, 350 + brightness * 35, t);
    set(ion.exhaustFilter.Q, 0.3 + turbulence * 0.009, t);
    set(ion.flutter.gain, flutter * 0.0025, t);
    const weight = control("motor", "weight", 65);
    const roughness = control("motor", "roughness", 60);
    const variation = control("motor", "loadVariation", 50);
    const resonance = control("motor", "resonance", 45);
    set(
      ion.motor.gain,
      level("motor") * (0.2 + weight * 0.004) * strength * 1.1,
      t,
    );
    set(ion.motorFilter.frequency, 70 + roughness * 4, t);
    set(ion.motorFilter.Q, 0.5 + resonance * 0.025, t);
    set(ion.loadVariation.gain, variation * 0.0025, t);
  }
  function dischargeTick(voice: Voice, output: number, t: number) {
    const ion = voice.ion;
    if (!ctx || !ion) return;
    const controls = mix.electrical.controls;
    if (output <= 0) {
      for (const item of transients) {
        if (item.voice !== voice) continue;
        stopSource(item.source);
        for (const node of item.nodes) node.disconnect();
        transients.delete(item);
      }
    }
    const offsets = ion.discharge.step(
      output,
      ionFamilyStrength(voice.part),
      controls.density ?? 50,
      controls.clusterSize ?? 50,
      controls.irregularity ?? 50,
    );
    for (const offset of offsets) {
      // Shared hard cap includes ignition reports. Sources are finite and never loop.
      if (transients.size >= 64) break;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = dischargeBuffers[ionTake];
      source.playbackRate.value = 0.8 + (controls.sharpness ?? 50) * 0.012;
      gain.gain.value =
        (0.7 + ion.discharge.random() * 0.3) *
        Math.sqrt(output) *
        0.65 *
        (patch?.level ?? 1);
      source.connect(gain).connect(voice.noiseFilter);
      const item = { source, nodes: [gain], voice };
      transients.add(item);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        transients.delete(item);
      };
      source.start(t + offset);
    }
  }
  function report(part: string, voice: Voice) {
    if (!ctx || !master) return;
    // Hard cap keeps rapid retriggering bounded, including while tails overlap.
    if (transients.size >= 16) return;
    const c = ctx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = part === "fusion" ? "sine" : "triangle";
    osc.frequency.value = part === "fusion" ? 62 : 170;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(
      part === "fusion" ? 0.24 : 0.12,
      t + 0.006,
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      t + (part === "fusion" ? 0.25 : 0.12),
    );
    osc.connect(gain).connect(voice.bus);
    const item = { source: osc, nodes: [gain] };
    transients.add(item);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      transients.delete(item);
    };
    osc.start(t);
    osc.stop(t + 0.27);
  }
  function audible(id: string, part: string) {
    const ion = ionFamilyStrength(part) > 0;
    return (
      (!soloLayer || ion) &&
      (solo === "all" ||
        solo === "machinery" ||
        (typeof solo === "object" && solo.device === id))
    );
  }
  return {
    async unlock() {
      if (disposed) throw new Error("Ship audio is disposed");
      const token = generation;
      ctx ??= createContext();
      const c = ctx;
      if (c.state !== "running") await c.resume();
      if (disposed || token !== generation || c.state !== "running") return;
      build();
    },
    pause() {
      generation++;
      if (ctx?.state === "running") void ctx.suspend();
    },
    reset() {
      generation++;
      clear();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      generation++;
      clear();
      if (ctx && ctx.state !== "closed") void ctx.close();
    },
    configure(next: ShipAudioConfig) {
      if (next.hull) hull = HullSchema.parse(next.hull);
      if (next.mix !== undefined) mix = MixSchema.parse(next.mix);
      if (next.soloLayer !== undefined)
        soloLayer = z
          .enum(["electrical", "exhaust", "motor", "tonal"])
          .nullable()
          .parse(next.soloLayer);
      const oldTake = ionTake;
      if (next.ionTake !== undefined)
        ionTake = z
          .union([z.literal(0), z.literal(1), z.literal(2)])
          .parse(next.ionTake);
      if (next.patch !== undefined)
        patch =
          next.patch === null
            ? null
            : RecipeSchema.shape.patch.parse(next.patch);
      if (next.solo !== undefined)
        solo = z
          .union([
            z.enum(["all", "machinery", "hull"]),
            z.object({ device: z.string() }).strict(),
          ])
          .parse(next.solo);
      if (!ctx || !master) return;
      const t = ctx.currentTime;
      if (hullBus)
        smooth(
          hullBus.gain,
          !soloLayer && (solo === "all" || solo === "hull") ? 1 : 0,
          t,
        );
      if (ringFilter) smooth(ringFilter.frequency, hull.resonance, t);
      if (ringFilter2) smooth(ringFilter2.frequency, hull.resonance * 1.73, t);
      for (const [id, v] of voices) {
        if (v.ion) {
          updateIon(id, v, t);
          smooth(v.bus.gain, audible(id, v.part) ? 1 : 0, t);
          continue;
        }
        const family =
          v.part === "plasma"
            ? 110
            : v.part === "fusion"
              ? 58
              : v.part === "stabilizers"
                ? 300
                : 155;
        smooth(
          v.tone.frequency,
          (patch?.pitch ?? family) * (0.97 + (hash(id) % 61) / 1000),
          t,
        );
        smooth(
          v.filter.frequency,
          patch?.tone ?? (v.part === "plasma" ? 700 : 1200),
          t,
        );
        smooth(
          v.noiseFilter.frequency,
          patch?.tone ?? (v.part === "plasma" ? 1300 : 2100),
          t,
        );
        smooth(
          v.noiseGain.gain,
          patch?.grit ?? (v.part === "plasma" ? 1 : 0.85),
          t,
        );
        if (
          ionTake !== oldTake &&
          v.part !== "plasma" &&
          v.part !== "fusion" &&
          v.part !== "stabilizers"
        ) {
          const previousNoise = v.sources[1];
          if (previousNoise) stopSource(previousNoise);
          const noise = ctx.createBufferSource();
          noise.buffer = noiseBuffers[ionTake];
          noise.loop = true;
          noise.playbackRate.value = 0.96 + (hash(id) % 81) / 1000;
          noise.connect(v.noiseFilter);
          noise.start(0, (hash(id) % 1900) / 1000);
          v.sources[1] = noise;
        }
        smooth(v.bus.gain, audible(id, v.part) ? 1 : 0, t);
      }
    },
    tick(devices: readonly ShipDevice[]) {
      if (ctx?.state !== "running") return;
      build();
      const t = ctx.currentTime;
      let load = 0;
      let impulse = 0;
      const seen = new Set<string>();
      for (const d of devices.slice(0, 16)) {
        if (seen.has(d.id)) continue;
        seen.add(d.id);
        let v = voices.get(d.id);
        if (v && v.part !== d.part) {
          for (const s of v.sources) stopSource(s);
          for (const n of v.nodes) n.disconnect();
          voices.delete(d.id);
          v = undefined;
        }
        // Do not run full ion graphs for idle correction jets. Retain the graph
        // briefly after release so rapid taps still have a smooth tail.
        if (d.part === "stabilizers" && clamp(d.output) === 0) {
          if (!v) continue;
          v.idleSince ??= t;
          if (t - v.idleSince > 0.5) {
            for (const s of v.sources) stopSource(s);
            for (const n of v.nodes) n.disconnect();
            voices.delete(d.id);
            continue;
          }
        } else if (v) v.idleSince = undefined;
        if (!v) {
          v = makeVoice(d.id, d.part);
          if (!v) continue;
          voices.set(d.id, v);
        }
        const output = clamp(d.output);
        if (v.ion) dischargeTick(v, output, t);
        const charge = clamp(d.charge);
        const strength = ionFamilyStrength(d.part) || 1;
        load += output * strength;
        impulse +=
          (Math.max(0, output - v.previous) * 0.5 + (d.ignited ? 0.8 : 0)) *
          strength;
        const level = Math.max(
          Math.sqrt(output),
          d.part === "plasma" ? charge * 0.12 : 0,
        );
        envelope(
          v.gain.gain,
          level * 0.65 * (patch?.level ?? 1),
          t,
          output > v.previous ? 0.015 : 0.04,
          0.25,
        );
        if (
          (d.part === "plasma" && output > 0 && v.previous === 0) ||
          (d.part === "fusion" && d.ignited)
        )
          report(d.part, v);
        v.previous = output;
      }
      for (const [id, v] of voices)
        if (!seen.has(id)) {
          for (const s of v.sources) stopSource(s);
          for (const n of v.nodes) n.disconnect();
          voices.delete(id);
        }
      const target = 1 - Math.exp(-load * 0.65);
      rumble +=
        (target - rumble) *
        (1 - Math.exp(-1 / (60 * (target > rumble ? 0.7 : hull.settling))));
      ring = Math.min(
        1,
        ring * Math.exp(-1 / (60 * hull.damping)) +
          (1 - ring) * (1 - Math.exp(-impulse)),
      );
      if (lowGain)
        envelope(
          lowGain.gain,
          rumble * hull.weight * 2.4,
          t,
          0.03,
          hull.settling,
        );
      if (ringGain)
        envelope(
          ringGain.gain,
          ring * hull.ringing * 1.5,
          t,
          0.03,
          hull.damping,
        );
      if (rattleGain)
        envelope(
          rattleGain.gain,
          (rumble * 0.5 + ring * 0.5) * hull.rattle * 1.0,
          t,
          0.03,
          Math.max(hull.settling, hull.damping),
        );
    },
    get meters() {
      return { rumble, ring };
    },
  };
}
