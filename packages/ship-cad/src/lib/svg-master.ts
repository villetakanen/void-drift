import { STABILIZER_ART } from "@void-drift/core";
import { circleCorners, circleGradient } from "./circle-art";
import { getCockpit } from "./cockpit-catalog";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import { fillGroups, resolveFaces } from "./model";
import type { Model } from "./model-schema";
import { serializeModel } from "./saved-model";
import { stabilizerTransform } from "./stabilizer-art";
import { LEGACY_TO_WU } from "./world-units";

type Point = { x: number; y: number };
const clipPath = (vertices: readonly Point[]) =>
  `M ${vertices.map(({ x, y }) => `${x} ${y}`).join(" L ")} Z`;
const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

/** Produce a self-contained, bow-up SVG and its canonical saved model. */
export function toSvgMaster(model: Model): string {
  const serialized = serializeModel(model);
  if (serialized === null) throw new Error("Cannot export an invalid model");
  const faces = resolveFaces(model);
  // Rebase well before SVG engines' float precision can erase cabin offsets:
  // at 1e6 a 32-bit float still resolves 1/16 unit. Measure half the span
  // separately so opposite finite extremes cannot overflow during subtraction.
  const centers: Point[] = [
    ...faces.flatMap((face) => face.vertices),
    ...model.parts.filter((part) => part.kind !== "mesh"),
    ...(model.stabilizers ?? []).flatMap((pair) => [
      { x: pair.x, y: pair.y },
      { x: -pair.x, y: pair.y },
    ]),
  ];
  const rebase = centers.some(
    ({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) > 1e6,
  );
  const origin = rebase ? centers[0] : { x: 0, y: 0 };
  const halfSpan = rebase
    ? centers.reduce(
        (max, { x, y }) =>
          Math.max(
            max,
            Math.abs(x / 2 - origin.x / 2),
            Math.abs(y / 2 - origin.y / 2),
          ),
        0,
      )
    : 0;
  const maxRadius = model.parts.reduce(
    (max, part) => (part.kind === "circle" ? Math.max(max, part.radius) : max),
    0,
  );
  const extent = Math.max(halfSpan, maxRadius);
  const scale = extent > 5e99 ? 0.5 / extent : 1;
  const coordinate = (value: number, base: number) =>
    scale === 1 ? value - base : value * scale - base * scale;
  const scaled = ({ x, y }: Point): Point => ({
    x: coordinate(x, origin.x),
    y: coordinate(y, origin.y),
  });
  const bounds: Point[] = [];
  const defs: string[] = [];
  const body: string[] = [];
  let stampIndex = 0;
  let circleIndex = 0;
  for (const part of model.parts) {
    if (part.kind === "circle") {
      const circle = { ...part, ...scaled(part), radius: part.radius * scale };
      bounds.push(...circleCorners(circle));
      const id = `circle-${circleIndex++}`;
      const { x1, y1, x2, y2, start, end } = circleGradient(circle);
      defs.push(
        `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0%" stop-color="${escapeXml(start)}"/><stop offset="100%" stop-color="${escapeXml(end)}"/></linearGradient>`,
      );
      body.push(
        `<circle cx="${circle.x}" cy="${circle.y}" r="${circle.radius}" fill="url(#${id})"/>`,
      );
      continue;
    }
    if (part.kind === "cockpit") {
      const cockpit = getCockpit(part.cockpit);
      const footprint = cockpit.footprint;
      const center = scaled(part);
      const masterScale = scale * LEGACY_TO_WU;
      if (footprint.kind === "circle") {
        bounds.push(
          ...circleCorners({
            ...center,
            radius: footprint.radius * masterScale,
          }),
        );
      } else {
        bounds.push(
          ...footprint.points.map(([x, y]) => ({
            x: center.x + x * masterScale,
            y: center.y + y * masterScale,
          })),
        );
      }
      const box = cockpit.viewBox;
      const href = `data:image/svg+xml,${encodeURIComponent(cockpit.svg)}`;
      body.push(
        `<image x="${center.x + box.x * masterScale}" y="${center.y + box.y * masterScale}" width="${box.width * masterScale}" height="${box.height * masterScale}" xlink:href="${escapeXml(href)}"/>`,
      );
      continue;
    }
    const meshFaces = faces.filter((face) => face.mesh === part.id);
    for (const group of fillGroups(model, meshFaces)) {
      const paths = group.map((face) => {
        const vertices = face.vertices.map(scaled);
        bounds.push(...vertices);
        return `M ${vertices.map(({ x, y }) => `${x} ${y}`).join(" L ")} Z`;
      });
      body.push(
        `<path d="${paths.join(" ")}" fill="${escapeXml(group[0].color)}"/>`,
      );
    }
    for (const stamp of part.stamps ?? []) {
      if (!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/i.test(stamp.dataUrl))
        continue;
      const pieces = projectMeshStamp(meshFaces, stamp);
      if (!pieces.length) continue;
      const id = `art-${stampIndex++}`;
      defs.push(
        `<image id="${id}" width="1" height="1" preserveAspectRatio="none" xlink:href="${escapeXml(stamp.dataUrl)}"/>`,
      );
      groupMeshStampPieces(pieces).forEach((group, index) => {
        const clip = `${id}-clip-${index}`;
        defs.push(
          `<clipPath id="${clip}" clipPathUnits="userSpaceOnUse"><path clip-rule="nonzero" d="${group.clips.map((clip) => clipPath(clip.map(scaled))).join(" ")}"/></clipPath>`,
        );
        body.push(
          `<g clip-path="url(#${clip})"><use href="#${id}" xlink:href="#${id}" transform="matrix(${group.transform.map((value, i) => (i === 4 ? coordinate(value, origin.x) : i === 5 ? coordinate(value, origin.y) : value * scale)).join(" ")})"/></g>`,
        );
      });
    }
  }
  for (const pair of model.stabilizers ?? []) {
    for (const side of [-1, 1] as const) {
      const t = stabilizerTransform(pair, side);
      const center = scaled({ x: t.x, y: t.y });
      const { housing, vent, bevel, slit } = STABILIZER_ART;
      // The housing encloses the other painted elements. Transform its vertices
      // to include rotated outlets in the exported viewBox.
      bounds.push(
        ...housing.points.map(([x, y]) => ({
          x: center.x + (t.a * x + t.c * y) * scale,
          y: center.y + (t.b * x + t.d * y) * scale,
        })),
      );
      body.push(
        `<g transform="matrix(${t.a * scale} ${t.b * scale} ${t.c * scale} ${t.d * scale} ${center.x} ${center.y})"><path d="M ${housing.points.map(([x, y]) => `${x} ${y}`).join(" L ")} Z" fill="${housing.color}"/><rect x="${vent.x}" y="${vent.y}" width="${vent.width}" height="${vent.height}" fill="${vent.color}"/>${[bevel, slit].map((line) => `<line x1="${line.x}" y1="${line.y1}" x2="${line.x}" y2="${line.y2}" stroke="${line.color}" stroke-width="${line.width}"/>`).join("")}</g>`,
      );
    }
  }
  const xs = bounds.map((p) => p.x);
  const ys = bounds.map((p) => p.y);
  const minX = bounds.length ? Math.min(...xs) : 0;
  const minY = bounds.length ? Math.min(...ys) : 0;
  const width = bounds.length ? Math.max(...xs) - minX : 1;
  const height = bounds.length ? Math.max(...ys) - minY : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${minX} ${minY} ${width || 1} ${height || 1}">\n  <metadata id="shipcad-model">${escapeXml(serialized.replace(/[\uFFFE\uFFFF]/g, (char) => `\\u${char.charCodeAt(0).toString(16)}`))}</metadata>\n${defs.length ? `  <defs>\n    ${defs.join("\n    ")}\n  </defs>\n` : ""}  ${body.join("\n  ")}\n</svg>\n`;
}
