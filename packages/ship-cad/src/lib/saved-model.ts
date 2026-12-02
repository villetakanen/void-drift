import { type Model, modelSchema } from "./model-schema";
import { validateModel } from "./model-validity";

/** Serialize the same validated, canonical model for autosave and export. */
export function serializeModel(model: Model): string | null {
  const parsed = modelSchema.safeParse(model);
  if (!parsed.success || !validateModel(parsed.data).valid) return null;
  return JSON.stringify(parsed.data);
}
