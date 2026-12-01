import { expect, test } from "../helpers/local-browser";

// An added mesh has no faces, so only the pane and the keyboard can reach it.
// These guards cross Add Face's run placement, selection and autosave, which
// the pure order tests in mesh-order.test.ts cannot.

test("a new mesh takes faces, moves under the body and survives reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const meshes = page.getByRole("listbox", { name: "Model meshes" });
  const options = meshes.getByRole("option");
  const group = page.getByRole("group", { name: "Mesh options" });
  const add = group.getByRole("button", { name: "Add mesh" });
  const raise = group.getByRole("button", { name: "Raise" });
  const lower = group.getByRole("button", { name: "Lower" });
  await expect(raise).toHaveAttribute("aria-disabled", "true");
  await expect(lower).toHaveAttribute("aria-disabled", "true");

  // The new mesh is selected without a frame, and the body is under nothing.
  await add.click();
  await expect(options).toHaveCount(2);
  const added = options.last();
  await expect(added).toHaveAttribute("aria-selected", "true");
  await expect(meshes.locator(".frame")).toHaveCount(0);
  await expect(raise).toHaveAttribute("aria-disabled", "true");
  await expect(lower).not.toHaveAttribute("aria-disabled", "true");

  // Add Face builds into the selected empty mesh.
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await page.getByRole("radio", { name: "Add Face" }).click();
  const stage = page.getByRole("listbox", { name: "Add Face stage" });
  const box = await stage.boundingBox();
  if (!box) throw new Error("Missing stage");
  for (const [dx, dy] of [
    [-60, 0],
    [60, 0],
    [0, 80],
  ])
    await stage.click({ position: { x: box.width / 2 + dx, y: 40 + dy } });
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  await expect(meshes.locator(".frame")).toHaveCount(1);
  const nodeIds = async () => {
    await page.getByRole("radio", { name: "Select Node" }).click();
    return nodes.getByRole("option").evaluateAll((o) => o.map((e) => e.id));
  };
  const built = await nodeIds();
  expect(built.slice(0, 11).every((id) => id.startsWith("model-body_"))).toBe(
    true,
  );
  expect(built.slice(11)).toHaveLength(3);

  // Lower puts the new mesh under the body; autosave keeps that order.
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  const before = await options.allTextContents();
  await lower.click();
  const after = await options.allTextContents();
  expect(after).toEqual([...before].reverse());
  await expect(lower).toHaveAttribute("aria-disabled", "true");
  const lowered = await nodeIds();
  expect(lowered).toEqual([...built.slice(11), ...built.slice(0, 11)]);
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  await page.reload();
  await page.getByRole("radio", { name: "Select Mesh" }).click();
  expect(await options.allTextContents()).toEqual(after);
  expect(errors).toEqual([]);
});
