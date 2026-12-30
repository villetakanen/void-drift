import {
  AHK_MK1_DRAWING,
  COLOR,
  CORVETTE_MK1_CHASSIS,
  CORVETTE_MK1_DRAWING,
  canvasFont,
  FIGHTER_MK1_DRAWING,
  FIGHTER_MK2_CHASSIS,
  FIGHTER_MK2_DRAWING,
  type GameObject,
  LEGACY_SHIP_SHADES,
  LHI_BUG_CHASSIS,
  LHI_BUG_DRAWING,
  type PlumeEmitter,
  STABILIZER_OUTLET_DEPTH,
} from "@void-drift/core";
import { drawCockpitMaterial } from "./cockpit-material";
import { CRUISER } from "./cruiser";
import {
  DRONE_SEAT,
  drawDroneLauncher,
  LAUNCHER_ANCHOR,
  LAUNCHER_ENVELOPE,
} from "./drone-art";
import { ENGINE_ART, ENGINE_MARKINGS } from "./engine-art";
import { FIDDLER } from "./fiddler";
import { FIGHTER } from "./fighter";
import {
  drawIonCannon,
  ION_CANNON_MUZZLE,
  ION_CANNON_MUZZLE_SIDE,
} from "./ion-cannon-art";
import {
  drawPlasmaRifle,
  PLASMA_RIFLE_ENVELOPE,
  PLASMA_RIFLE_MOUTHS,
  PLASMA_RIFLE_PURGE_STRIPS,
  PLASMA_RIFLE_SCALE,
} from "./plasma-rifle-art";
import {
  drawPointDefence,
  POINT_DEFENCE_MUZZLE,
  POINT_DEFENCE_MUZZLE_SIDE,
} from "./point-defence-art";
import { drawPotentialWell } from "./potential-well-art";
import {
  CHASSIS,
  type FlightLoadout,
  LIGHT_ION_BEAM,
  type Loadout,
  PARTS,
  type PartId,
  partIon,
  SLOT_TYPES,
  type SlotType,
} from "./schemas/loadout";
import { SCOUT } from "./scout";
import { drawStabilizerSlits, stabilizerGroup } from "./stabilizers";
import { drawTestingMarking } from "./testing-marking";
import { drawUtilityArtwork } from "./utility-art";
import { WASP } from "./wasp";

export type BuildHullVariant = "charcoal";
const CHARCOAL_SCOUT_FACETS = [
  "#303343",
  "#4b4f65",
  "#686c80",
  "#252838",
  "#575b70",
] as const;
export interface BuildMount {
  key: string;
  type: SlotType;
  linkedTo?: string;
  required?: boolean;
  underHull?: boolean;
  language?: { symbol: string; label: string };
  label: string;
  x: number;
  y: number;
  angle: number;
  part: PartId | null;
  group: "side" | "hull" | "aft";
  index: number;
  width: number;
  height: number;
}
/** Schematic paths in ship-local units; shared by drawing and preview bounds.
 * An explicit override replaces the catalog map; omitted keys draw no path.
 */
export function buildSlotLinks(
  chassis: Loadout["chassis"],
  mounts: readonly BuildMount[],
  slotLinkLinesOverride?: Readonly<Record<string, number>>,
) {
  const lines = slotLinkLinesOverride ?? CHASSIS[chassis].slotLinkLines;
  return mounts.flatMap((secondary) => {
    if (!secondary.linkedTo) return [];
    const primary = mounts.find((mount) => mount.key === secondary.linkedTo);
    if (!primary) return [];
    if (!Object.hasOwn(lines, secondary.key)) {
      if (slotLinkLinesOverride) return [];
      throw new Error(`Missing slot link line for ${chassis}:${secondary.key}`);
    }
    const lineX = lines[secondary.key];
    const points: [number, number][] = [
      [primary.x, primary.y],
      [lineX, primary.y],
      [lineX, secondary.y],
      [secondary.x, secondary.y],
    ];
    return [{ primary, secondary, points }];
  });
}
export function buildMounts(build: FlightLoadout): BuildMount[] {
  if (build.chassis === "ahk-mk1") {
    const angle = (35 * Math.PI) / 180;
    return [
      ...[-1, 1].map(
        (side, index): BuildMount => ({
          key: index ? "right" : "left",
          type: "engine",
          label: index ? "Starboard engine" : "Port engine",
          x: -9.425,
          y: side * 7.15,
          angle: -side * angle,
          part: build.side,
          group: "side",
          index,
          width: 9.1,
          height: 5.85,
          underHull: true,
        }),
      ),
      ...[-1, 1].map(
        (side, index): BuildMount => ({
          key: `aft-${index}`,
          type: "weapon",
          label: index ? "Starboard launcher" : "Port point defence",
          x: -8.125,
          y: side * 4.225,
          angle: 0,
          part: build.aft[index] ?? null,
          group: "aft",
          index,
          width: 7.15,
          height: 5.85,
          underHull: false,
        }),
      ),
    ];
  }
  const c = CHASSIS[build.chassis];
  if (build.chassis === "corvette-mk1") {
    return CORVETTE_MK1_CHASSIS.mounts.map((physical, i): BuildMount => {
      const side = i < 4;
      const hull = i >= 4 && i < 8;
      const index = side ? Math.floor(i / 2) : hull ? i - 4 : i - 8;
      return {
        key: physical.id,
        type: side ? "engine" : hull ? "equipment" : "universal",
        linkedTo:
          side && i % 2 === 1
            ? CORVETTE_MK1_CHASSIS.mounts[i - 1].id
            : undefined,
        label: side
          ? `Side pair ${index + 1} · Engine`
          : `${physical.id} · ${hull ? "Equipment" : "Universal"}`,
        x: physical.position[0],
        y: physical.position[1],
        angle: physical.angle,
        part: side
          ? index === 0
            ? build.side
            : (build.side2 ?? null)
          : hull
            ? build.hull[index]
            : build.aft[index],
        group: side ? "side" : hull ? "hull" : "aft",
        index,
        width: side ? 9.1 : 7.15,
        height: 5.85,
        required: physical.required,
        underHull: physical.layer === "beneath",
      };
    });
  }
  if (build.chassis === "fiddler") {
    return [
      ...FIDDLER.rootEngines.map(
        ([x, y], index): BuildMount => ({
          key: index === 0 ? "left" : "right",
          type: "engine",
          required: true,
          linkedTo: index === 1 ? "left" : undefined,
          label: `${index === 0 ? "Left" : "Right"} blade root · Engine pair`,
          x,
          y,
          angle: 0,
          part: build.side,
          group: "side",
          index,
          width: 9.1,
          height: 5.85,
          underHull: true,
        }),
      ),
      ...FIDDLER.rearEngines.map(
        ([x, y], index): BuildMount => ({
          key: `aft-${index}`,
          type: "engine",
          required: true,
          linkedTo: index === 1 ? "aft-0" : undefined,
          label: `${index === 0 ? "Left" : "Right"} rear · Engine pair`,
          x,
          y,
          angle: 0,
          part: build.aft[index],
          group: "aft",
          index,
          width: 9.1,
          height: 5.85,
          underHull: false,
        }),
      ),
      ...FIDDLER.hullMounts.map(
        ([x, y], index): BuildMount => ({
          key: `hull-${index}`,
          type: index === 2 || index === 3 ? "support" : "equipment",
          language:
            index === 2 || index === 3
              ? SLOT_TYPES.support
              : { symbol: "+", label: "Weapon / support" },
          label:
            index === 4
              ? "Centre · Weapon / support"
              : `${index % 2 === 0 ? "Left" : "Right"} ${index < 2 ? "forward pincer · Weapon / support" : "aft pincer · Support"}`,
          x,
          y,
          angle: 0,
          part: build.hull[index],
          group: "hull",
          index,
          width: 7.15,
          height: 5.85,
          underHull: true,
        }),
      ),
    ];
  }
  if (c.mounts) {
    let hullIndex = 0;
    let engineIndex = 0;
    return c.mounts.map((physical): BuildMount => {
      const engine = physical.accepts.includes("engine");
      const index = engine ? engineIndex++ : hullIndex++;
      return {
        key: engine ? (index === 0 ? "left" : "right") : `hull-${index}`,
        type: engine ? "engine" : "equipment",
        label: engine
          ? "Rear center · Engine"
          : physical.id === "middle"
            ? "Middle · Equipment"
            : physical.id === "hull-left"
              ? "Left wing · Equipment"
              : "Right wing · Equipment",
        x: physical.position[0],
        y: physical.position[1],
        angle: physical.angle,
        part: engine ? build.side : (build.hull[index] ?? null),
        group: engine ? "side" : "hull",
        index,
        width: 7.15,
        height: 5.85,
        required: physical.required,
        underHull: physical.layer === "beneath",
      };
    });
  }
  const fighter =
    build.chassis === "fighter" || build.chassis === "fighter-mk2";
  const fighterChassis =
    build.chassis === "fighter-mk2" ? FIGHTER_MK2_CHASSIS : FIGHTER;
  return [
    {
      key: "left",
      type: "engine",
      label: "Left side · mirrored E",
      x: c.sideX,
      y: -c.arm,
      angle: (c.angle * Math.PI) / 180,
      part: build.side,
      group: "side",
      index: 0,
      width: build.chassis !== "scout" ? 9.1 : 6.5,
      height: build.chassis !== "scout" ? 5.85 : 5.2,
    },
    {
      key: "right",
      type: "engine",
      linkedTo: "left",
      label: "Right side · mirrored E",
      x: c.sideX,
      y: c.arm,
      angle: (-c.angle * Math.PI) / 180,
      part: build.side,
      group: "side",
      index: 1,
      width: build.chassis !== "scout" ? 9.1 : 6.5,
      height: build.chassis !== "scout" ? 5.85 : 5.2,
    },
    ...build.hull.map(
      (part, index): BuildMount => ({
        key: `hull-${index}`,
        type: "equipment",
        label: `Hull ${index + 1} · Equipment`,
        x:
          build.chassis === "corvette"
            ? CRUISER.hullMounts[index]
            : fighter
              ? fighterChassis.hullMounts[index][0]
              : SCOUT.hullX,
        y: fighter
          ? fighterChassis.hullMounts[index][1]
          : build.chassis !== "scout"
            ? 0
            : (index - (c.hull - 1) / 2) * 6.5,
        angle: 0,
        part,
        group: "hull",
        index,
        width: build.chassis !== "scout" ? 7.15 : 6.5,
        height: build.chassis !== "scout" ? 5.85 : 5.2,
        ...(fighter ? { underHull: true } : {}),
        ...(build.chassis === "scout" ? { underHull: false } : {}),
      }),
    ),
    ...build.aft.map(
      (part, index): BuildMount => ({
        key: `aft-${index}`,
        type: "universal",
        label: `Aft ${index + 1} · Universal`,
        x:
          build.chassis === "corvette"
            ? CRUISER.aftMounts[index][0]
            : fighter
              ? fighterChassis.aftMounts[index][0]
              : SCOUT.aftX,
        y:
          build.chassis === "corvette"
            ? CRUISER.aftMounts[index][1]
            : fighter
              ? fighterChassis.aftMounts[index][1]
              : (index - (c.aft - 1) / 2) * 7.8,
        angle: 0,
        part,
        group: "aft",
        index,
        width: build.chassis !== "scout" ? 7.15 : 6.5,
        height: build.chassis !== "scout" ? 5.85 : 5.2,
      }),
    ),
  ].map(
    (mount): BuildMount =>
      ({
        ...mount,
        x:
          mount.x +
          (mount.group === "aft" && !fighter
            ? build.chassis === "scout"
              ? -1.95
              : 1.95
            : 0),
        y: mount.y,
        angle: mount.angle,
      }) as BuildMount,
  );
}
export function engineArtId(id: PartId) {
  return id;
}
export function engineOffset(build: FlightLoadout, mount: BuildMount) {
  // The part's own mount point applies on every hull.
  const own = mount.part ? PARTS[mount.part].mount : 0;
  if (build.chassis !== "scout") return own;
  // The Scout aligns each side engine's front, read from its art, with its hull edge.
  const art = mount.part ? ENGINE_ART[engineArtId(mount.part)]?.[0] : undefined;
  const front = art
    ? Math.max(...art.flatMap((face) => face.points.map((p) => p[0])))
    : 6.5;
  return 23.4 / 7 - front + own;
}
function drawEngine(
  ctx: CanvasRenderingContext2D,
  build: FlightLoadout,
  mount: BuildMount,
  selected = false,
) {
  if (!mount.part) return;
  const id = engineArtId(mount.part);
  const pose =
    mount.y === 0 || build.chassis === "fiddler"
      ? 3
      : mount.key === "left"
        ? 1
        : mount.key === "right"
          ? 2
          : 3;
  ctx.save();
  ctx.translate(engineOffset(build, mount), 0);
  // One silhouette pass avoids glowing seams between the low-poly faces.
  if (selected) {
    ctx.shadowColor = COLOR.selected;
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#252a31";
    ctx.beginPath();
    for (const face of ENGINE_ART[id][pose]) {
      face.points.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const face of ENGINE_ART[id][pose])
    polygon(
      ctx,
      face.points,
      face.color === "currentColor"
        ? id === "fusion"
          ? ENGINE_ACCENT.fusion
          : ENGINE_ACCENT.plasma
        : face.color,
    );
  const marking = ENGINE_MARKINGS[id];
  if (PARTS[mount.part].testingOnly && marking)
    drawTestingMarking(ctx, marking);
  ctx.restore();
}
const markingPaths = new WeakMap<object, Path2D[]>();

function drawMarkings(
  ctx: CanvasRenderingContext2D,
  markings:
    | typeof FIGHTER_MK2_DRAWING.markings
    | typeof CORVETTE_MK1_DRAWING.markings,
) {
  let paths = markingPaths.get(markings);
  if (!paths) {
    paths = markings.map(({ path }) => new Path2D(path));
    markingPaths.set(markings, paths);
  }
  for (const [index, marking] of markings.entries()) {
    ctx.save();
    ctx.translate(marking.x, marking.y);
    ctx.rotate(marking.angle);
    ctx.scale(marking.scale, marking.scale);
    ctx.translate(marking.origin[0], marking.origin[1]);
    ctx.fillStyle = marking.color;
    ctx.fill(paths[index]);
    ctx.restore();
  }
}

function buildHullFacets(chassis: FlightLoadout["chassis"]) {
  switch (chassis) {
    case "ahk-mk1":
      return AHK_MK1_DRAWING.facets;
    case "bug":
      return LHI_BUG_DRAWING.facets;
    case "wasp":
      return WASP.facets;
    case "fiddler":
      return FIDDLER.facets;
    case "corvette":
      return CRUISER.facets;
    case "fighter-mk2":
      return FIGHTER_MK2_DRAWING.facets;
    case "corvette-mk1":
      return CORVETTE_MK1_DRAWING.facets;
    case "fighter":
      return undefined;
    default:
      return SCOUT.facets;
  }
}

/** Production hull vertices in ship-local units, for framing drawing consumers. */
export function buildHullPoints(
  chassis: FlightLoadout["chassis"],
): readonly (readonly [number, number])[] {
  const facets = buildHullFacets(chassis);
  return facets
    ? facets.flatMap((facet) => [...facet.points])
    : FIGHTER_MK1_DRAWING.hull;
}

export function drawBuild(
  ctx: CanvasRenderingContext2D,
  build: FlightLoadout,
  x: number,
  y: number,
  rotation: number,
  scale = 1,
  selected = "",
  slots?: SlotPalette,
  mountOverride?: BuildMount[],
  weaponAngles?: Readonly<Record<string, number>>,
  cockpitMaterial = true,
  fittingPainter?: (
    ctx: CanvasRenderingContext2D,
    mount: BuildMount,
  ) => boolean,
  hullVariant?: BuildHullVariant,
  slotLinkLinesOverride?: Readonly<Record<string, number>>,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  const mounts = mountOverride ?? buildMounts(build);
  const isWasp = build.chassis === "wasp";
  const stabilizers = stabilizerGroup(build.chassis);
  const below = (mount: BuildMount) =>
    mount.underHull ??
    (isWasp
      ? mount.group === "hull"
      : build.chassis === "scout" || mount.group === "side");
  if (!slots)
    for (const mount of mounts) {
      if (!mount.part || !below(mount)) continue;
      ctx.save();
      ctx.translate(mount.x, mount.y);
      ctx.rotate(mount.angle);
      if (PARTS[mount.part].category === "E") {
        drawEngine(ctx, build, mount);
      } else {
        if (!fittingPainter?.(ctx, mount))
          drawNonEngineFitting(ctx, mount, weaponAngles?.[mount.key]);
      }
      ctx.restore();
    }
  ctx.save();
  if (slots) ctx.globalAlpha = 0.7;
  const hullFacets = buildHullFacets(build.chassis);
  if (build.chassis === "corvette") {
    // Clip out the stern channel without painting over the scene beneath it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-100, -100, 200, 200);
    CRUISER.notch.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.clip("evenodd");
    for (const facet of hullFacets ?? [])
      polygon(ctx, facet.points, facet.color);
    ctx.restore();
  } else if (
    build.chassis === "fighter-mk2" ||
    build.chassis === "corvette-mk1"
  ) {
    const drawing =
      build.chassis === "fighter-mk2"
        ? FIGHTER_MK2_DRAWING
        : CORVETTE_MK1_DRAWING;
    for (const facet of hullFacets ?? [])
      polygon(ctx, facet.points, facet.color);
    drawMarkings(ctx, drawing.markings);
  } else if (build.chassis === "fighter") {
    const drawing = FIGHTER_MK1_DRAWING;
    for (const [index, point] of drawing.hull.entries()) {
      const next = drawing.hull[(index + 1) % drawing.hull.length];
      polygon(
        ctx,
        [drawing.facetOrigin, point, next],
        drawing.facets[
          (point[1] + next[1]) / 2 < 0 ? index % 3 : 3 + (index % 3)
        ],
      );
    }
    polygon(ctx, drawing.ridge, drawing.ridgeColor);
    polygon(ctx, drawing.ridgeShade, drawing.ridgeShadeColor);
    polygon(ctx, drawing.cockpit, drawing.cockpitColor);
  } else if (build.chassis === "scout") {
    for (const [index, facet] of (hullFacets ?? []).entries())
      polygon(
        ctx,
        facet.points,
        hullVariant === "charcoal"
          ? CHARCOAL_SCOUT_FACETS[index % CHARCOAL_SCOUT_FACETS.length]
          : facet.color,
      );
    const cockpit = SCOUT.cockpit;
    for (const [radius, color] of [
      [
        cockpit.collarRadius,
        hullVariant === "charcoal" ? "#82879b" : LEGACY_SHIP_SHADES["30"],
      ],
      [cockpit.radius, "#000000"],
    ] as const) {
      ctx.beginPath();
      ctx.arc(cockpit.x, cockpit.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  } else {
    for (const facet of hullFacets ?? [])
      polygon(ctx, facet.points, facet.color);
  }
  if (cockpitMaterial && build.chassis !== "ahk-mk1")
    drawCockpitMaterial(ctx, build.chassis);
  ctx.restore();
  if (stabilizers.installation === "built-in")
    for (const pair of stabilizers.pairs) drawStabilizerSlits(ctx, pair);
  if (slots && build.chassis !== "ahk-mk1") {
    for (const { primary, points } of buildSlotLinks(
      build.chassis,
      mounts,
      slotLinkLinesOverride,
    )) {
      ctx.save();
      ctx.strokeStyle = primary.part ? slots.lime : slots.dark;
      ctx.lineWidth = SLOT_STYLE.linkWidth;
      ctx.setLineDash([SLOT_STYLE.gap, SLOT_STYLE.gap]);
      ctx.beginPath();
      points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }
  }
  const renderOrder = isWasp
    ? mounts
    : ["side", "aft", "hull"].flatMap((group) =>
        mounts.filter((m) => m.group === group),
      );
  for (const mount of renderOrder) {
    const index = mounts.findIndex((m) => m.key === mount.key);
    ctx.save();
    ctx.translate(mount.x, mount.y);
    ctx.rotate(mount.angle);
    if (slots)
      drawSlot(ctx, mount, index + 1, selected === mount.key, slots, true);
    if (mount.part && PARTS[mount.part].category === "E") {
      if (slots || !below(mount))
        drawEngine(
          ctx,
          build,
          mount,
          !!slots && (selected === mount.key || selected === mount.linkedTo),
        );
    } else if (mount.part && (slots || !below(mount))) {
      if (!fittingPainter?.(ctx, mount))
        drawNonEngineFitting(ctx, mount, weaponAngles?.[mount.key]);
    }
    ctx.restore();
  }
  if (stabilizers.installation === "optional" && build.stabilizers)
    for (const pair of stabilizers.pairs) drawStabilizerSlits(ctx, pair);
  // Draw all Plan markings after every fitting, including overlapping mounts.
  if (slots)
    for (const mount of renderOrder) {
      const index = mounts.findIndex((m) => m.key === mount.key);
      ctx.save();
      ctx.translate(mount.x, mount.y);
      ctx.rotate(mount.angle);
      drawSlot(ctx, mount, index + 1, selected === mount.key, slots);
      ctx.restore();
    }
  ctx.restore();
}

/** Full-size installed weapon/support artwork, shared with placement tools. */
export function drawNonEngineFitting(
  ctx: CanvasRenderingContext2D,
  mount: BuildMount,
  weaponAngle = mount.angle,
) {
  if (!mount.part) return;
  if (mount.part === "drone-launcher") {
    drawDroneLauncher(ctx);
    return;
  }
  if (mount.part === "plasma-rifle") {
    drawPlasmaRifle(ctx);
    return;
  }
  if (mount.part === "light-ion-cannon") {
    drawIonCannon(ctx);
    return;
  }
  if (mount.part === "ion-point-defence") {
    // The pivot sits on the mount; the turret turns by its simulated weapon angle.
    drawPointDefence(ctx, weaponAngle - mount.angle);
    return;
  }

  if (mount.part === "gravity-coil") {
    drawUtilityArtwork(ctx, "gravity");
    return;
  }
  if (mount.part === "battery" || mount.part === "heavy-well") {
    drawPotentialWell(ctx, mount.part === "heavy-well");
    return;
  }
  // This rectangle is the installed item's casing, not a vacant mount overlay.
  ctx.strokeStyle =
    PARTS[mount.part].category === "E" ? "#9af7ff" : COLOR.selected;
  ctx.fillStyle = "#071015";
  ctx.lineWidth = 0.2925;
  ctx.fillRect(-mount.width / 2, -mount.height / 2, mount.width, mount.height);
  ctx.strokeRect(
    -mount.width / 2,
    -mount.height / 2,
    mount.width,
    mount.height,
  );
  if (mount.part === "rail" || mount.part === "laser") {
    // Use the same mount-relative fittings as Fighter/Heavy: the legacy
    // Scout's 18-unit barrel would cross this compact hull's cockpit.
    const barrel = barrelLength(mount);
    ctx.save();
    if (mount.part === "laser") {
      ctx.rotate(weaponAngle - mount.angle);
      ctx.beginPath();
      ctx.arc(0, 0, 1.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillRect(0, -1.3, barrel, 2.6);
    ctx.strokeRect(0, -1.3, barrel, 2.6);
    ctx.restore();
  } else if (mount.part === "coil") {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 1.95, 0, 0.975, 1.95, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (mount.part) {
    ctx.strokeStyle = partIon(PARTS[mount.part]) ? "#9af7ff" : "#ffc56e";
    ctx.beginPath();
    ctx.moveTo(-mount.width / 2, -1.95);
    ctx.lineTo(-nozzleOffset(mount), -2.6);
    ctx.lineTo(-nozzleOffset(mount), 2.6);
    ctx.lineTo(-mount.width / 2, 1.95);
    ctx.stroke();
  }
}

/** Engine identity colours: game data, shared by the builder canvas and its cards. */
export const ENGINE_ACCENT = {
  fusion: "#c6ff32",
  plasma: "#ffb52e",
  ion: "#29baff",
} as const;

/**
 * Slot overlay inks. Production passes COLOR roles: `lime` is the selected
 * ink for occupied slots, `dark` the void and `ivory` the text. Preserved
 * studies pass their own values.
 */
export interface SlotPalette {
  dark: string;
  lime: string;
  ivory: string;
}
/** Hangar and ShipCAD overlay dimensions in world units. */
export const SLOT_STYLE = {
  width: 35.1 / 7,
  height: 41.6 / 7,
  gap: 2.6 / 7,
  border: 0.975 / 7,
  linkWidth: 0.09285714285714286,
} as const;
// Give Canvas a normal font size even when a label spans less than one WU.
// Keep the anchor in slot coordinates and isolate the transform to the glyphs.
function slotText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  weight: 400 | 700 = 400,
) {
  const fontSize = 32;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / fontSize, size / fontSize);
  ctx.font = canvasFont(fontSize, weight);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Shared mount overlay for the Hangar and geometry authoring tools. */
export function drawSlot(
  ctx: CanvasRenderingContext2D,
  mount: BuildMount,
  number: number | string,
  selected: boolean,
  palette: SlotPalette,
  backgroundOnly = false,
  language: { symbol: string; label: string } = mount.language ??
    SLOT_TYPES[mount.type],
) {
  ctx.save();
  // Convert ship-local forward +x into the study's upright slot coordinates.
  ctx.rotate(Math.PI / 2);
  const { width, height, gap, border } = SLOT_STYLE;
  const w = width / 2 + gap,
    h = height / 2 + gap,
    cw = w + 3.25 / 7,
    ch = h + 3.25 / 7;
  const ink = mount.part ? palette.lime : palette.dark;
  if (backgroundOnly) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = mount.part ? palette.dark : palette.lime;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.restore();
    return;
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ink;
  ctx.lineWidth = border;
  if (mount.linkedTo) ctx.setLineDash([gap, 1.95 / 7]);
  ctx.strokeRect(-w, -h, w * 2, h * 2);
  ctx.setLineDash([]);
  if (selected && !mount.linkedTo) {
    ctx.strokeStyle = palette.lime;
    ctx.lineWidth = 1.95 / 7;
    ctx.beginPath();
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ctx.moveTo(x * (cw - 7.8 / 7), y * ch);
      ctx.lineTo(x * cw, y * ch);
      ctx.lineTo(x * cw, y * (ch - 7.8 / 7));
    }
    ctx.stroke();
  }
  if (!mount.part) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.7;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    slotText(ctx, language.symbol, 0, 0, 20.8 / 7, 700);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = palette.dark;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(-cw - 14.95 / 7, -ch - 7.8 / 7, 14.3 / 7, 10.4 / 7);
  ctx.globalAlpha = 1;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.ivory;
  slotText(
    ctx,
    typeof number === "number" ? String(number).padStart(2, "0") : number,
    -cw - 3.25 / 7,
    -ch,
    7.15 / 7,
  );
  ctx.translate(-w - gap, h);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  slotText(ctx, language.label, 0, 0, 5.2 / 7);
  ctx.restore();
}

/** Ship-local nozzle origin in flight units, shared by steady and paid exhaust. */
export function buildNozzlePose(build: FlightLoadout, mount: BuildMount) {
  const offset = engineOffset(build, mount) - nozzleOffset(mount);
  return {
    x: mount.x + offset * Math.cos(mount.angle),
    y: mount.y + offset * Math.sin(mount.angle),
    angle: mount.angle,
  };
}

/** Emission uses the same mount/nozzle geometry as the ship drawing. */
export function buildPlumeEmitters(build: FlightLoadout): PlumeEmitter[] {
  const emitters: PlumeEmitter[] = buildMounts(build)
    .filter((mount) => mount.part && PARTS[mount.part].category === "E")
    .map((mount) => ({
      style: mount.part === "plasma" ? "plasma" : "default",
      beam: mount.part ? partIon(PARTS[mount.part])?.beam : undefined,
      ...buildNozzlePose(build, mount),
      output: 0,
    }));
  const group = stabilizerGroup(build.chassis);
  if (group.installation === "built-in" || build.stabilizers) {
    for (const m of group.pairs)
      for (const side of [-1, 1])
        emitters.push({
          beam: LIGHT_ION_BEAM,
          x: m.x - STABILIZER_OUTLET_DEPTH * m.fx,
          y: side * m.y + side * STABILIZER_OUTLET_DEPTH * m.fy,
          angle: Math.atan2(-side * m.fy, m.fx),
          output: 0,
        });
  }
  return emitters;
}

export function nozzleOffset(mount: BuildMount) {
  if (!mount.part || PARTS[mount.part].category !== "E")
    return mount.width / 2 + 1.95;
  return -Math.min(
    ...ENGINE_ART[engineArtId(mount.part)][0].flatMap((face) =>
      face.points.map((p) => p[0]),
    ),
  );
}
function polygon(
  ctx: CanvasRenderingContext2D,
  points: readonly (readonly [number, number])[],
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}
export function barrelLength(mount: BuildMount) {
  if (mount.part === "drone-launcher") return LAUNCHER_ANCHOR;
  if (mount.part === "plasma-rifle")
    return -PLASMA_RIFLE_MOUTHS.primary[1] * PLASMA_RIFLE_SCALE;
  if (mount.part === "light-ion-cannon") return ION_CANNON_MUZZLE;
  if (mount.part === "ion-point-defence") return POINT_DEFENCE_MUZZLE;
  return mount.width / 2 + (mount.part === "rail" ? 0.65 : 0);
}

/** Same transform and barrel geometry as drawBuild; local angles include the slot. */
export function weaponPose(
  ship: Pick<GameObject, "pos" | "rotation">,
  mount: BuildMount,
  localAngle = mount.angle,
) {
  const cos = Math.cos(ship.rotation),
    sin = Math.sin(ship.rotation);
  const x = ship.pos.x + (mount.x * cos - mount.y * sin);
  const y = ship.pos.y + (mount.x * sin + mount.y * cos);
  const angle = ship.rotation + localAngle;
  const length = barrelLength(mount);
  const lateral =
    mount.part === "light-ion-cannon"
      ? ION_CANNON_MUZZLE_SIDE
      : mount.part === "ion-point-defence"
        ? POINT_DEFENCE_MUZZLE_SIDE
        : 0;
  return {
    x,
    y,
    angle,
    muzzleX: x + Math.cos(angle) * length - Math.sin(angle) * lateral,
    muzzleY: y + Math.sin(angle) * length + Math.cos(angle) * lateral,
  };
}

export function droneRailPose(
  ship: Pick<GameObject, "pos" | "rotation">,
  mount: BuildMount,
) {
  const pose = weaponPose(ship, mount);
  return {
    ...pose,
    x: pose.x + Math.cos(pose.angle) * DRONE_SEAT,
    y: pose.y + Math.sin(pose.angle) * DRONE_SEAT,
  };
}

/** The two fixed purge mouths in world space, with their outward axes. */
export function plasmaVentOutlets(
  ship: Pick<GameObject, "pos" | "rotation">,
  mount: BuildMount,
) {
  const pose = weaponPose(ship, mount);
  const c = Math.cos(pose.angle),
    s = Math.sin(pose.angle);
  return ([PLASMA_RIFLE_MOUTHS.left, PLASMA_RIFLE_MOUTHS.right] as const).map(
    ([across, aft], index) => {
      const forward = -aft * PLASMA_RIFLE_SCALE,
        side = across * PLASMA_RIFLE_SCALE;
      return {
        x: pose.x + forward * c - side * s,
        y: pose.y + forward * s + side * c,
        angle: pose.angle + PLASMA_RIFLE_PURGE_STRIPS[index].angle,
      };
    },
  ) as [
    { x: number; y: number; angle: number },
    { x: number; y: number; angle: number },
  ];
}

/** Conservative circular collision envelope, including the accepted forward tip. */
function baseBuildCollisionRadius(build: FlightLoadout) {
  if (build.chassis === "bug") return LHI_BUG_CHASSIS.contactRadiusFlight;
  if (build.chassis === "corvette-mk1")
    return CORVETTE_MK1_CHASSIS.contactRadius;
  if (
    build.chassis === "ahk-mk1" ||
    build.chassis === "wasp" ||
    build.chassis === "fiddler"
  ) {
    const hull = Math.max(
      ...(build.chassis === "ahk-mk1"
        ? AHK_MK1_DRAWING.facets
        : (build.chassis === "wasp" ? WASP : FIDDLER).facets
      ).flatMap((facet) => facet.points.map(([x, y]) => Math.hypot(x, y))),
    );
    const fittings = buildMounts(build).map((mount) => {
      const forward =
        mount.part === "light-ion-cannon" ||
        mount.part === "ion-point-defence" ||
        mount.part === "rail" ||
        mount.part === "laser"
          ? barrelLength(mount)
          : mount.width / 2;
      const rear =
        mount.part && PARTS[mount.part].category === "E"
          ? nozzleOffset(mount)
          : mount.width / 2;
      return (
        Math.hypot(mount.x, mount.y) +
        Math.hypot(Math.max(forward, rear), Math.max(mount.height / 2, 2.6))
      );
    });
    return Math.max(hull, ...fittings);
  }
  if (build.chassis === "corvette") {
    const hull = Math.max(
      ...CRUISER.facets.flatMap((f) =>
        f.points.map(([x, y]) => Math.hypot(x, y)),
      ),
    );
    const fittings = buildMounts(build).map(
      (m) =>
        Math.hypot(m.x, m.y) + Math.hypot(m.width / 2 + 1.95, m.height / 2),
    );
    return Math.max(hull, ...fittings);
  }
  if (build.chassis === "scout") {
    const hull = Math.max(
      ...SCOUT.facets.flatMap((facet) =>
        facet.points.map(([x, y]) => Math.hypot(x, y)),
      ),
      Math.hypot(SCOUT.cockpit.x, SCOUT.cockpit.y) + SCOUT.cockpit.collarRadius,
    );
    const fittings = buildMounts(build).map((mount) => {
      const forward =
        mount.part === "light-ion-cannon" ||
        mount.part === "ion-point-defence" ||
        mount.part === "rail" ||
        mount.part === "laser"
          ? barrelLength(mount)
          : mount.width / 2;
      const rear =
        mount.part && PARTS[mount.part].category === "E"
          ? nozzleOffset(mount)
          : mount.width / 2;
      return (
        Math.hypot(mount.x, mount.y) +
        Math.hypot(Math.max(forward, rear), Math.max(mount.height / 2, 2.6))
      );
    });
    return Math.max(hull, ...fittings);
  }
  return build.chassis === "fighter-mk2"
    ? FIGHTER_MK2_CHASSIS.contactRadius
    : FIGHTER.contactRadius;
}

/** Include every actual accepted engine vertex, including the Scout mounting offset. */
export function buildCollisionRadius(build: FlightLoadout) {
  let radius = baseBuildCollisionRadius(build);
  for (const mount of buildMounts(build)) {
    if (mount.part !== "plasma-rifle" && mount.part !== "drone-launcher")
      continue;
    const cos = Math.cos(mount.angle),
      sin = Math.sin(mount.angle);
    for (const [forward, across] of mount.part === "drone-launcher"
      ? LAUNCHER_ENVELOPE
      : PLASMA_RIFLE_ENVELOPE) {
      radius = Math.max(
        radius,
        Math.hypot(
          mount.x + forward * cos - across * sin,
          mount.y + forward * sin + across * cos,
        ),
      );
    }
  }
  for (const mount of buildMounts(build)) {
    if (mount.part === "ion-point-defence") {
      // The turret turns, so its muzzle may point anywhere about the pivot.
      radius = Math.max(
        radius,
        Math.hypot(mount.x, mount.y) + barrelLength(mount),
      );
      continue;
    }
    if (mount.part !== "light-ion-cannon") continue;
    const tip = barrelLength(mount);
    radius = Math.max(
      radius,
      Math.hypot(
        mount.x + Math.cos(mount.angle) * tip,
        mount.y + Math.sin(mount.angle) * tip,
      ),
    );
  }
  for (const mount of buildMounts(build)) {
    if (!mount.part || PARTS[mount.part].category !== "E") continue;
    const offset = engineOffset(build, mount);
    for (const face of ENGINE_ART[engineArtId(mount.part)][0])
      for (const [x, y] of face.points) {
        radius = Math.max(
          radius,
          Math.hypot(
            mount.x +
              (x + offset) * Math.cos(mount.angle) -
              y * Math.sin(mount.angle),
            mount.y +
              (x + offset) * Math.sin(mount.angle) +
              y * Math.cos(mount.angle),
          ),
        );
      }
  }
  return radius;
}
