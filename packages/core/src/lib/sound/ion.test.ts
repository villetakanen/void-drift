import { describe, expect, it, vi } from "vitest";
import type { PropulsionOutlet } from "../schemas/propulsion-voice";
import { createIonVoices } from "./ion";

const ion = (id: string, load = 1, strength = 1): PropulsionOutlet => ({
  id,
  family: "ion",
  load,
  strength,
});

function fixture() {
  const node = () => ({
    connect: vi.fn().mockReturnThis(),
    disconnect: vi.fn(),
  });
  const gains: ReturnType<typeof gain>[] = [];
  const sources: ReturnType<typeof source>[] = [];
  const buffers: Float32Array[] = [];
  const nodes: ReturnType<typeof node>[] = [];
  function gain() {
    return {
      ...node(),
      gain: {
        value: 0,
        cancelScheduledValues: vi.fn(),
        setValueAtTime: vi.fn(),
        setTargetAtTime: vi.fn(),
      },
    };
  }
  function source() {
    return {
      ...node(),
      buffer: null,
      loop: false,
      start: vi.fn(),
      stop: vi.fn(),
      frequency: { value: 0 },
      type: "",
    };
  }
  const context = {
    currentTime: 0,
    sampleRate: 1000,
    createBuffer: (_channels: number, length: number) => {
      const samples = new Float32Array(length);
      buffers.push(samples);
      return { getChannelData: () => samples };
    },
    createBufferSource: () => {
      const s = source();
      sources.push(s);
      return s;
    },
    createOscillator: () => {
      const s = source();
      sources.push(s);
      return s;
    },
    createGain: () => {
      const g = gain();
      gains.push(g);
      nodes.push(g);
      return g;
    },
    createBiquadFilter: () => {
      const n = {
        ...node(),
        frequency: { value: 0 },
        Q: { value: 0 },
        type: "",
      };
      nodes.push(n);
      return n;
    },
    createWaveShaper: () => {
      const n = { ...node(), curve: null as Float32Array | null };
      nodes.push(n);
      return n;
    },
  };
  const voice = createIonVoices(
    context as unknown as AudioContext,
    node() as unknown as AudioNode,
  );
  const update = (
    outlets: PropulsionOutlet[],
    time = 0,
    baseline = false,
    start = time,
  ) => {
    context.currentTime = time;
    voice.update({ start, duration: 0.1, outlets }, time, baseline);
  };
  return { voice, update, gains, sources, buffers, nodes };
}

describe("Ion voices", () => {
  it("generates repeatable mount-specific clusters with quiet gaps and silent loop edges", () => {
    const a = fixture();
    a.update([ion("left"), ion("right")]);
    const b = fixture();
    b.update([ion("left")]);
    const snaps = a.buffers[1];
    expect(snaps).toEqual(b.buffers[1]);
    expect(snaps).not.toEqual(a.buffers[3]);
    expect(snaps.some((sample) => sample !== 0)).toBe(true);
    expect(Array.from(snaps.slice(0, 50)).every((sample) => sample === 0)).toBe(
      true,
    );
    expect(Array.from(snaps.slice(-50)).every((sample) => sample === 0)).toBe(
      true,
    );
    expect(
      Array.from(snaps.slice(200, 300)).some((sample) => sample === 0),
    ).toBe(true);
    expect(
      Array.from({ length: 40 }, (_, i) =>
        snaps.slice(i * 100, i * 100 + 100),
      ).some((window) => window.every((sample) => sample === 0)),
    ).toBe(true);
  });

  it("scales strength and load, skips unchanged targets and starts at the current simulation position", () => {
    const f = fixture();
    f.update([ion("small", 0.25, 0.04), ion("large", 1, 1)], 2, true, 9.5);
    expect(f.sources[0].start).toHaveBeenCalledWith(2, 1.5);
    expect(f.sources[1].start).toHaveBeenCalledWith(2, 1.5);
    expect(f.gains[0].gain.setTargetAtTime.mock.lastCall?.[0]).toBeLessThan(
      f.gains[5].gain.setTargetAtTime.mock.lastCall?.[0],
    );
    expect(f.gains[2].gain.setTargetAtTime.mock.lastCall?.[0]).toBeLessThan(
      f.gains[7].gain.setTargetAtTime.mock.lastCall?.[0],
    );
    f.update([ion("small", 0.25, 0.04), ion("large", 1, 1)], 2.01);
    expect(f.gains[0].gain.setTargetAtTime).toHaveBeenCalledTimes(1);
    expect(f.gains[2].gain.setTargetAtTime).toHaveBeenCalledTimes(1);
  });

  it("cuts off on power loss and smoothly retriggers without creating another voice", () => {
    const f = fixture();
    f.update([ion("a")]);
    f.update([ion("a", 0)], 0.01);
    const output = f.gains[0].gain;
    expect(output.setTargetAtTime.mock.lastCall?.[0]).toBe(0);
    expect(output.setValueAtTime.mock.lastCall?.[0]).toBeGreaterThan(0);
    f.update([], 0.012);
    expect(output.setTargetAtTime).toHaveBeenCalledTimes(2);
    f.update([ion("a")], 0.015);
    expect(output.setValueAtTime.mock.lastCall?.[0]).toBeGreaterThan(0);
    expect(output.setTargetAtTime.mock.lastCall?.[0]).toBeGreaterThan(0);
    expect(f.sources).toHaveLength(3);
  });

  it("ignores inactive and other outlets and disposes all nodes exactly once", () => {
    const f = fixture();
    f.update([ion("a", 0), { ...ion("b"), family: "other" }]);
    expect(f.sources).toHaveLength(0);
    f.update([ion("a"), ion("a"), ion("b")]);
    expect(f.sources).toHaveLength(6);
    f.voice.dispose();
    f.voice.dispose();
    f.update([ion("c")]);
    for (const source of f.sources) {
      expect(source.stop).toHaveBeenCalledOnce();
      expect(source.disconnect).toHaveBeenCalledOnce();
    }
    for (const node of f.nodes) expect(node.disconnect).toHaveBeenCalledOnce();
    expect(f.sources).toHaveLength(6);
  });
});
