import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// Covered geometry must remain editable without exposing the covering mesh's
// nodes, and switching to a cockpit must cancel a destructive pending cut.
test("editing a covered layer isolates geometry and cancels a pending cut", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const { hull, fin } = await page.evaluate(async (path) => {
    const { seedModel } = (await import(
      /* @vite-ignore */ path
    )) as typeof import("../../packages/ship-cad/src/lib/body");
    return { hull: seedModel(), fin: seedModel(undefined, "fin") };
  }, `/@fs${process.cwd()}/packages/ship-cad/src/lib/body.ts`);
  const rename = (id: string) => `fin-${id}`;
  const model = {
    parts: [
      ...fin.parts,
      ...hull.parts,
      { kind: "mesh", id: "empty", name: fin.parts[0].name },
      { kind: "mesh", id: "named", name: `${fin.parts[0].name} (2)` },
      {
        kind: "cockpit",
        id: "cockpit",
        name: "Cockpit",
        cockpit: "aegis",
        x: 0,
        y: 0,
      },
      { kind: "mesh", id: "fin-editing", name: "Collision" },
      ...Array.from({ length: 20 }, (_, i) => ({
        kind: "mesh",
        id: `extra-${i}`,
        name: `Extra ${i}`,
      })),
    ],
    nodes: [
      ...fin.nodes.map((node) => ({
        ...node,
        id: rename(node.id),
        mirror: node.mirror ? rename(node.mirror) : null,
      })),
      ...hull.nodes,
    ],
    faces: [
      ...fin.faces.map((face) => ({
        ...face,
        id: rename(face.id),
        nodes: face.nodes.map(rename),
      })),
      ...hull.faces,
    ],
    panels: [],
  };
  await page.addInitScript(
    (draft) =>
      localStorage.setItem("void-drift.ship-cad.model", JSON.stringify(draft)),
    model,
  );
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const list = page.getByRole("listbox", { name: "Layers", exact: true });
  const meshes = page.getByRole("listbox", { name: "Layers on stage" });
  const labels = await meshes.getByRole("option").allTextContents();
  expect(new Set(labels.map((label) => label.trim())).size).toBe(labels.length);
  for (const label of labels)
    await expect(
      list.getByRole("option", { name: label.trim(), exact: true }),
    ).toHaveCount(1);
  const firstRow = list.getByRole("option", {
    name: labels[0].trim(),
    exact: true,
  });
  const secondRow = list.getByRole("option", {
    name: labels[1].trim(),
    exact: true,
  });
  await expect(firstRow).toHaveAccessibleDescription("Editing");
  expect(
    await page.locator("[id]").evaluateAll((elements) => {
      const ids = elements.map((element) => element.id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    }),
  ).toEqual([]);

  // Deselecting the last keyboard position must not move it to the selection.
  await secondRow.click();
  await firstRow.click({ modifiers: ["Shift"] });
  await expect(firstRow).toHaveAccessibleDescription("Editing");
  await firstRow.click({ modifiers: ["Shift"] });
  await expect(firstRow).toHaveAccessibleDescription("Editing");
  const position = await firstRow.getAttribute("id");
  const pane = page.locator(".tool-pane");
  await expect(list).toHaveAttribute(
    "aria-activedescendant",
    position as string,
  );
  await expect(secondRow).toHaveAttribute("aria-selected", "true");
  await expect(firstRow).toHaveAttribute("aria-selected", "false");
  await expect(firstRow).toHaveAccessibleDescription("Editing");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: `Active layer: ${labels[0].trim()}` }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Make active" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Collapse Tool options" }).click();
  await meshes.focus();
  await page.keyboard.press("ArrowDown");
  await expect(meshes).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Restore Tool options" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: `Active layer: ${labels[1].trim()}` }),
  ).toBeVisible();
  await page.keyboard.press("m");
  const visibleInPane = async (row: typeof firstRow) => {
    const [r, p] = await Promise.all([row.boundingBox(), pane.boundingBox()]);
    if (!r || !p) throw new Error("layer pane not laid out");
    expect(r.y).toBeGreaterThanOrEqual(p.y - 1);
    expect(r.y + r.height).toBeLessThanOrEqual(p.y + p.height + 1);
  };
  await list.focus();
  await visibleInPane(firstRow);
  await page.keyboard.press("Home");
  await visibleInPane(list.getByRole("option").first());
  await page.keyboard.press("End");
  await visibleInPane(firstRow);
  const activate = async (index: number, keyboard = false) => {
    await page.getByRole("radio", { name: "Select Layer" }).click();
    const row = list.getByRole("option", {
      name: labels[index].trim(),
      exact: true,
    });
    if (keyboard) {
      await list.focus();
      await page.keyboard.press("Home");
      for (let i = labels.length - 1; i > index; i--)
        await page.keyboard.press("ArrowDown");
    } else await row.click();
    await expect(list).toBeFocused();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: `Active layer: ${labels[index].trim()}` }),
    ).toBeVisible();
    await expect(row).toHaveAccessibleDescription("Editing");
    await expect(row).toHaveAttribute("aria-selected", "true");
  };
  await page.getByRole("radio", { name: "Select Node" }).click();
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  const options = nodes.getByRole("option");
  await expect(options).toHaveCount(fin.nodes.length);
  await expect(options.first()).toHaveText(rename(fin.nodes[0].id));
  await nodes.click({
    position: await stagePoint(nodes, fin.nodes[0].x, fin.nodes[0].y),
  });
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(nodes.locator("circle[data-node-id]")).toHaveCount(
    fin.nodes.length,
  );
  const height = page.getByRole("slider", { name: "Z height" });
  await height.focus();
  await activate(1, true);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(height).toBeDisabled();
  await expect(options).toHaveCount(hull.nodes.length);
  await nodes.click({
    position: await stagePoint(nodes, hull.nodes[0].x, hull.nodes[0].y),
  });
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await activate(0);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(
    nodes.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(0);

  await page.getByRole("radio", { name: "Add Face" }).click();
  const add = page.getByRole("listbox", { name: "Add Face stage" });
  await expect(add.getByRole("option")).toHaveCount(fin.nodes.length);
  await expect(add.locator("circle[data-node-id]")).toHaveCount(
    fin.nodes.length,
  );
  await activate(2);
  await page.getByRole("radio", { name: "Add Face" }).click();
  await expect(add.getByRole("option")).toHaveCount(0);
  await expect(add.locator("circle[data-node-id]")).toHaveCount(0);
  await activate(0);
  await page.getByRole("radio", { name: "Split Edge" }).click();
  const split = page.getByRole("listbox", { name: "Split Edge stage" });
  await split.focus();
  await page.keyboard.press("ArrowRight");
  const aimed = split.getByRole("option", { selected: true });
  await expect(aimed).toHaveCount(1);
  await expect(aimed).toContainText("Edge fin-");
  await expect(split).toHaveAttribute(
    "aria-activedescendant",
    (await aimed.getAttribute("id")) as string,
  );
  await expect(split).toBeFocused();

  await page.getByRole("radio", { name: "Remove Face" }).click();
  const remove = page.getByRole("listbox", { name: "Remove Face stage" });
  await remove.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(
    remove.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(1);
  await activate(4);
  await expect(page.getByRole("radio", { name: "Remove Face" })).toBeDisabled();
  await expect(
    page.getByRole("listbox", { name: "Model surfaces" }).getByRole("option"),
  ).toHaveCount(0);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(nodes.getByRole("option")).toHaveCount(0);
  await activate(0);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(
    nodes.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(0);
  await page.getByRole("radio", { name: "Remove Face" }).click();
  await expect(remove.getByRole("option")).toHaveCount(fin.faces.length);
  await remove.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(remove.getByRole("option")).toHaveCount(fin.faces.length);
});
