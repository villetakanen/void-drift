---
name: sound-development
description: Design, audition, implement or diagnose Void Drift sound effects in the Lab or in play. Use for procedural synthesis, Web Audio playback, cue timing, variation, mixing and audio lifecycle.
---

# Sound development

Start with what the pilot should be able to tell by ear. Choose two cases
that might be confused, such as a motor cutting out and a ship slowing down.
Hold the manoeuvre and listening level constant while comparing sounds.

Read the [architecture](../../../docs/ARCHITECTURE.md) and the governing
feature specs. The [flight sound report](../../../docs/reports/2026-12-12-flight-sound-effects.md)
proposes listening exercises, not approved sounds. Use [lab-instruments](../lab-instruments/SKILL.md)
for bench controls. Keep experiments out of play until separately adopted.

## Find the signal

Trace each cue to a state or transition. Separate continuous output, such as
delivered thrust, from discrete events, such as a paid ignition. A held key
alone proves neither. Check cancellation, loss of power and recovery before
choosing the sound's duration. Read simulation state without changing it or
consuming gameplay randomness.

## Build a voice

Try native Web Audio synthesis first when exploring a new sound. Compare
alternatives if it cannot express the intended difference. Start with one
layer and add another only when it contributes something identifiable.

| To explore | Try | Compare |
| --- | --- | --- |
| Motor character | Oscillator through a low-pass filter | Pitch against filter cutoff at matched level |
| Air or grit | Reusable noise buffer through a band-pass filter | Centre frequency against bandwidth |
| Onset and cutoff | Gain envelope with short ramps | A brief tap against sustained output |
| Repeated pulses | A transient and a fading body | One pulse against the fastest valid sequence |

Expose meaningful parameters with units. Keep a reproducible baseline and
change one variable at a time. Disable variation for comparisons. For repeated
cues, try small bounded changes in timbre or pitch without disguising the
family or implying a change in game state.

## Schedule and mix

- Create or resume the audio context from a user gesture. Check its state
  after interruptions, especially on iPad. Never start sound on page load.
- Schedule envelopes against `AudioContext.currentTime`. Smooth live edits with
  `AudioParam` automation. Retarget from the current value rather than jumping
  to the old target. Exponential ramps cannot end at zero; finish with a linear
  fade to silence.
- Reuse a sustained voice across updates. Bound simultaneous voices and tails.
  Stop and disconnect finished sources. On reset or navigation, cancel pending
  starts as well as active playback. Never replay a backlog on resume.
- Trace each voice through its group gain and one master path. Keep temporary
  ducking separate from user gain. For a normalized volume control, try squared
  gain with exact silence at zero. Leave headroom for overlapping voices.

## Check the result

Exercise first activation, rapid retriggering, sustained output, cutoff,
mute, tab switching and restart. Compare isolated cues with the busiest
relevant combination. Check that the quiet transition remains audible and
that repeated runs do not accumulate voices.

For signal diagnostics, sample several buffers after master gain with an
`AnalyserNode` without adding another speaker path. Compare active output,
silence after the mute ramp and buffer drain, and fresh output after unmute.
Report what the signal shows separately from listening impressions. Nonzero
samples cannot establish that two sounds are distinguishable on a device.

## Source

Adapted from [audio-design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/b673603e9cbb12c02bf8efe8f21881bbfeeae2e5/skills/disciplines/audio-design/SKILL.md).
Reworked for Void Drift's simulation, procedural synthesis and browser audio;
removed engine-specific and music workflows. [License](LICENSE) · [Notice](NOTICE)
