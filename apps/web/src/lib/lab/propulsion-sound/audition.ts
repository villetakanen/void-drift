import { PARTS } from "@void-drift/mode-a";
import {
  createTuning,
  type Sequence,
  SOURCES,
  type Source,
  type Tuning,
} from "./model";

export interface PlayingRun {
  source: Source;
  sequence: Sequence;
  /** AudioContext clock seconds; use currentTime - startedAt for visual phase feedback. */
  startedAt: number;
}

/** Construct silently. Call audition directly from a user gesture and dispose on navigation. */
export function createPropulsionAudition(
  createContext: () => AudioContext = () => new AudioContext(),
) {
  const tuning = createTuning();
  let context: AudioContext | undefined;
  let active:
    | {
        gain: GainNode;
        nodes: AudioNode[];
        oscillators: OscillatorNode[];
        playing: PlayingRun;
      }
    | undefined;
  let generation = 0;
  let disposed = false;

  function stop() {
    generation++;
    if (!active) return;
    // Disconnect first, including future scheduled sources and release tails.
    active.gain.disconnect();
    for (const oscillator of active.oscillators) {
      try {
        oscillator.stop();
      } catch {
        /* Already ended. */
      }
    }
    for (const node of active.nodes) node.disconnect();
    active = undefined;
  }

  async function audition(
    sourceId: string,
    sequenceId: string,
  ): Promise<PlayingRun | undefined> {
    if (disposed) throw new Error("Audition has been disposed");
    const source = SOURCES.find((item) => item.id === sourceId);
    if (!source) throw new Error(`Unknown propulsion source: ${sourceId}`);
    const sequence = source.sequences.find((item) => item.id === sequenceId);
    if (!sequence) throw new Error(`Unknown sequence: ${sequenceId}`);
    stop();
    const token = generation;
    context ??= createContext();
    const audio = context;
    if (audio.state !== "running") await audio.resume();
    if (disposed || token !== generation || audio.state !== "running")
      return undefined;
    const startedAt = audio.currentTime + 0.02;
    const master = audio.createGain();
    master.gain.value = 0.24;
    master.connect(audio.destination);
    const playing: PlayingRun = { source, sequence, startedAt };
    const run = {
      gain: master,
      nodes: [master] as AudioNode[],
      oscillators: [] as OscillatorNode[],
      playing,
    };
    active = run;
    const hz = tuning.get(sourceId).frequencyHz;

    function voice(
      start: number,
      end: number,
      frequency: number,
      type: OscillatorType,
      level: number,
      release: number,
      rising = false,
    ) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      run.nodes.push(oscillator, gain);
      run.oscillators.push(oscillator);
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startedAt + start);
      if (rising)
        oscillator.frequency.linearRampToValueAtTime(
          frequency * (1 + (0.8 * (end - start)) / PARTS.plasma.chargeSeconds),
          startedAt + end,
        );
      gain.gain.setValueAtTime(0, startedAt + start);
      gain.gain.linearRampToValueAtTime(
        level,
        startedAt + Math.min(end, start + 0.025),
      );
      gain.gain.setValueAtTime(level, startedAt + end);
      gain.gain.linearRampToValueAtTime(0, startedAt + end + release);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(startedAt + start);
      oscillator.stop(startedAt + end + release + 0.01);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
        ended.add(oscillator);
        if (
          active === run &&
          run.oscillators.every((item) => ended.has(item))
        ) {
          master.disconnect();
        }
      };
    }
    const ended = new Set<OscillatorNode>();
    for (const phase of sequence.phases) {
      if (phase.kind === "correction")
        voice(phase.start, phase.end, hz, "square", 0.22, 0.05);
      if (phase.kind === "charge")
        voice(phase.start, phase.end, hz * 2, "sine", 0.22, 0.025, true);
      if (phase.kind === "burn") {
        voice(
          phase.start,
          phase.end,
          hz,
          source.family === "plasma" ? "sawtooth" : "triangle",
          0.25,
          0.16,
        );
        voice(phase.start, phase.end, hz * 2.01, "sine", 0.08, 0.16);
      }
      if (phase.kind === "ignition")
        voice(phase.start, phase.start + 0.055, hz, "sawtooth", 0.35, 0.16);
    }
    // An interrupted audio session must not resume a stale scheduled run.
    audio.onstatechange = () => {
      if (audio.state !== "running") stop();
    };
    return playing;
  }

  return {
    tuning,
    audition,
    stop,
    /** Elapsed audio-clock seconds for an active run, or undefined when stopped/ended. */
    elapsed(run: PlayingRun) {
      if (!active || !context || active.playing !== run) return undefined;
      const elapsed = Math.max(0, context.currentTime - run.startedAt);
      if (elapsed >= run.sequence.duration) {
        stop();
        return undefined;
      }
      return elapsed;
    },
    reset(sourceId: string): Tuning {
      stop();
      return tuning.reset(sourceId);
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      if (context) {
        context.onstatechange = null;
        await context.close();
      }
    },
  };
}
