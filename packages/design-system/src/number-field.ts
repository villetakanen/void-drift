/** Parse a complete decimal draft without normalizing incomplete edits. */
export function parseNumberDraft(draft: string): number | undefined {
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(draft.trim())) return undefined;
  const value = Number(draft);
  return Number.isFinite(value) ? value : undefined;
}
