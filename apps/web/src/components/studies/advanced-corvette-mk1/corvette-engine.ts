import { z } from "zod";

export const CorvetteEngineSchema = z.enum([
  "ion",
  "heavy-ion",
  "service-ion",
  "plasma",
  "fusion",
]);
export type CorvetteEngine = z.infer<typeof CorvetteEngineSchema>;
