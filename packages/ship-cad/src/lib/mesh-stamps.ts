import {
  MESH_STAMP_ASSET_BUDGET,
  MESH_STAMP_COUNT_MAX,
  type MeshStamp,
  type Model,
  meshStampSchema,
  modelElements,
  stampAssetLength,
} from "./model-schema";

export type MeshStampPatch = Partial<
  Pick<MeshStamp, "x" | "y" | "width" | "height" | "rotation">
>;

export function addMeshStamp(
  model: Model,
  meshId: string,
  stamp: MeshStamp,
): Model {
  const parsed = meshStampSchema.safeParse(stamp);
  if (
    !parsed.success ||
    modelElements(model).some((item) => item.id === stamp.id) ||
    stampAssetLength(model) + stamp.dataUrl.length > MESH_STAMP_ASSET_BUDGET
  )
    return model;
  const mesh = model.parts.find(
    (part) => part.kind === "mesh" && part.id === meshId,
  );
  if (
    mesh?.kind !== "mesh" ||
    (mesh.stamps?.length ?? 0) >= MESH_STAMP_COUNT_MAX
  )
    return model;
  return {
    ...model,
    parts: model.parts.map((part) =>
      part === mesh
        ? { ...mesh, stamps: [...(mesh.stamps ?? []), parsed.data] }
        : part,
    ),
  };
}

export function updateMeshStamp(
  model: Model,
  meshId: string,
  id: string,
  patch: MeshStampPatch,
): Model {
  const mesh = model.parts.find(
    (part) => part.kind === "mesh" && part.id === meshId,
  );
  if (mesh?.kind !== "mesh") return model;
  const stamp = mesh.stamps?.find((item) => item.id === id);
  if (!stamp) return model;
  const next = {
    ...stamp,
    ...Object.fromEntries(
      Object.entries(patch).filter(([key]) =>
        ["x", "y", "width", "height", "rotation"].includes(key),
      ),
    ),
  };
  const parsed = meshStampSchema.safeParse(next);
  if (
    !parsed.success ||
    (Object.keys(stamp) as (keyof MeshStamp)[]).every(
      (key) => stamp[key] === parsed.data[key],
    )
  )
    return model;
  return {
    ...model,
    parts: model.parts.map((part) =>
      part === mesh
        ? {
            ...mesh,
            stamps: mesh.stamps?.map((item) =>
              item.id === id ? parsed.data : item,
            ),
          }
        : part,
    ),
  };
}

export function removeMeshStamp(
  model: Model,
  meshId: string,
  id: string,
): Model {
  const mesh = model.parts.find(
    (part) => part.kind === "mesh" && part.id === meshId,
  );
  if (mesh?.kind !== "mesh" || !mesh.stamps?.some((stamp) => stamp.id === id))
    return model;
  return {
    ...model,
    parts: model.parts.map((part) =>
      part === mesh
        ? { ...mesh, stamps: mesh.stamps?.filter((stamp) => stamp.id !== id) }
        : part,
    ),
  };
}
