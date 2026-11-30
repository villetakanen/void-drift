import { canvasFont } from "./typography";

/** Canvas text does not trigger webfont loading; redraw after this settles. */
export async function loadCanvasFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.allSettled([
    document.fonts.load(canvasFont(16, 400)),
    document.fonts.load(canvasFont(16, 700)),
  ]);
}
