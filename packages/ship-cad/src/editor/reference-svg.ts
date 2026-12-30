import { z } from "zod";
import { formatVersionSchema } from "../lib/model-schema";
import { PRE_V2_UNIT_IN_WU } from "../lib/pre-v2";
import { type CadRect, cadRectSchema } from "../lib/reference-image";

// Only inspect the coordinate format. Never restore editable geometry.
const legacyMetadata = z.union([
  z.object({
    version: z.union([z.literal(0), formatVersionSchema.startsWith("1.")]),
  }),
  z.object({
    version: z.undefined(),
    nodes: z.array(z.unknown()),
    parts: z.array(z.unknown()),
    faces: z.array(z.unknown()),
    panels: z.array(z.unknown()),
  }),
]);

function hasLegacyCoordinates(metadata: string) {
  try {
    return legacyMetadata.safeParse(JSON.parse(metadata)).success;
  } catch {
    // Older references may have a marker without readable JSON.
    return false;
  }
}

export function svgRegistration(text: string): CadRect | null {
  // Avoid DTD/entity processing altogether, including external declarations.
  if (/<!DOCTYPE/i.test(text)) throw new Error("SVG doctype not supported");
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  const ns = "http://www.w3.org/2000/svg";
  if (
    root.localName !== "svg" ||
    root.namespaceURI !== ns ||
    doc.querySelector("parsererror")
  )
    throw new Error("Invalid SVG");
  const master = Array.from(root.children).find(
    (child) =>
      child.namespaceURI === ns &&
      child.localName === "metadata" &&
      child.id === "shipcad-model",
  );
  if (!master) return null;
  const viewBox = root.getAttribute("viewBox")?.trim();
  const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  const parts = viewBox?.split(/[\s,]+/) ?? [];
  if (parts.length !== 4 || !parts.every((part) => number.test(part)))
    throw new Error("Invalid ShipCAD viewBox");
  const bounds = parts.map(Number);
  const [x, y, width, height] = hasLegacyCoordinates(master.textContent ?? "")
    ? bounds.map((value) => value * PRE_V2_UNIT_IN_WU)
    : bounds;
  return cadRectSchema.parse({ x, y, width, height });
}
