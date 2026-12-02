import { getCockpit } from "@void-drift/design-system/cockpits";
import {
  groupMeshStampPieces,
  projectMeshStamp,
} from "./mesh-stamp-projection";
import { fillGroups, resolveFaces } from "./model";
import type { Model } from "./model-schema";

type Point = { x: number; y: number };
const clipPath = (vertices: readonly Point[]) =>
  `M ${vertices.map(({ x, y }) => `${x} ${y}`).join(" L ")} Z`;
const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

/** Produce a self-contained, bow-up SVG containing only the model's artwork. */
export function toSvgMaster(model: Model): string {
  const faces = resolveFaces(model);
  const bounds: Point[] = [];
  const defs: string[] = [];
  const body: string[] = [];
  let stampIndex = 0;
  for (const part of model.parts) {
    if (part.kind === "cockpit") {
      const cockpit = getCockpit(part.cockpit);
      const footprint = cockpit.footprint;
      if (footprint.kind === "circle") {
        bounds.push(
          { x: part.x - footprint.radius, y: part.y - footprint.radius },
          { x: part.x + footprint.radius, y: part.y + footprint.radius },
        );
      } else {
        bounds.push(
          ...footprint.points.map(([x, y]) => ({
            x: x + part.x,
            y: y + part.y,
          })),
        );
      }
      const box = cockpit.viewBox;
      const href = `data:image/svg+xml,${encodeURIComponent(cockpit.svg)}`;
      body.push(
        `<image x="${part.x + box.x}" y="${part.y + box.y}" width="${box.width}" height="${box.height}" xlink:href="${escapeXml(href)}"/>`,
      );
      continue;
    }
    const meshFaces = faces.filter((face) => face.mesh === part.id);
    for (const group of fillGroups(model, meshFaces)) {
      const paths = group.map((face) => {
        bounds.push(...face.vertices);
        return `M ${face.vertices.map(({ x, y }) => `${x} ${y}`).join(" L ")} Z`;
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
          `<clipPath id="${clip}" clipPathUnits="userSpaceOnUse"><path clip-rule="nonzero" d="${group.clips.map(clipPath).join(" ")}"/></clipPath>`,
        );
        body.push(
          `<g clip-path="url(#${clip})"><use href="#${id}" xlink:href="#${id}" transform="matrix(${group.transform.join(" ")})"/></g>`,
        );
      });
    }
  }
  const xs = bounds.map((p) => p.x);
  const ys = bounds.map((p) => p.y);
  const minX = bounds.length ? Math.min(...xs) : 0;
  const minY = bounds.length ? Math.min(...ys) : 0;
  const width = bounds.length ? Math.max(...xs) - minX : 1;
  const height = bounds.length ? Math.max(...ys) - minY : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${minX} ${minY} ${width || 1} ${height || 1}">\n${defs.length ? `  <defs>\n    ${defs.join("\n    ")}\n  </defs>\n` : ""}  ${body.join("\n  ")}\n</svg>\n`;
}
