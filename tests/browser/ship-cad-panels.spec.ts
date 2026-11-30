import type { Page } from "@playwright/test";
import { expect, test } from "../helpers/local-browser";

// Panels join Surface options, the shared selection, stage picking and Node
// options. The pure panel and unit tests cannot reach the button states, the
// stage's unit picking or the off-step slider, so these guard the wiring.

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
  const stagePoint = async (face: number) => {
    const box = await surfaces.boundingBox();
    if (!box) throw new Error("surface field not laid out");
    const [x, y] = inside[face];
    return { x: box.width / 2 + x * 8, y: box.height / 2 + y * 8 };
  };
  return {
    rail,
    surfaces,
    sheet,
    options: surfaces.getByRole("option"),
    selected: surfaces.locator('[role="option"][aria-selected="true"]'),
    polygon: (face: number) => surfaces.locator("polygon").nth(face),
    innerEdges: page.locator("[data-inner-edge]"),
    link: commands.getByRole("button", { name: "Link", exact: true }),
    unlink: commands.getByRole("button", { name: "Unlink" }),
    refusal: sheet.getByText(
      "These faces can't share a plane within the height range.",
    ),
    zHeight: page.getByRole("slider", { name: "Z height", exact: true }),
    node: (id: string) => nodes.locator(`[data-node-id="body/${id}"]`),
    pick: async (face: number, shift = false) =>
      surfaces.click({
        position: await stagePoint(face),
        modifiers: shift ? ["Shift"] : [],
      }),
    hover: async (face: number) => {
      const box = await surfaces.boundingBox();
      if (!box) throw new Error("surface field not laid out");
      const point = await stagePoint(face);
      await page.mouse.move(box.x + point.x, box.y + point.y);
    },
  };
};

test("Surface options link and unlink the selection and follow it", async ({
  page,
}) => {
  const s = await setup(page);
  await s.rail("Select Surface").click();
  await expect(s.link).toBeDisabled();
  await expect(s.unlink).toBeDisabled();
  await s.pick(0);
  await expect(s.link).toBeDisabled();
  await s.pick(1, true);
  await expect(s.link).toBeEnabled();
  await expect(s.unlink).toBeDisabled();
  await expect(s.innerEdges).toHaveCount(0);

  // Link keeps both faces selected; the panel and its twin each get a dashed
  // inner edge.
  await s.link.click();
  await expect(s.selected).toHaveCount(2);
  await expect(s.link).toBeDisabled();
  await expect(s.unlink).toBeEnabled();
  await expect(s.innerEdges).toHaveCount(2);
  await expect(s.innerEdges.first()).not.toHaveCSS("stroke-dasharray", "none");
  await expect(s.rail("Select Surface")).toBeChecked();

  // Only Select Surface draws inner edges.
  await s.rail("Select Node").click();
  await expect(s.innerEdges).toHaveCount(0);
  await s.rail("Select Mesh").click();
  await expect(s.innerEdges).toHaveCount(0);
  await s.rail("Select Surface").click();
  await expect(s.innerEdges).toHaveCount(2);
  await expect(s.selected).toHaveCount(2);

  // Clicking one face selects the panel; another unit makes both available.
  await s.pick(0);
  await expect(s.selected).toHaveCount(2);
  await s.pick(2, true);
  await expect(s.link).toBeEnabled();
  await expect(s.unlink).toBeEnabled();
  await s.pick(4);
  await expect(s.link).toBeDisabled();
  await expect(s.unlink).toBeDisabled();

  // Hover shows the whole panel; Shift-click toggles it as one unit.
  await s.hover(1);
  await expect(s.polygon(0)).toHaveClass(/hovered/);
  await expect(s.polygon(1)).toHaveClass(/hovered/);
  await expect(s.polygon(2)).not.toHaveClass(/hovered/);
  await s.pick(1, true);
  await expect(s.selected).toHaveCount(3);
  // The twin panel stays unselected.
  await expect(s.options.nth(8)).toHaveAttribute("aria-selected", "false");
  await s.pick(0, true);
  await expect(s.selected).toHaveCount(1);
  await expect(s.options.nth(4)).toHaveAttribute("aria-selected", "true");

  // Unlink leaves the faces selected and their shared edge solid.
  await s.pick(0);
  await s.unlink.click();
  await expect(s.selected).toHaveCount(2);
  await expect(s.innerEdges).toHaveCount(0);
  await expect(s.link).toBeEnabled();
  await expect(s.unlink).toBeDisabled();
  await s.pick(1);
  await expect(s.selected).toHaveCount(1);
});

test("a panel is one keyboard stop and its faces share one shade step", async ({
  page,
}) => {
  const s = await setup(page);
  // Raise the shoulders so the faces linked below tilt, at heights off the
  // step.
  await s.node("port-shoulder").click();
  await s.zHeight.fill("2");
  await s.rail("Select Surface").click();
  // The second and fourth faces share only the spine: a panel of two faces
  // with no inner edge.
  await s.pick(1);
  await s.pick(3, true);
  await s.link.click();
  await expect(s.innerEdges).toHaveCount(0);
  const step = (text: string | null) => text?.match(/LCH step (\d+)/)?.[1];
  expect(step(await s.options.nth(1).textContent())).toBe(
    step(await s.options.nth(3).textContent()),
  );

  await s.pick(0);
  await page.keyboard.press("ArrowRight");
  await expect(s.selected).toHaveCount(2);
  await expect(s.options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(s.options.nth(3)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(s.selected).toHaveCount(1);
  await expect(s.options.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(s.options.nth(4)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(s.selected).toHaveCount(2);
  await expect(s.options.nth(3)).toHaveAttribute("aria-selected", "true");
});

test("Link is blocked with its explanation when the plane leaves the range", async ({
  page,
}) => {
  const s = await setup(page);
  await s.node("nose").click();
  await s.zHeight.fill("12");
  await s.node("spine").click();
  await s.zHeight.fill("-6");
  await s.rail("Select Surface").click();
  await s.pick(0);
  await s.pick(1, true);
  await expect(s.link).toBeDisabled();
  await expect(s.link).toHaveClass(/btn-blocked/);
  await expect(s.refusal).toBeVisible();
  await expect(s.link).toHaveAccessibleDescription(
    "These faces can't share a plane within the height range.",
  );
  await s.link.click({ force: true });
  await expect(s.innerEdges).toHaveCount(0);
  await expect(s.unlink).toBeDisabled();

  await s.pick(1, true);
  await expect(s.link).toBeDisabled();
  await expect(s.link).not.toHaveClass(/btn-blocked/);
  await expect(s.refusal).toHaveCount(0);
});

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

test("Z height keyboard steps start from the exact panel height", async ({
  page,
}) => {
  const s = await setup(page);
  await spineAtPanelHeight(s);
  await s.zHeight.focus();
  await page.keyboard.press("ArrowUp");
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.5 u");
  await page.keyboard.press("ArrowUp");
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "4.0 u");
});

test("Z height keeps the exact panel height until the knob moves", async ({
  page,
}) => {
  const s = await setup(page);
  await spineAtPanelHeight(s);
  // The native input rounds a press on the knob to the nearest step; the
  // first drag step goes to the next step in the drag's direction instead.
  // A press on the option's label, not its slider, arms no drag step.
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
  await page.mouse.move(knob.x + 1, knob.y);
  await page.mouse.up();
  await expect(s.zHeight).toHaveAttribute("aria-valuetext", "3.5 u");
});
