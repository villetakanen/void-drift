import {
  groupMeshStampPieces,
  type MeshStampPiece,
} from "../lib/mesh-stamp-projection";

export type ProjectedStamp = {
  dataUrl: string;
  pieces: readonly MeshStampPiece[];
};

// One cache per editor, shared by its stage and previews. Unused images are
// discarded when the model changes; completion only notifies while retained.
export class StampImages {
  private images = new Map<string, HTMLImageElement>();
  private listeners = new Set<() => void>();

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  retain(urls: Iterable<string>) {
    const wanted = new Set(urls);
    for (const [url, image] of this.images) {
      if (!wanted.has(url)) {
        image.onload = null;
        image.onerror = null;
        this.images.delete(url);
      }
    }
    for (const url of wanted) {
      if (this.images.has(url)) continue;
      const image = new Image();
      this.images.set(url, image);
      image.onload = () => {
        for (const listener of this.listeners) listener();
      };
      image.src = url;
    }
  }
  clear() {
    for (const image of this.images.values()) {
      image.onload = null;
      image.onerror = null;
    }
    this.images.clear();
  }
  draw(ctx: CanvasRenderingContext2D, stamps: readonly ProjectedStamp[]) {
    for (const stamp of stamps) {
      const image = this.images.get(stamp.dataUrl);
      if (!image?.complete || !image.naturalWidth) continue;
      for (const group of groupMeshStampPieces(stamp.pieces)) {
        ctx.save();
        ctx.beginPath();
        for (const clip of group.clips) {
          ctx.moveTo(clip[0].x, clip[0].y);
          for (const p of clip.slice(1)) ctx.lineTo(p.x, p.y);
          ctx.closePath();
        }
        ctx.clip("nonzero");
        ctx.transform(...group.transform);
        ctx.drawImage(image, 0, 0, 1, 1);
        ctx.restore();
      }
    }
  }
}
