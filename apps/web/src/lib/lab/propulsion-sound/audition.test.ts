import { PARTS, STEP } from "@void-drift/mode-a";
import { describe, expect, it, vi } from "vitest";
import { createPropulsionAudition } from "./audition";
import { createTuning, SOURCES } from "./model";

function fakeAudio() {
  const oscillators: {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    frequency: {
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    };
    onended?: () => void;
  }[] = [];
  const gains: { disconnect: ReturnType<typeof vi.fn> }[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  });
  const audio = {
    currentTime: 10,
    state: "running",
    destination: {},
    onstatechange: null as null | (() => void),
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createGain() {
      const gain = { gain: param(), connect: vi.fn(), disconnect: vi.fn() };
      gains.push(gain);
      return gain;
    },
    createOscillator() {
      const oscillator = {
        type: "sine",
        frequency: param(),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: undefined as undefined | (() => void),
      };
      oscillators.push(oscillator);
      return oscillator;
    },
  };
  return { audio, oscillators, gains };
}

describe("propulsion sound bench", () => {
  it("uses catalog ions with independent tuning and the same burn sequence", () => {
    const ions = SOURCES.filter((source) => source.family === "ion");
    expect(ions.map((source) => source.label).sort()).toEqual(
      [
        PARTS.ion.name,
        PARTS["service-ion"].name,
        PARTS["heavy-ion"].name,
      ].sort(),
    );
    expect(new Set(ions.map((source) => source.baselineHz)).size).toBe(3);
    expect(
      ions.every((source) => source.sequences[0] === ions[0].sequences[0]),
    ).toBe(true);
    const tuning = createTuning();
    tuning.set("ion", { frequencyHz: 220 });
    tuning.set("service-ion", { frequencyHz: 300 });
    tuning.reset("ion");
    expect(tuning.get("ion").frequencyHz).toBe(
      PARTS.ion.ion ? ions.find((ion) => ion.id === "ion")?.baselineHz : 0,
    );
    expect(tuning.get("service-ion").frequencyHz).toBe(300);
  });
  it("stages charge and paid ignition without inventing thrust or recovery ignition", () => {
    const plasma = SOURCES.find((source) => source.id === "plasma");
    if (!plasma) throw new Error("Missing plasma");
    expect(
      plasma.sequences[0].phases.some((phase) => phase.kind === "burn"),
    ).toBe(false);
    expect(
      plasma.sequences[1].phases.find((phase) => phase.kind === "burn")?.start,
    ).toBe(0.15 + PARTS.plasma.chargeSeconds);
    const fission = SOURCES.find((source) => source.id === "fusion");
    if (!fission) throw new Error("Missing fission");
    const phases = fission.sequences[0].phases;
    expect(phases.filter((phase) => phase.kind === "ignition")).toHaveLength(1);
    expect(phases.some((phase) => phase.kind === "burn")).toBe(false);
    expect(phases[0].end - phases[0].start).toBeCloseTo(STEP);
    expect(phases[2].end - phases[0].start).toBeCloseTo(
      PARTS.fusion.recoveryTicks * STEP,
    );
  });
  it.each([
    ["stabilizers", "corrections"],
    ["ion", "burn"],
    ["plasma", "interrupted"],
    ["fusion", "recovery"],
  ])(
    "tracks %s through silent phases after voices end",
    async (source, sequence) => {
      const { audio, oscillators, gains } = fakeAudio();
      const bench = createPropulsionAudition(
        () => audio as unknown as AudioContext,
      );
      const run = await bench.audition(source, sequence);
      if (!run) throw new Error("Missing run");
      for (const oscillator of oscillators) oscillator.onended?.();
      expect(gains[0].disconnect).toHaveBeenCalled();
      audio.currentTime = run.startedAt + run.sequence.duration - 0.01;
      expect(bench.elapsed(run)).toBeCloseTo(run.sequence.duration - 0.01);
      audio.currentTime = run.startedAt + run.sequence.duration + 0.01;
      expect(bench.elapsed(run)).toBeUndefined();
      await bench.dispose();
    },
  );
  it("distinguishes retriggers at the same audio clock time", async () => {
    const { audio, oscillators } = fakeAudio();
    const bench = createPropulsionAudition(
      () => audio as unknown as AudioContext,
    );
    const first = await bench.audition("ion", "burn");
    const old = [...oscillators];
    const second = await bench.audition("ion", "burn");
    if (!first || !second) throw new Error("Missing run");
    expect(first.startedAt).toBe(second.startedAt);
    for (const oscillator of old) oscillator.onended?.();
    expect(bench.elapsed(first)).toBeUndefined();
    expect(bench.elapsed(second)).toBe(0);
    bench.stop();
    expect(bench.elapsed(second)).toBeUndefined();
    await bench.dispose();
  });
  it("uses the same plasma charge pitch slope until interruption", async () => {
    const { audio, oscillators } = fakeAudio();
    const bench = createPropulsionAudition(
      () => audio as unknown as AudioContext,
    );
    const interrupted = await bench.audition("plasma", "interrupted");
    const short =
      oscillators[0].frequency.linearRampToValueAtTime.mock.calls[0];
    const initial = oscillators[0].frequency.setValueAtTime.mock.calls[0];
    await bench.audition("plasma", "completed");
    const long = oscillators[1].frequency.linearRampToValueAtTime.mock.calls[0];
    if (!interrupted) throw new Error("Missing run");
    expect((short[0] - initial[0]) / (short[1] - initial[1])).toBeCloseTo(
      (long[0] - initial[0]) / (long[1] - initial[1]),
    );
    await bench.dispose();
  });
  it("starts silently, replaces and stops queued voices, and disposes", async () => {
    const { audio, oscillators, gains } = fakeAudio();
    const create = vi.fn(() => audio as unknown as AudioContext);
    const bench = createPropulsionAudition(create);
    expect(create).not.toHaveBeenCalled();
    const run = await bench.audition("stabilizers", "corrections");
    expect(
      run?.sequence.phases.filter((phase) => phase.kind === "correction"),
    ).toHaveLength(3);
    expect(oscillators).toHaveLength(3);
    await bench.audition("ion", "burn");
    expect(gains[0].disconnect).toHaveBeenCalled();
    expect(
      oscillators.slice(0, 3).every((osc) => osc.stop.mock.calls.length === 2),
    ).toBe(true);
    bench.stop();
    expect(gains[1].disconnect).toHaveBeenCalled();
    await bench.dispose();
    expect(audio.close).toHaveBeenCalledOnce();
    await expect(bench.audition("ion", "burn")).rejects.toThrow();
  });
  it("cancels a pending resume and interrupts rather than replaying a backlog", async () => {
    const { audio, oscillators } = fakeAudio();
    audio.state = "suspended";
    let resume!: () => void;
    audio.resume = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resume = resolve;
        }),
    );
    const bench = createPropulsionAudition(
      () => audio as unknown as AudioContext,
    );
    const pending = bench.audition("ion", "burn");
    bench.stop();
    audio.state = "running";
    resume();
    expect(await pending).toBeUndefined();
    expect(oscillators).toHaveLength(0);
    await bench.audition("ion", "burn");
    audio.state = "suspended";
    audio.onstatechange?.();
    expect(
      oscillators.every((osc) => osc.disconnect.mock.calls.length > 0),
    ).toBe(true);
    await bench.dispose();
  });
});
