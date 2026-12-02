import { expect, test } from "../helpers/local-browser";

test("imported artwork remains visible after reopening the draft", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await page.getByLabel("Import PNG or SVG").setInputFiles({
    name: "mark.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="red"/></svg>',
    ),
  });
  await expect(page.getByLabel("Rotation (clockwise °)")).toBeVisible();
  const redPixels = () =>
    page.locator(".editor > canvas").evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext("2d")
        ?.getImageData(0, 0, canvas.width, canvas.height).data;
      if (!pixels) return 0;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 180 && pixels[i + 1] < 70 && pixels[i + 2] < 70)
          count++;
      return count;
    });
  await expect.poll(redPixels).toBeGreaterThan(20);
  await page.reload();
  await expect.poll(redPixels).toBeGreaterThan(20);
});
