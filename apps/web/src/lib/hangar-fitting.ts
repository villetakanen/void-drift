import {
  type BuildMount,
  EngineIdSchema,
  type Loadout,
  LoadoutSchema,
  type PartId,
} from "@void-drift/mode-a";

/** Construct an edit without mutating the saved fitting. Validation remains separate. */
export function applyMountChoice(
  build: Loadout,
  mount: BuildMount,
  id: PartId | null,
): Loadout | null {
  if (mount.linkedTo) return null;
  const next = { ...build, hull: [...build.hull], aft: [...build.aft] };
  if (mount.group === "side") {
    const engine = EngineIdSchema.nullable().safeParse(id);
    if (!engine.success) return null;
    if (build.chassis === "corvette-mk1" && mount.index === 1)
      next.side2 = engine.data;
    else next.side = engine.data;
  } else if (build.chassis === "fiddler" && mount.group === "aft") {
    next.aft = [id, id];
  } else {
    next[mount.group][mount.index] = id;
  }
  return next;
}

export function canEmptyMount(build: Loadout, mount: BuildMount): boolean {
  if (mount.linkedTo || mount.required) return false;
  const candidate = applyMountChoice(build, mount, null);
  return candidate !== null && LoadoutSchema.safeParse(candidate).success;
}
