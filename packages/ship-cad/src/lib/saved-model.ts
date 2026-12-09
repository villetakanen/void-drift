import { type Model, modelSchema, version0ModelSchema } from "./model-schema";
import { validateModel } from "./model-validity";

export type ModelDecodeResult =
  | { kind: "valid"; model: Model }
  | { kind: "invalid" }
  | { kind: "unsupported" };

function parseJson(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

/** Classify canonical JSON before interpreting any version-specific fields. */
export function decodeModel(json: string): ModelDecodeResult {
  const value = parseJson(json);
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return { kind: "invalid" };
  const version = (value as { version?: unknown }).version;
  if (typeof version !== "number" || !Number.isFinite(version))
    return { kind: "invalid" };
  if (version !== 0) return { kind: "unsupported" };
  const parsed = version0ModelSchema.safeParse(value);
  if (!parsed.success || !validateModel(parsed.data).valid)
    return { kind: "invalid" };
  const { version: _, ...model } = parsed.data;
  return { kind: "valid", model };
}

/** Convert only the known unversioned JSON shape to canonical JSON. */
export function convertUnversionedModel(json: string): string | null {
  const value = parseJson(json);
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    Object.hasOwn(value, "version")
  )
    return null;
  const parsed = modelSchema.safeParse(value);
  if (!parsed.success || !validateModel(parsed.data).valid) return null;
  return JSON.stringify({ version: 0, ...parsed.data });
}

/** Serialize the same validated, canonical model for autosave and export. */
export function serializeModel(model: Model): string | null {
  const parsed = modelSchema.safeParse(model);
  if (!parsed.success || !validateModel(parsed.data).valid) return null;
  return JSON.stringify({ version: 0, ...parsed.data });
}
