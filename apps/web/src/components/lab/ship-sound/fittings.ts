import {
  defaultLoadout,
  type Loadout,
  LoadoutSchema,
} from "@void-drift/mode-a";

function fitting(
  chassis: Loadout["chassis"],
  changes: Partial<Loadout>,
): Loadout {
  return LoadoutSchema.parse({ ...defaultLoadout(chassis), ...changes });
}

export const DEFAULT_FITTING = "wasp-heavy-ion";
export const FITTINGS = [
  {
    id: DEFAULT_FITTING,
    label: "Wasp · Heavy ion",
    loadout: fitting("wasp", { side: "heavy-ion" }),
  },
  {
    id: "wasp-light-ion",
    label: "Wasp · Light ion",
    loadout: fitting("wasp", { side: "ion" }),
  },
  {
    id: "wasp-service-ion",
    label: "Wasp · Service ion (preview)",
    loadout: fitting("wasp", { side: "service-ion" }),
  },
  {
    id: "wasp-plasma",
    label: "Wasp · Plasma",
    loadout: fitting("wasp", { side: "plasma" }),
  },
  {
    id: "wasp-fission",
    label: "Wasp · Fission",
    loadout: fitting("wasp", { side: "fusion" }),
  },
  {
    id: "fighter-twin-ion",
    label: "Fighter · Twin ion",
    loadout: fitting("fighter", { side: "ion", aft: ["ion", "ion"] }),
  },
  {
    id: "corvette-mixed",
    label: "Corvette Mk1 · Ion / plasma",
    loadout: fitting("corvette-mk1", { side: "ion", side2: "plasma" }),
  },
  {
    id: "fiddler-ion",
    label: "Fiddler · Ion",
    loadout: fitting("fiddler", {}),
  },
] as const;

export function getFitting(id: string) {
  return FITTINGS.find((item) => item.id === id) ?? FITTINGS[0];
}
