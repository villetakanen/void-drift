import { type Model, modelSchema } from "../lib/model-schema";
import { validateModel } from "../lib/model-validity";

export const DRAFT_KEY = "void-drift.ship-cad.model";
type StorageAccess = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function openDraft(storage: StorageAccess): {
  model: Model | null;
  failed: boolean;
} {
  let raw: string | null;
  try {
    raw = storage().getItem(DRAFT_KEY);
  } catch {
    return { model: null, failed: true };
  }
  if (raw === null) return { model: null, failed: false };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // Malformed JSON is confirmed invalid.
  }
  try {
    const parsed = modelSchema.safeParse(value);
    if (parsed.success && validateModel(parsed.data).valid)
      return { model: parsed.data, failed: false };
  } catch {
    // An unexpected validation failure does not establish invalidity.
    return { model: null, failed: true };
  }
  try {
    storage().removeItem(DRAFT_KEY);
    return { model: null, failed: false };
  } catch {
    return { model: null, failed: true };
  }
}

export function saveDraft(storage: StorageAccess, model: Model): boolean {
  try {
    const parsed = modelSchema.safeParse(model);
    if (!parsed.success || !validateModel(parsed.data).valid) return false;
    storage().setItem(DRAFT_KEY, JSON.stringify(parsed.data));
    return true;
  } catch {
    return false;
  }
}
