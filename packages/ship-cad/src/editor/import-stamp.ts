import { MESH_STAMP_DATA_URL_MAX } from "../lib/model-schema";

// Decode in an isolated image, never insert imported markup into the document.
// Rasterizing both formats validates the bytes and leaves only a portable PNG.
export async function importStamp(file: File) {
  const svg = /\.svg$/i.test(file.name) || file.type === "image/svg+xml";
  const png = /\.png$/i.test(file.name) || file.type === "image/png";
  if ((!svg && !png) || file.size === 0 || file.size > 1_000_000)
    throw new Error("Choose a PNG or SVG under 1 MB.");
  let source: Blob = file;
  if (svg) {
    const document = new DOMParser().parseFromString(
      await file.text(),
      "image/svg+xml",
    );
    const root = document.documentElement;
    if (
      root.localName !== "svg" ||
      root.namespaceURI !== "http://www.w3.org/2000/svg" ||
      document.querySelector("parsererror")
    )
      throw new Error("Invalid SVG.");
    // An SVG with only a viewBox otherwise decodes into the browser's 300×150
    // default viewport, including letterboxing for non-2:1 artwork.
    if (!root.hasAttribute("width") && !root.hasAttribute("height")) {
      const viewBox = root
        .getAttribute("viewBox")
        ?.trim()
        .split(/[\s,]+/)
        .map(Number);
      if (
        viewBox?.length === 4 &&
        viewBox.every(Number.isFinite) &&
        viewBox[2] > 0 &&
        viewBox[3] > 0
      ) {
        const scale = 1024 / Math.max(viewBox[2], viewBox[3]);
        root.setAttribute("width", String(Math.max(1, viewBox[2] * scale)));
        root.setAttribute("height", String(Math.max(1, viewBox[3] * scale)));
      }
    }
    source = new Blob([new XMLSerializer().serializeToString(document)], {
      type: "image/svg+xml",
    });
  } else {
    const signature = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (
      signature.length !== 8 ||
      ![137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, i) => signature[i] === byte,
      )
    )
      throw new Error("Invalid PNG.");
    source = new Blob([file], { type: "image/png" });
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (
      !width ||
      !height ||
      width > 4096 ||
      height > 4096 ||
      width * height > 16_000_000
    )
      throw new Error("Image dimensions must be at most 4096 pixels per side.");
    const scale = Math.min(1, 1024 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image conversion is unavailable.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");
    if (dataUrl.length > MESH_STAMP_DATA_URL_MAX)
      throw new Error("The converted image is too large to save.");
    return { dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
