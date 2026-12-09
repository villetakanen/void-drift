import {
  defaultLoadout,
  type Loadout,
  LoadoutSchema,
} from "@void-drift/mode-a";
import {
  type BurnId,
  calculate,
  TRACK_COLORS,
  type Track,
  traces,
} from "../../../lib/instrument";
import {
  FIGHTER_INERTIA_PER_MASS,
  FIXED_OUTLET,
  FORWARD_OUTLET,
  flyFitting,
  slotsSide,
} from "./mk2-flight";
import { SELECTED_SLOTS } from "./mk2-slots";

/**
 * Light ion side engines on the Fighter chassis, with the aft mounts empty or
 * both fitted with Light ions. Hull slots stay empty so that mass, and with
 * it every acceleration, is the chassis's plus its engines.
 */
export function fighter(aft: boolean): Loadout {
  return LoadoutSchema.parse({
    ...defaultLoadout("fighter"),
    aft: [aft ? "ion" : null, aft ? "ion" : null],
  });
}

const CONFIGURATIONS = [
  { label: "Side · 1 pair", aft: false, pairs: 1 },
  { label: "Side · 2 pairs", aft: false, pairs: 2 },
  { label: "Side + aft · 1 pair", aft: true, pairs: 1 },
  { label: "Side + aft · 2 pairs", aft: true, pairs: 2 },
] as const;

/** The four Mk.2 configurations, each flown by the study's model. */
function mk2Tracks(burn: BurnId): Track[] {
  return CONFIGURATIONS.map((c, i) => {
    const samples = flyFitting(
      {
        loadout: fighter(c.aft),
        side: slotsSide(SELECTED_SLOTS),
        outlets:
          c.pairs === 1 ? [FIXED_OUTLET] : [FIXED_OUTLET, FORWARD_OUTLET],
        inertiaPerMass: FIGHTER_INERTIA_PER_MASS,
      },
      burn,
    );
    return {
      label: c.label,
      color: TRACK_COLORS[i],
      samples,
      traces: traces(samples),
    };
  });
}

/** The game's Fighter with its own optional pair on, flown by the game's code. */
function fighterTracks(burn: BurnId): Track[] {
  return [false, true].map((aft, i) => {
    const samples = calculate(
      { label: "Fighter", loadout: fighter(aft) },
      burn,
    );
    return {
      label: `Fighter today · ${aft ? "side + aft" : "side"}`,
      color: TRACK_COLORS[4 + i],
      samples,
      traces: traces(samples),
    };
  });
}

export function tracksFor(burn: BurnId, withFighter: boolean): Track[] {
  return [...mk2Tracks(burn), ...(withFighter ? fighterTracks(burn) : [])];
}
