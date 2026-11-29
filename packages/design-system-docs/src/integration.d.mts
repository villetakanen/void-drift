import type { AstroIntegration } from "astro";

export default function designSystemDocs(options: {
  examples: Record<string, string>;
}): AstroIntegration;
