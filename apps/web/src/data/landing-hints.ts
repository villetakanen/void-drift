export interface LandingHint {
  readonly kind: "news" | "hint" | "lore";
  readonly text: string;
}

/** The release lead recurs between draws from the three authored groups. */
export const LANDING_HINT_OPENER = {
  kind: "news",
  text: "0.8.0 — Ranked Challenge: The Nuclear Family. That next Scout on a ranked run could be a carrier.",
} as const satisfies LandingHint;

export const LANDING_HINT_GROUPS = [
  [
    {
      kind: "hint",
      text: "Take the Advance XF-1 Interceptor Mk.2 for a ranked run",
    },
    {
      kind: "hint",
      text: "Slot in a drone launcher for that little extra punch",
    },
    {
      kind: "hint",
      text: "The phased fission engines will make you a lot faster",
    },
  ],
  [
    { kind: "hint", text: "Hold A and D together to thrust" },
    { kind: "hint", text: "Turn on Playground to fly more ships and parts" },
    {
      kind: "hint",
      text: "Activate the Speed camera for a more precise steering",
    },
  ],
  [
    {
      kind: "lore",
      text: "Remnants of the Oberon Monolith still drift from the Battle of Terra.",
    },
    {
      kind: "lore",
      text: "Luna Heavy Industries’ WASP was the workhorse of the Sol Allied Fleet.",
    },
    {
      kind: "lore",
      text: "The Samurai of Sirius favour oversized plasma rifles and have little regard for orbital mechanics.",
    },
    {
      kind: "lore",
      text: "Many of the Advance Hunter-Killers still linger between the stars, looking out for easy prey",
    },
  ],
] as const satisfies readonly (readonly LandingHint[])[];
