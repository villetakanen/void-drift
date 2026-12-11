import {
  type CadRect,
  fitReferenceImage,
  isReferenceImageType,
} from "../lib/reference-image";

// What shows behind the model on the stage. Display only: nothing here touches
// the model, the mode or the selection. Lasts for the page session.

export type DecodedImage = { url: string; width: number; height: number };
export type ReferenceImage = { url: string; rect: CadRect };
export type LayerPlacement = "off" | "under" | "over";
export type ReferencePreset = "wasp" | "scout" | "fighter-mk2";
export type ReferenceSource = ReferencePreset | "upload";
export type StageSize = { width: number; height: number; scale: number };

export const TYPE_ERROR = "Choose a PNG, JPEG or WebP image.";
export const DECODE_ERROR = "That image could not be read.";

// Decode a file in the browser through an object URL; it is never uploaded.
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight)
      throw new Error("Empty image");
    return { url, width: image.naturalWidth, height: image.naturalHeight };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export class BackdropState {
  grid = $state<LayerPlacement>("under");
  guides = $state<LayerPlacement>("under");
  sky = $state(false);
  reference = $state<LayerPlacement>("off");
  source = $state<ReferenceSource>("wasp");
  image = $state<ReferenceImage | null>(null);
  error = $state("");
  #request = 0;
  #decode: (file: File) => Promise<DecodedImage>;
  #release: (url: string) => void;

  constructor(
    decode: (file: File) => Promise<DecodedImage> = decodeImageFile,
    release: (url: string) => void = (url) => URL.revokeObjectURL(url),
  ) {
    this.#decode = decode;
    this.#release = release;
  }

  selectSource(source: ReferenceSource) {
    if (source === "upload" && !this.image) return;
    this.#request++;
    if (source !== "upload" && this.image) {
      this.#release(this.image.url);
      this.image = null;
    }
    this.source = source;
    if (this.reference === "off") this.reference = "under";
  }

  async choose(file: File, stage: StageSize) {
    // A wrong type is rejected at once and leaves any pending choice running.
    if (!isReferenceImageType(file.type)) {
      this.error = TYPE_ERROR;
      return;
    }
    const request = ++this.#request;
    let decoded: DecodedImage;
    try {
      decoded = await this.#decode(file);
    } catch {
      if (request === this.#request) this.error = DECODE_ERROR;
      return;
    }
    // A later choice supersedes this one.
    if (request !== this.#request) {
      this.#release(decoded.url);
      return;
    }
    let rect: CadRect;
    try {
      rect = fitReferenceImage(
        decoded.width,
        decoded.height,
        stage.width,
        stage.height,
        stage.scale,
      );
    } catch {
      this.#release(decoded.url);
      this.error = DECODE_ERROR;
      return;
    }
    if (this.image) this.#release(this.image.url);
    this.image = { url: decoded.url, rect };
    this.source = "upload";
    if (this.reference === "off") this.reference = "under";
    this.error = "";
  }

  dispose() {
    this.#request++;
    if (this.image) this.#release(this.image.url);
    this.image = null;
    this.source = "wasp";
    this.reference = "off";
  }
}
