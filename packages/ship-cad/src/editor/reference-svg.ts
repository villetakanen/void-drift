import { type CadRect, cadRectSchema } from "../lib/reference-image";

// Parse detached, never attach the document or read its model metadata.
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
  const master = Array.from(root.children).some(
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
  const [x, y, width, height] = parts.map(Number);
  return cadRectSchema.parse({ x, y, width, height });
}
