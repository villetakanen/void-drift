import type { CockpitId } from "@void-drift/design-system/cockpits";
import { COCKPIT_LIST, getCockpit } from "../lib/cockpit-catalog";
import type { PlacedCockpit } from "../lib/model-schema";
import { LEGACY_TO_WU } from "../lib/world-units";

const images = new Map<CockpitId, HTMLImageElement>();
const listeners = new Set<() => void>();

export function subscribeCockpitImages(listener: () => void) {
  listeners.add(listener);
  for (const cockpit of COCKPIT_LIST) {
    if (images.has(cockpit.id)) continue;
    const image = new Image();
    images.set(cockpit.id, image);
    image.onload = () => {
      for (const notify of listeners) notify();
    };
    const svg = cockpit.svg.replace(
      /<svg\b/,
      `<svg width="${cockpit.viewBox.width * 32}" height="${cockpit.viewBox.height * 32}"`,
    );
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return () => {
    listeners.delete(listener);
  };
}

export function drawCockpit(
  ctx: CanvasRenderingContext2D,
  part: PlacedCockpit,
) {
  const image = images.get(part.cockpit);
  if (!image?.complete || !image.naturalWidth) return;
  const vb = getCockpit(part.cockpit).viewBox;
  ctx.drawImage(
    image,
    part.x + vb.x * LEGACY_TO_WU,
    part.y + vb.y * LEGACY_TO_WU,
    vb.width * LEGACY_TO_WU,
    vb.height * LEGACY_TO_WU,
  );
}
