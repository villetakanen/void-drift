import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// A native slider must not round an off-step panel height on press.

const setup = async (page: Page) => {
  await page.goto("/lab/ship-cad");
  const rail = (name: string) => page.getByRole("radio", { name, exact: true });
  const surfaces = page.getByRole("listbox", { name: "Model surfaces" });
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const sheet = page.getByRole("complementary", { name: "Tool options" });
  const commands = sheet.getByRole("group", { name: "Surface options" });
  // CAD points inside the first five seeded port faces, in model face order.
  const inside = [
    [-4, -8],
    [-7, 4],
    [-3.6, 8.6],
    [-2.6, 11],
    [-1.3, 13.3],
  ] as const;
  const pointForFace = (face: number) => {
    const point = inside[face];
    if (!point) throw new Error(`Unknown face: ${face}`);
    return stagePoint(surfaces, point[0], point[1]);
  };
  return {
    rail,
    surfaces,
    link: commands.getByRole("button", { name: "Link", exact: true }),
    zHeight: page.getByRole("slider", { name: "Z height", exact: true }),
    node: (id: string) => nodes.locator(`[data-node-id="body/${id}"]`),
    pick: async (face: number, shift = false) =>
      surfaces.click({
        position: await pointForFace(face),
        modifiers: shift ? ["Shift"] : [],
      }),
  };
};

// Panel flatness: link the nose-to-shoulder and shoulder-to-wing-tip faces on
// each side, then set the nose to 6; the spine rises to 3.12.
const spineAtPanelHeight = async (s: Awaited<ReturnType<typeof setup>>) => {
  await s.rail("Select Surface").click();
  await s.pick(0);
  await s.pick(1, true);
  await s.link.click();
  await s.rail("Select Node").click();
  await s.node("nose").click();
  await s.zHeight.fill("6");
  await s.node("spine").click();
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.12 u");
};

test("pressing an off-step height preserves it until a keyboard edit", async ({
  page,
}) => {
  const s = await setup(page);
  await spineAtPanelHeight(s);
  // Neither pressing the label nor the knob should round the stored height.
  const label = await page
    .locator("label", { hasText: /^Z height$/ })
    .boundingBox();
  if (!label) throw new Error("Z height label not laid out");
  await page.mouse.move(label.x + 4, label.y + label.height / 2);
  await page.mouse.down();
  await page.mouse.move(label.x + 5, label.y + label.height / 2);
  await page.mouse.up();
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.12 u");
  const box = await s.zHeight.boundingBox();
  if (!box) throw new Error("Z height not laid out");
  const knob = {
    x: box.x + 8 + ((box.width - 16) * (3.12 + 12)) / 24,
    y: box.y + box.height / 2,
  };
  await page.mouse.move(knob.x, knob.y);
  await page.mouse.down();
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.12 u");
  await page.mouse.up();
  await s.zHeight.focus();
  await page.keyboard.press("ArrowUp");
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.5 u");
});
