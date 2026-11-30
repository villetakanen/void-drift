import { z } from "zod";

// The reference sketch's accepted file types and its placement on the stage.
// The placement is fixed in CAD units when the image is chosen, so the image
// scales and moves with the grid and the model afterwards.

export const referenceImageTypeSchema = z.enum([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const REFERENCE_IMAGE_ACCEPT =
  referenceImageTypeSchema.options.join(",");

export function isReferenceImageType(type: string): boolean {
  return referenceImageTypeSchema.safeParse(type).success;
}

// An axis-aligned rectangle in CAD units; x and y name its top-left corner.
export const cadRectSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().positive(),
  height: z.number().finite().positive(),
});
export type CadRect = z.infer<typeof cadRectSchema>;

// Centre the image on the CAD origin, keep its aspect ratio and fit it inside
// a stage of the given CSS size, drawn at `scale` CSS px per CAD unit.
export function fitReferenceImage(
  imageWidth: number,
  imageHeight: number,
  stageWidth: number,
  stageHeight: number,
  scale: number,
): CadRect {
  const fit = Math.min(stageWidth / imageWidth, stageHeight / imageHeight);
  const width = (imageWidth * fit) / scale;
  const height = (imageHeight * fit) / scale;
  return cadRectSchema.parse({
    x: -width / 2,
    y: -height / 2,
    width,
    height,
  });
}
