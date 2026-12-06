import { expect, test } from "../helpers/local-browser";

test("mesh transforms survive reload and do not move cockpits", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const scale = page.getByRole("slider", { name: "Scale", exact: true });
  const move = page.getByRole("slider", { name: "Move Y" });
  await expect(scale).toBeDisabled();
  await page.getByRole("button", { name: "Add mesh" }).click();
  await expect(scale).toBeDisabled();
  await page.getByRole("button", { name: "Add cockpit" }).click();
  await expect(move).toBeDisabled();
  const list = page.getByRole("listbox", { name: "Layers", exact: true });
  await list.getByRole("option", { name: /Hull/ }).click();
  await expect(scale).toBeEnabled();
  await scale.scrollIntoViewIfNeeded();
  const box = await scale.boundingBox();
  if (!box) throw new Error("Missing Scale slider");
  const draft = async () =>
    page.evaluate(() =>
      JSON.parse(
        JSON.parse(
          localStorage.getItem("void-drift.ship-cad.designs") ?? "null",
        )?.designs[0].model ?? "null",
      ),
    );
  const initial = await draft();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 8 + (box.width - 16) / 3, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 8 + (box.width - 16) * 0.7, y);
  await page.mouse.move(box.x + 8 + (box.width - 16) * 0.5, y);
  await page.mouse.up();
  await expect(scale).toHaveAttribute("aria-valuetext", "100 %");
  await expect(scale).toHaveValue("100");
  await expect
    .poll(async () => (await draft())?.nodes[0].y)
    .toBeCloseTo(initial.nodes[0].y * 1.25);
  const scaled = await draft();
  await move.focus();
  await page.keyboard.press("ArrowUp");
  await expect(move).toHaveAttribute("aria-valuetext", "0 u");
  await expect(move).toHaveValue("0");
  await expect
    .poll(async () => (await draft())?.nodes[0].y)
    .toBeCloseTo(scaled.nodes[0].y + 0.25);
  const before = await draft();
  expect(before.nodes.every((node: { z: number }) => node.z === 0)).toBe(true);
  expect(
    before.parts.find((part: { kind: string }) => part.kind === "cockpit"),
  ).toMatchObject({ x: 0, y: 0 });
  await page.reload();
  expect(await draft()).toEqual(before);
  await page.getByRole("radio", { name: "Select Node" }).click();
  await page
    .getByRole("listbox", { name: "Model nodes" })
    .locator('[data-node-id="body/nose"]')
    .click();
  const nose = before.nodes.find(
    (node: { id: string }) => node.id === "body/nose",
  );
  await expect(
    page.getByRole("slider", { name: "Y", exact: true }),
  ).toHaveAttribute("aria-valuetext", `${nose.y.toFixed(2)} u`);
  expect(errors).toEqual([]);
});

// An added mesh has no faces, so only the pane and the keyboard can reach it.
// These guards cross Add Face's run placement, selection and autosave, which
// the pure order tests in mesh-order.test.ts cannot.

test("a new mesh takes faces, moves under the body and survives reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const meshes = page.getByRole("listbox", { name: "Layers on stage" });
  const options = meshes.getByRole("option");
  const group = page.getByRole("group", { name: "Layers" });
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
  await meshes.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  await expect(added).toHaveAttribute("aria-selected", "true");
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
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await expect(meshes.locator(".frame")).toHaveCount(1);
  const nodeIds = async () => {
    await page.getByRole("radio", { name: "Select Node" }).click();
    return nodes.getByRole("option").evaluateAll((o) => o.map((e) => e.id));
  };
  const built = await nodeIds();
  expect(built).toHaveLength(3);

  // Lower puts the new mesh under the body; autosave keeps that order.
  await page.getByRole("radio", { name: "Select Layer" }).click();
  const before = await options.allTextContents();
  await lower.click();
  const after = await options.allTextContents();
  expect(after).toEqual([...before].reverse());
  await expect(lower).toHaveAttribute("aria-disabled", "true");
  const lowered = await nodeIds();
  expect(lowered).toEqual(built);
  await page.getByRole("radio", { name: "Select Layer" }).click();
  await page.reload();
  await page.getByRole("radio", { name: "Select Layer" }).click();
  expect(await options.allTextContents()).toEqual(after);
  await page
    .getByRole("listbox", { name: "Layers", exact: true })
    .getByRole("option", { name: "Mesh 2", exact: true })
    .click();
  expect(await nodeIds()).toEqual(built);
  expect(errors).toEqual([]);
});
