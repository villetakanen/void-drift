import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFlightSound } from "./flight-sound";

const voices = vi.hoisted(() => ({
  hull: { update: vi.fn(), dispose: vi.fn() },
  ion: { update: vi.fn(), dispose: vi.fn() },
  createHull: vi.fn(),
  createIon: vi.fn(),
}));
vi.mock("@void-drift/core", () => ({
  createHullVoice: voices.createHull,
  createIonVoices: voices.createIon,
}));

class FakeContext extends EventTarget {
  static instances: FakeContext[] = [];
  state: AudioContextState = "running";
  currentTime = 10;
  destination = {};
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {
    this.state = "closed";
  });
  constructor() {
    super();
    FakeContext.instances.push(this);
  }
  change(state: AudioContextState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}
const interval = (start: number) => ({ start, duration: 0.01, outlets: [] });

describe("flight sound session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    FakeContext.instances = [];
    voices.createHull.mockReturnValue(voices.hull);
    voices.createIon.mockReturnValue(voices.ion);
    vi.stubGlobal("AudioContext", FakeContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("preserves substep and successive tick timing with bounded lookahead", () => {
    const sound = createFlightSound();
    sound.activate();
    sound.update([interval(1), interval(1.01)]);
    sound.update([interval(1.02)]);
    expect(voices.hull.update.mock.calls.map((call) => call[1])).toEqual([
      10, 10.01, 10.02,
    ]);
    expect(voices.ion.update.mock.calls.map((call) => call[2])).toEqual([
      true,
      false,
      false,
    ]);
    sound.update([interval(2), interval(2.01)]);
    expect(voices.hull.dispose).toHaveBeenCalled();
    expect(voices.hull.update).toHaveBeenLastCalledWith(
      interval(2.01),
      10,
      true,
    );
  });

  it("drops stale work after a stall and baselines on interruption and recovery", () => {
    const sound = createFlightSound();
    sound.activate();
    const context = FakeContext.instances[0];
    sound.update([interval(0)]);
    context.currentTime = 20;
    sound.update([interval(0.01), interval(0.02)]);
    expect(voices.ion.update).toHaveBeenLastCalledWith(
      interval(0.02),
      20,
      true,
    );
    context.change("suspended");
    expect(sound.ready()).toBe(false);
    sound.update([interval(0.03)]);
    context.change("running");
    sound.update([interval(1)]);
    expect(voices.ion.update).toHaveBeenLastCalledWith(interval(1), 20, true);
  });

  it("releases contexts and ignores a late resume rejection after release", async () => {
    const sound = createFlightSound();
    sound.activate();
    const old = FakeContext.instances[0];
    old.change("suspended");
    let reject!: () => void;
    old.resume.mockImplementation(
      () =>
        new Promise<void>((_, fail) => {
          reject = fail;
        }),
    );
    sound.activate();
    sound.release();
    expect(old.close).toHaveBeenCalledOnce();
    sound.activate();
    sound.update([interval(0)]);
    const count = voices.hull.dispose.mock.calls.length;
    reject();
    await Promise.resolve();
    expect(voices.hull.dispose).toHaveBeenCalledTimes(count);
    sound.dispose();
    sound.activate();
    expect(FakeContext.instances).toHaveLength(2);
    expect(FakeContext.instances[1].close).toHaveBeenCalledOnce();
  });

  it("contains voice failures and allows a later gesture to recover", () => {
    const sound = createFlightSound();
    sound.activate();
    voices.ion.update.mockImplementationOnce(() => {
      throw new Error("audio");
    });
    expect(() => sound.update([interval(0)])).not.toThrow();
    expect(sound.ready()).toBe(false);
    expect(voices.hull.dispose).toHaveBeenCalled();
    sound.activate();
    sound.update([interval(1)]);
    expect(voices.ion.update).toHaveBeenLastCalledWith(interval(1), 10, true);
    sound.dispose();
  });
});
