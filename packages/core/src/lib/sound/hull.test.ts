import { describe, expect, it, vi } from "vitest";
import type { PropulsionOutlet } from "../schemas/propulsion-voice";
import { createHullVoice } from "./hull";

function fixture() {
  const gains: {
    gain: {
      value: number;
      cancelAndHoldAtTime: ReturnType<typeof vi.fn>;
      cancelScheduledValues: ReturnType<typeof vi.fn>;
      setValueAtTime: ReturnType<typeof vi.fn>;
      setTargetAtTime: ReturnType<typeof vi.fn>;
    };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const node = () => ({
    connect: vi.fn().mockReturnThis(),
    disconnect: vi.fn(),
  });
  const source = {
    ...node(),
    buffer: null,
    loop: false,
    start: vi.fn(),
    stop: vi.fn(),
  };
  const shaper = { ...node(), curve: null as Float32Array | null };
  const context = {
    sampleRate: 100,
    createBuffer: () => ({ getChannelData: () => new Float32Array(200) }),
    createBufferSource: () => source,
    createWaveShaper: () => shaper,
    createBiquadFilter: () => ({
      ...node(),
      frequency: { value: 0 },
      Q: { value: 0 },
      type: "",
    }),
    createGain: () => {
      const gain = {
        ...node(),
        gain: {
          value: 0,
          cancelAndHoldAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
        },
      };
      gains.push(gain);
      return gain;
    },
  };
  const voice = createHullVoice(
    context as unknown as AudioContext,
    node() as unknown as AudioNode,
  );
  let t = 0;
  function update(
    outlets: PropulsionOutlet[],
    duration = 0.1,
    baseline = false,
  ) {
    voice.update({ start: t, duration, outlets }, t, baseline);
    t += duration;
    return gains.map(
      (g) => g.gain.setTargetAtTime.mock.lastCall?.[0] as number,
    );
  }
  return { voice, update, gains, source, shaper };
}
const ion = (id: string, load = 1, strength = 1): PropulsionOutlet => ({
  id,
  family: "ion",
  load,
  strength,
});

describe("shared hull voice", () => {
  it("adds closely spaced impulses while retaining rumble across handover and powerless requests", () => {
    const f = fixture();
    const first = f.update([ion("a")]);
    const settling = f.update([ion("a", 0)]);
    expect(settling[0]).toBeLessThan(first[0]);
    const second = f.update([ion("b")]);
    expect(second[0]).toBeGreaterThan(settling[0]);
    expect(second[1]).toBeGreaterThan(first[1]);
    const powerless = f.update([
      ion("b", 0),
      { ...ion("other"), family: "other" },
    ]);
    expect(powerless[0]).toBeLessThan(second[0]);
    expect(powerless[1]).toBeLessThan(second[1]);
  });
  it("bounds sustained and simultaneous loads, resets on baseline and disposes once", () => {
    const f = fixture();
    let last: number[] = [];
    for (let i = 0; i < 1000; i++)
      last = f.update([ion("a", 1, 100), ion("b", 1, 100)]);
    expect(last[0]).toBeLessThanOrEqual(0.22);
    expect(last[1]).toBeLessThanOrEqual(0.12);
    expect(Math.max(...Array.from(f.shaper.curve ?? []))).toBeCloseTo(0.15);
    const restart = f.update([], 0.1, true);
    expect(restart).toEqual([0, 0, 0, 0]);
    expect(f.gains[0].gain.setValueAtTime).toHaveBeenCalled();
    const recovery = f.update([ion("a")], 0.1, true);
    expect(recovery[0]).toBeGreaterThan(0);
    expect(recovery[1]).toBe(0);
    f.voice.dispose();
    f.voice.dispose();
    expect(f.source.stop).toHaveBeenCalledOnce();
  });
});
