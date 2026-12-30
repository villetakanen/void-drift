import { bodyBounds } from "../lib/body";
import { circleCorners } from "../lib/circle-art";
import { cockpitShapes } from "../lib/cockpit";
import { meshOutlines, type ResolvedFace } from "../lib/model";
import type { Model } from "../lib/model-schema";
import { faceExtrema } from "../lib/outline";

// Model-only facts: never rebuild these when the view changes.
export function stageGeometry(model: Model, faces: ResolvedFace[]) {
  return model.parts.map((part) => {
    if (part.kind === "circle") {
      return {
        id: part.id,
        part,
        shapes: [],
        bounds: bodyBounds(circleCorners(part)),
        faces: [],
      };
    }
    const shapes =
      part.kind === "cockpit"
        ? cockpitShapes(part)
        : meshOutlines(model, part.id);
    const points =
      part.kind === "mesh"
        ? faces.filter((f) => f.mesh === part.id).flatMap(faceExtrema)
        : shapes.flat();
    return {
      id: part.id,
      part,
      shapes,
      bounds: points.length ? bodyBounds(points) : null,
      faces:
        part.kind === "mesh"
          ? faces
              .filter((face) => face.mesh === part.id)
              .map((face) => ({
                face,
                bounds: bodyBounds(faceExtrema(face)),
              }))
          : [],
    };
  });
}

export type PlanBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};
export function intersects(a: PlanBounds, b: PlanBounds): boolean {
  return (
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
  );
}
