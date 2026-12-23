import tokens from "../../design-system/src/styles/tokens.css?raw";
import { rowsFromDeclarations } from "./token-declarations.mjs";

// Documentation-only adapter: TokenTable still receives explicit display values.
export function tokenRows(
  guide: string,
  rows: { token: string; description: string }[],
) {
  return rowsFromDeclarations(tokens, guide, rows);
}
