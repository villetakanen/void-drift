import { buildMounts } from "./build-renderer";
import { buildLinkSchema, type ParsedBuildLink } from "./schemas/build-link";
import {
  type createPlayerRoster,
  EngineIdSchema,
  flightChassis,
  type Loadout,
  LoadoutSchema,
  PARTS,
  type PartId,
  PLAYER_ROSTER,
  slotAccepts,
} from "./schemas/loadout";

const keys = ["v", "ship", "parts", "playground"] as const;

export type BuildLinkParseResult =
  | { kind: "none" }
  | { kind: "malformed" }
  | { kind: "valid"; link: ParsedBuildLink };

/** Query may include a leading question mark; unrelated parameters are ignored. */
export function parseBuildLink(
  query: string,
  playgroundOn: boolean,
  roster: ReturnType<typeof createPlayerRoster> = PLAYER_ROSTER,
): BuildLinkParseResult {
  const params = new URLSearchParams(query);
  if (!keys.some((key) => params.has(key))) return { kind: "none" };
  if (keys.some((key) => params.getAll(key).length > 1))
    return { kind: "malformed" };
  const result = buildLinkSchema(playgroundOn, roster).safeParse({
    v: params.get("v"),
    ship: params.get("ship"),
    parts: params.get("parts")?.split(","),
    playground: params.get("playground") ?? undefined,
  });
  return result.success
    ? { kind: "valid", link: result.data }
    : { kind: "malformed" };
}

function orderedMounts(build: Loadout) {
  if (build.chassis === "corvette-mk1") {
    const mounts = buildMounts(build);
    return [
      "side-1-port",
      "side-2-port",
      "equip-05",
      "equip-06",
      "equip-07",
      "equip-08",
      "univ-09",
      "univ-10",
    ].map((key) => {
      const mount = mounts.find((candidate) => candidate.key === key);
      if (!mount) throw new Error(`Missing Corvette Mk.1 mount: ${key}`);
      return mount;
    });
  }
  const physical = flightChassis(build).mounts;
  if (physical) {
    let hullIndex = 0;
    return physical
      .map((mount) => {
        const engine = mount.accepts.includes("engine");
        const index = engine ? 0 : hullIndex++;
        return {
          key: engine ? "left" : `hull-${index}`,
          group: engine ? ("side" as const) : ("hull" as const),
          index,
          type: engine ? ("engine" as const) : ("equipment" as const),
          required: mount.required,
          part: engine ? build.side : build.hull[index],
        };
      })
      .sort(
        (a, b) =>
          (a.group === "side" ? -1 : 1) - (b.group === "side" ? -1 : 1) ||
          a.index - b.index,
      );
  }
  const order = { side: 0, hull: 1, aft: 2 };
  return buildMounts(build)
    .filter((mount) => !mount.linkedTo)
    .sort((a, b) => order[a.group] - order[b.group] || a.index - b.index);
}

/** The recipient must be the resolved chassis; its system options are retained. */
export function applyBuildLink(
  link: ParsedBuildLink,
  recipient: Loadout,
): Loadout {
  if (recipient.chassis !== link.chassis)
    throw new Error("Build link chassis does not match recipient");
  const build: Loadout = {
    ...recipient,
    hull: [...recipient.hull],
    aft: [...recipient.aft],
  };
  for (const [index, mount] of orderedMounts(build).entries()) {
    const token = link.parts[index];
    const part: PartId | null =
      token !== "-" && slotAccepts(mount.type, PARTS[token].category)
        ? token
        : null;
    if (mount.group === "side") {
      if (build.chassis === "corvette-mk1") {
        const engine = part === null ? null : EngineIdSchema.parse(part);
        if (mount.index === 0) build.side = engine;
        else build.side2 = engine;
      } else build.side = EngineIdSchema.parse(part ?? "ion");
    } else {
      const fitted = part ?? (mount.required ? "ion" : null);
      build[mount.group][mount.index] = fitted;
      for (const follower of (flightChassis(build).mounts
        ? []
        : buildMounts(build)
      ).filter((candidate) => candidate.linkedTo === mount.key)) {
        if (follower.group !== "side")
          build[follower.group][follower.index] = fitted;
      }
    }
  }
  if (build.chassis === "corvette-mk1" && !build.side && !build.side2)
    build.side = "ion";
  return LoadoutSchema.parse(build);
}

/** Return a canonical query (without '?'), leaving the fitting unchanged. */
export function encodeBuildLink(
  build: Loadout,
  playgroundOn: boolean,
  roster: ReturnType<typeof createPlayerRoster> = PLAYER_ROSTER,
): string {
  const fitting = roster.PlayerLoadoutSchema.parse(build);
  const parts = orderedMounts(fitting).map(({ part }) =>
    part === null || part === "rail" ? "-" : part,
  );
  const ship =
    roster.release === "shipped" && fitting.chassis === "fighter-mk2"
      ? "fighter"
      : fitting.chassis;
  const query = `v=1&ship=${ship}&parts=${parts.join(",")}`;
  return playgroundOn ? `${query}&playground=on` : query;
}
