import { z } from "zod";

// The reference sketch's accepted file types and its placement on the stage.
// The placement is fixed in CAD units when the image is chosen, so the image
// scales and moves with the grid and the model afterwards.

export const referenceImageTypeSchema = z.enum([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export const REFERENCE_IMAGE_ACCEPT = `${referenceImageTypeSchema.options.join(",")},.png,.jpg,.jpeg,.webp,.svg`;

export function isReferenceImageType(type: string): boolean {
  return referenceImageTypeSchema.safeParse(type).success;
}

// Some platforms omit the MIME type. Do not override a conflicting declared type.
export function referenceImageFileType(file: Pick<File, "name" | "type">) {
  const type = file.type.toLowerCase();
  if (isReferenceImageType(type)) return referenceImageTypeSchema.parse(type);
  if (type && type !== "application/octet-stream") return null;
  const dot = file.name.lastIndexOf(".");
  if (dot === -1) return null;
  const extension = file.name.slice(dot + 1).toLowerCase();
  switch (extension) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "svg":
      return "image/svg+xml";
    default:
      return null;
  }
}

// An axis-aligned rectangle in CAD units; x and y name its top-left corner.
export const cadRectSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
});
export type CadRect = z.infer<typeof cadRectSchema>;

// At 100% reference zoom, each source pixel spans one CAD unit.
export function referenceImageRect(width: number, height: number): CadRect {
  return cadRectSchema.parse({
    x: -width / 2,
    y: -height / 2,
    width,
    height,
  });
}
