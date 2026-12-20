import {
  CIRCLE_MODEL_VERSION,
  CURRENT_MODEL_VERSION,
  DEFAULT_LIGHT,
  FACET_RESPONSE_MODEL_VERSION,
  formatVersionSchema,
  LIGHT_MODEL_VERSION,
  laterVersion,
  layerHeadersSchema,
  legacyHeightSchema,
  type Model,
  modelSchema,
  type OpaqueLayer,
  opaqueLayers,
  STABILIZER_MODEL_VERSION,
  version0ModelSchema,
} from "./model-schema";
import { validateModel } from "./model-validity";
import { LEGACY_TO_WU } from "./world-units";

export type ModelDecodeResult =
  | { kind: "valid"; model: Model; migrated?: true }
  | { kind: "invalid" }
  | { kind: "unsupported"; reason?: "unsafe-legacy-geometry" };

function parseObject(json: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(json);
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function upgradeLegacy(value: Record<string, unknown>): Model | null {
  if (!legacyHeightSchema.safeParse(value).success) return null;
  const parsed = version0ModelSchema.safeParse(value);
  if (!parsed.success) return null;
  const model = {
    ...parsed.data,
    version: LIGHT_MODEL_VERSION,
    light: { ...DEFAULT_LIGHT },
  };
  return validateModel(model).valid ? model : null;
}

function readCurrent(value: Record<string, unknown>): Model | null {
  if (
    typeof value.version === "string" &&
    value.version.startsWith("1.") &&
    !legacyHeightSchema.safeParse(value).success
  )
    return null;
  const headers = layerHeadersSchema.safeParse(value.parts);
  if (!headers.success || !Array.isArray(value.parts)) return null;
  const known: unknown[] = [];
  const opaque: OpaqueLayer[] = [];
  for (const [i, { kind }] of headers.data.entries()) {
    const record = value.parts[i];
    if (kind === "mesh" || kind === "cockpit" || kind === "circle")
      known.push(record);
    else opaque.push({ before: known.length, record });
  }
  return normalizeKnown({
    ...value,
    parts: known,
    ...(opaque.length && { [opaqueLayers]: opaque }),
  });
}

// Zod validates all known fields. Keep the original JSON objects so every
// extension, even a field named "__proto__", stays attached to its owner.
// Only part names and mesh colormaps can be filled during normalization.
function normalizeKnown(value: Record<string, unknown>): Model | null {
  const parsed = modelSchema.safeParse(value);
  if (!parsed.success) return null;
  const model = value as Model;
  const parts = model.parts.map((part, i) => {
    const normalized = parsed.data.parts[i];
    return normalized.kind === "mesh"
      ? { ...part, name: normalized.name, colormap: normalized.colormap }
      : { ...part, name: normalized.name };
  });
  const normalized = { ...model, parts };
  return validateModel(normalized).valid ? normalized : null;
}

export function hasOpaqueLayers(model: Model): boolean {
  return !!model[opaqueLayers]?.length;
}

function storedParts(model: Model) {
  const hidden = model[opaqueLayers];
  if (!hidden) return model.parts;
  const parts: unknown[] = [];
  let index = 0;
  for (const { before, record } of hidden) {
    while (index < before) parts.push(model.parts[index++]);
    parts.push(record);
  }
  return parts.concat(model.parts.slice(index));
}

/** Classify canonical JSON before interpreting any version-specific fields. */
export function decodeModel(json: string): ModelDecodeResult {
  const value = parseObject(json);
  if (!value) return { kind: "invalid" };
  const version = value.version;
  let model: Model | null;
  if (typeof version === "number") {
    if (!Number.isFinite(version)) return { kind: "invalid" };
    if (version !== 0) return { kind: "unsupported" };
    model = upgradeLegacy(value);
  } else {
    const parsed = formatVersionSchema.safeParse(version);
    if (!parsed.success) return { kind: "invalid" };
    if (!parsed.data.startsWith("1.") && !parsed.data.startsWith("2."))
      return { kind: "unsupported" };
    model = readCurrent(value);
  }
  if (!model) return { kind: "invalid" };
  const migrated = !model.version?.startsWith("2.");
  if (migrated) {
    if (hasOpaqueLayers(model))
      return { kind: "unsupported", reason: "unsafe-legacy-geometry" };
    model = convertWorldUnits(model);
    if (!model) return { kind: "invalid" };
  }
  return { kind: "valid", model, ...(migrated && { migrated: true as const }) };
}

function convertWorldUnits(model: Model): Model | null {
  const scale = (n: number) => n * LEGACY_TO_WU;
  const converted = {
    ...model,
    version: "2.0.0",
    nodes: model.nodes.map((node) => ({
      ...node,
      x: scale(node.x),
      y: scale(node.y),
      z: scale(node.z),
    })),
    parts: model.parts.map((part) =>
      part.kind === "mesh"
        ? {
            ...part,
            ...(part.stamps && {
              stamps: part.stamps.map((stamp) => ({
                ...stamp,
                x: scale(stamp.x),
                y: scale(stamp.y),
                width: scale(stamp.width),
                height: scale(stamp.height),
              })),
            }),
          }
        : part.kind === "circle"
          ? {
              ...part,
              x: scale(part.x),
              y: scale(part.y),
              radius: scale(part.radius),
            }
          : { ...part, x: scale(part.x), y: scale(part.y) },
    ),
    ...(model.stabilizers && {
      stabilizers: model.stabilizers.map((pair) => ({
        ...pair,
        x: scale(pair.x),
        y: scale(pair.y),
      })),
    }),
  };
  return normalizeKnown(converted);
}

/** Upgrade supported legacy standalone JSON to world units. */
export function migrateModelV2(json: string): string | null {
  const result = decodeModel(json);
  return result.kind === "valid" && result.migrated
    ? serializeModel(result.model)
    : null;
}

function writeLegacy(value: Record<string, unknown> | null): string | null {
  if (!value || (Object.hasOwn(value, "version") && value.version !== 0))
    return null;
  const model = upgradeLegacy({ version: 0, ...value });
  return model ? JSON.stringify(model) : null;
}

/** Convert only the known unversioned JSON shape to canonical JSON. */
export function convertUnversionedModel(json: string): string | null {
  const value = parseObject(json);
  if (!value || Object.hasOwn(value, "version")) return null;
  return writeLegacy(value);
}

/** Upgrade standalone JSON for a version 0 or known unversioned design. */
export function migrateLegacyModel(json: string): string | null {
  return writeLegacy(parseObject(json));
}

/** Upgrade only standalone 1.0.0 JSON, including JSON extracted from SVG. */
export function migrateModelV1_0(json: string): string | null {
  const input = parseObject(json);
  if (input?.version !== LIGHT_MODEL_VERSION) return null;
  const model = readCurrent(input);
  return model ? serializeModel(model, CIRCLE_MODEL_VERSION) : null;
}

/** Upgrade a world-unit document without changing its classic shading. */
export function migrateModelV2_0(json: string): string | null {
  const input = parseObject(json);
  if (input?.version !== "2.0.0") return null;
  const model = readCurrent(input);
  return model ? serializeModel(model, FACET_RESPONSE_MODEL_VERSION) : null;
}

/** Serialize the same validated, canonical model for autosave and export. */
export function serializeModel(
  model: Model,
  introducedIn?: string,
): string | null {
  const source = model.version ?? CURRENT_MODEL_VERSION;
  const required = introducedIn ?? source;
  if (
    ![source, required].every(
      (v) =>
        formatVersionSchema.safeParse(v).success &&
        (v.startsWith("1.") || v.startsWith("2.")),
    )
  )
    return null;
  const minimum = laterVersion(source, required);
  const parsed = normalizeKnown({ ...model, version: minimum });
  if (!parsed) return null;
  let version = parsed.parts.some((part) => part.kind === "circle")
    ? laterVersion(minimum, CIRCLE_MODEL_VERSION)
    : minimum;
  if (parsed.stabilizers?.length)
    version = laterVersion(version, STABILIZER_MODEL_VERSION);
  if (
    parsed.light.response !== undefined ||
    parsed.light.contrast !== undefined
  )
    version = laterVersion(version, FACET_RESPONSE_MODEL_VERSION);
  return JSON.stringify({ ...parsed, version, parts: storedParts(parsed) });
}
