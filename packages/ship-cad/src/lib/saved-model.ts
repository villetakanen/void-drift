import {
  CURRENT_MODEL_VERSION,
  DEFAULT_LIGHT,
  formatVersionSchema,
  type Model,
  modelSchema,
  version0ModelSchema,
} from "./model-schema";
import { validateModel } from "./model-validity";

export type ModelDecodeResult =
  | { kind: "valid"; model: Model }
  | { kind: "invalid" }
  | { kind: "unsupported" };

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
  const parsed = version0ModelSchema.safeParse(value);
  if (!parsed.success) return null;
  const model = {
    ...parsed.data,
    version: CURRENT_MODEL_VERSION,
    light: { ...DEFAULT_LIGHT },
  };
  return validateModel(model).valid ? model : null;
}

// Zod validates all known fields. Keep the original JSON objects so every
// extension, even a field named "__proto__", stays attached to its owner.
// Only part names and mesh colormaps can be filled during normalization.
function readCurrent(value: Record<string, unknown>): Model | null {
  const parsed = modelSchema.safeParse(value);
  if (!parsed.success || !validateModel(parsed.data).valid) return null;
  const model = value as Model;
  const parts = model.parts.map((part, i) => {
    const normalized = parsed.data.parts[i];
    return normalized.kind === "mesh"
      ? { ...part, name: normalized.name, colormap: normalized.colormap }
      : { ...part, name: normalized.name };
  });
  return { ...model, parts };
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
    if (!parsed.data.startsWith("1.")) return { kind: "unsupported" };
    model = readCurrent(value);
  }
  return model ? { kind: "valid", model } : { kind: "invalid" };
}

function writeLegacy(value: Record<string, unknown> | null): string | null {
  if (!value) return null;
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

/** Serialize the same validated, canonical model for autosave and export. */
export function serializeModel(
  model: Model,
  introducedIn?: string,
): string | null {
  const source = model.version ?? CURRENT_MODEL_VERSION;
  const required = introducedIn ?? source;
  if (
    ![source, required].every(
      (v) => formatVersionSchema.safeParse(v).success && v.startsWith("1."),
    )
  )
    return null;
  const left = source.split(".").map(BigInt);
  const right = required.split(".").map(BigInt);
  const difference = left.findIndex((component, i) => component !== right[i]);
  const version =
    difference >= 0 && right[difference] > left[difference] ? required : source;
  const parsed = readCurrent({ ...model, version });
  return parsed ? JSON.stringify(parsed) : null;
}
