import { type Patch, PRESETS, RecipeSchema } from "./recipe";

type Mode = "off" | "burn" | "charge" | "correction";
type Voice = {
  sources: AudioScheduledSourceNode[];
  output: GainNode;
  oscillator: OscillatorNode;
  filter: BiquadFilterNode;
  noiseFilter: BiquadFilterNode;
  noiseGain: GainNode;
  modulation: GainNode;
  pulse: OscillatorNode;
  pulseGain: GainNode;
};

/** A silent-on-construction, instance-local audition instrument. */
export function createSynth() {
  let context: AudioContext | undefined;
  let disposed = false;
  let patch = { ...PRESETS[0].patch };
  let mode: Mode = "off";
  let voice: Voice | undefined;
  let transient: Voice | undefined;

  function stopVoice(current: Voice) {
    current.output.disconnect();
    for (const source of current.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
  }

  function hardStop() {
    mode = "off";
    if (voice) stopVoice(voice);
    if (transient) stopVoice(transient);
    voice = undefined;
    transient = undefined;
  }

  function smooth(
    param: AudioParam,
    value: number,
    time: number,
    seconds = 0.025,
  ) {
    param.cancelAndHoldAtTime(time);
    param.setTargetAtTime(value, time, seconds);
  }

  function envelope(
    param: AudioParam,
    value: number,
    time: number,
    duration: number,
  ) {
    param.cancelAndHoldAtTime(time);
    param.linearRampToValueAtTime(value, time + duration);
  }

  function configure(
    current: Voice,
    currentMode: Exclude<Mode, "off">,
    time: number,
    initial: boolean,
  ) {
    const charge = currentMode === "charge";
    const correction = currentMode === "correction";
    const set = (param: AudioParam, value: number) => {
      if (initial) param.setValueAtTime(value, time);
      else smooth(param, value, time);
    };
    set(
      current.oscillator.frequency,
      patch.pitch * (charge ? 1.65 : correction ? 1.25 : 1),
    );
    set(
      current.filter.frequency,
      patch.tone * (charge ? 0.65 : correction ? 1.3 : 1),
    );
    set(current.noiseFilter.frequency, patch.tone);
    set(
      current.noiseGain.gain,
      patch.grit * (charge ? 0.35 : correction ? 0.85 : 0.65),
    );
    set(current.pulse.frequency, patch.rate * (charge ? 1.5 : 1));
    // The LFO only attenuates the signal, upstream of the independent envelope.
    set(current.modulation.gain, 1 - patch.pulse * 0.5);
    set(current.pulseGain.gain, patch.pulse * 0.5);
  }

  function makeVoice(
    ctx: AudioContext,
    currentMode: Exclude<Mode, "off">,
    time: number,
  ): Voice {
    const output = ctx.createGain();
    output.gain.setValueAtTime(0, time);
    output.connect(ctx.destination);
    const modulation = ctx.createGain();
    modulation.connect(output);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.8;
    filter.connect(modulation);
    const oscillator = ctx.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.connect(filter);

    // Fixed seed and a reusable loop make comparisons reproducible.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 0x12345678;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = (seed / 0x80000000 - 1) * 0.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.Q.value = 0.7;
    const noiseGain = ctx.createGain();
    noise.connect(noiseFilter).connect(noiseGain).connect(modulation);
    const pulse = ctx.createOscillator();
    const pulseGain = ctx.createGain();
    pulse.connect(pulseGain).connect(modulation.gain);
    const current = {
      sources: [oscillator, noise, pulse],
      output,
      oscillator,
      filter,
      noiseFilter,
      noiseGain,
      modulation,
      pulse,
      pulseGain,
    };
    configure(current, currentMode, time, true);
    for (const source of current.sources) source.start(time);
    return current;
  }

  function update() {
    if (!context || !voice || mode === "off") return;
    const t = context.currentTime;
    const scale = mode === "charge" ? 0.55 : mode === "correction" ? 0.65 : 1;
    configure(voice, mode, t, false);
    envelope(
      voice.output.gain,
      0.12 * patch.level ** 2 * scale,
      t,
      patch.attack,
    );
  }

  return {
    async unlock() {
      if (disposed) throw new Error("Synth is disposed");
      if (!context) {
        context = new AudioContext();
        context.addEventListener("statechange", () => {
          if (context?.state !== "running") hardStop();
        });
      }
      const ctx = context;
      if (ctx.state !== "running") await ctx.resume();
      if (disposed || ctx.state !== "running")
        throw new Error("Audio context could not resume");
    },
    setPatch(next: Patch) {
      patch = RecipeSchema.shape.patch.parse(next);
      update();
    },
    gate(next: Mode) {
      if (disposed || !context || context.state !== "running" || next === mode)
        return;
      mode = next;
      const t = context.currentTime;
      if (next === "off") {
        if (voice) envelope(voice.output.gain, 0, t, patch.release);
        return;
      }
      if (!voice) voice = makeVoice(context, next, t);
      update();
    },
    ignite() {
      if (disposed || !context || context.state !== "running") return;
      if (transient) stopVoice(transient);
      const ctx = context;
      const t = ctx.currentTime;
      const current = makeVoice(ctx, "burn", t);
      transient = current;
      const peak = t + patch.attack;
      const end = peak + patch.release;
      current.output.gain.linearRampToValueAtTime(
        0.12 * patch.level ** 2,
        peak,
      );
      current.output.gain.linearRampToValueAtTime(0, end);
      // A paid ignition drops into the recipe's fundamental, rather than a separate beep.
      current.oscillator.frequency.setValueAtTime(patch.pitch * 1.5, t);
      current.oscillator.frequency.exponentialRampToValueAtTime(
        patch.pitch,
        peak + Math.min(patch.release, 0.25),
      );
      current.sources[0].onended = () => {
        current.output.disconnect();
        for (const source of current.sources) source.disconnect();
        if (transient === current) transient = undefined;
      };
      for (const source of current.sources) source.stop(end + 0.01);
    },
    stop: hardStop,
    dispose() {
      if (disposed) return;
      disposed = true;
      hardStop();
      if (context && context.state !== "closed") void context.close();
    },
  };
}
