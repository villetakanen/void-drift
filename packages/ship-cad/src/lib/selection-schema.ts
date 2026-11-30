import { z } from "zod";
import { elementIdSchema } from "./model-schema";

// An element kind is the kind of element a selection mode selects; a mode is
// named by its kind.
export const elementKindSchema = z.enum(["node", "surface", "object"]);
export type ElementKind = z.infer<typeof elementKindSchema>;
export type SelectionMode = ElementKind;
export const ELEMENT_KINDS = elementKindSchema.options;

// A reference names an element's kind and its stable identity in the model.
export const elementRefSchema = z.object({
  kind: elementKindSchema,
  id: elementIdSchema,
});
export type ElementRef = z.infer<typeof elementRefSchema>;

const idListSchema = z
  .array(elementIdSchema)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "A selection holds each element at most once",
  });

export const selectionStateSchema = z
  .object({
    mode: elementKindSchema,
    // One selection per kind, in the order elements joined it.
    selections: z.object({
      node: idListSchema,
      surface: idListSchema,
      object: idListSchema,
    }),
    hover: elementRefSchema.nullable(),
  })
  .refine((state) => state.hover === null || state.hover.kind === state.mode, {
    message: "The hover candidate must be of the active kind",
    path: ["hover"],
  });
export type SelectionState = z.infer<typeof selectionStateSchema>;
