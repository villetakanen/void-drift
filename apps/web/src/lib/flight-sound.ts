import {
  createHullVoice,
  createIonVoices,
  type PropulsionInterval,
} from "@void-drift/core";

type Voice = ReturnType<typeof createHullVoice>;

/** A flight owns this session. Activation is called only from a user gesture. */
export function createFlightSound() {
  let context: AudioContext | undefined;
  let hull: Voice | undefined;
  let ion: Voice | undefined;
  let baseline = true;
  let failed = false;
  let disposed = false;
  let offset: number | undefined;
  let generation = 0;
  // At most the flight loop's capped frame (100 ms) may be queued ahead.
  const lookahead = 0.1;

  function silence() {
    baseline = true;
    offset = undefined;
    generation++;
    try {
      hull?.dispose();
    } catch {
      /* Audio is optional. */
    }
    try {
      ion?.dispose();
    } catch {
      /* Audio is optional. */
    }
    hull = undefined;
    ion = undefined;
  }
  function stateChanged() {
    if (context?.state !== "running") silence();
  }
  function activate() {
    if (disposed) return;
    failed = false;
    try {
      if (!context || context.state === "closed") {
        context = new AudioContext();
        context.addEventListener("statechange", stateChanged);
      }
      const active = context;
      const attempt = generation;
      if (active.state !== "running")
        void active.resume().catch(() => {
          if (context === active && generation === attempt) silence();
        });
    } catch {
      failed = true;
      silence();
    }
  }
  function ready() {
    return !disposed && !failed && context?.state === "running";
  }
  function update(intervals: readonly PropulsionInterval[]) {
    if (!ready() || !context) return;
    if (intervals.length === 0) return;
    try {
      const now = context.currentTime;
      const first = intervals[0];
      const last = intervals[intervals.length - 1];
      // A stalled clock or a discontinuous simulation must not replay old work.
      if (
        last.start - first.start > lookahead ||
        (offset !== undefined &&
          (first.start + offset < now - lookahead ||
            last.start + offset > now + lookahead))
      ) {
        silence();
        offset = now - last.start;
        intervals = [last];
      }
      offset = Math.max(offset ?? -Infinity, now - intervals[0].start);
      hull ??= createHullVoice(context, context.destination);
      ion ??= createIonVoices(context, context.destination);
      for (const interval of intervals) {
        const at = interval.start + offset;
        hull.update(interval, at, baseline);
        ion.update(interval, at, baseline);
        baseline = false;
      }
    } catch {
      failed = true;
      silence();
    }
  }
  function release() {
    silence();
    const old = context;
    context = undefined;
    if (old) {
      old.removeEventListener("statechange", stateChanged);
      try {
        void old.close().catch(() => {});
      } catch {
        /* Already closed. */
      }
    }
  }
  function dispose() {
    disposed = true;
    release();
  }
  return { activate, ready, update, silence, release, dispose };
}
