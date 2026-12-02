import { seedModel } from "../../packages/ship-cad/src/lib/body";
import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

// Covered geometry must remain editable without exposing the covering mesh's
// nodes, and switching to a cockpit must cancel a destructive pending cut.
test("editing a covered layer isolates geometry and cancels a pending cut", async ({
  page,
}) => {
  const hull = seedModel();
  const fin = seedModel(undefined, "fin");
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
        ship: "fighter",
        x: 0,
        y: 0,
      },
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
  const layer = page.getByLabel("Edit layer");
  await expect(layer).toHaveValue("fin");
  const labels = await layer.locator("option").allTextContents();
  expect(new Set(labels.map((label) => label.trim())).size).toBe(labels.length);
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
  await layer.evaluate((element: HTMLSelectElement, id) => {
    element.value = id;
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, hull.parts[0].id);
  await expect(height).toBeDisabled();
  await expect(nodes).toBeFocused();
  await expect(options).toHaveCount(hull.nodes.length);
  await nodes.click({
    position: await stagePoint(nodes, hull.nodes[0].x, hull.nodes[0].y),
  });
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await layer.selectOption("fin");
  await expect(
    nodes.locator('[role="option"][aria-selected="true"]'),
  ).toHaveCount(0);

  await page.getByRole("radio", { name: "Add Face" }).click();
  const add = page.getByRole("listbox", { name: "Add Face stage" });
  await expect(add.getByRole("option")).toHaveCount(fin.nodes.length);
  await expect(add.locator("circle[data-node-id]")).toHaveCount(
    fin.nodes.length,
  );
  await layer.focus();
  await layer.selectOption("empty");
  await expect(layer).toBeFocused();
  await expect(add.getByRole("option")).toHaveCount(0);
  await expect(add.locator("circle[data-node-id]")).toHaveCount(0);
  await layer.selectOption("fin");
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
  await layer.focus();
  await layer.selectOption("cockpit");
  await expect(layer).toBeFocused();
  await expect(
    page.getByRole("radio", { name: "Select Surface" }),
  ).toBeChecked();
  await expect(page.getByRole("radio", { name: "Remove Face" })).toBeDisabled();
  await expect(
    page.getByRole("listbox", { name: "Model surfaces" }).getByRole("option"),
  ).toHaveCount(0);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await expect(nodes.getByRole("option")).toHaveCount(0);
  await layer.selectOption("fin");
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
