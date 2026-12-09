import { expect, test } from "../helpers/local-browser";

test("releasing a pan outside the stage ends capture without editing and reopening fits the view", async ({
  page,
}) => {
  await page.goto("/lab/ship-cad");
  const handle = page.getByRole("slider", { name: "Shoulder half-width" });
  await handle.press("Home");
  const key = "void-drift.ship-cad.designs";
  const draft = await page.evaluate((k) => localStorage.getItem(k), key);
  expect(draft).toBeTruthy();
  const fitted = await handle.boundingBox();
  const nodes = page.getByRole("listbox", { name: "Model nodes" });
  await nodes.focus();
  const box = await nodes.boundingBox();
  if (!box || !fitted) throw new Error("stage not laid out");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(box.x - 20, box.y + 30);
  await page.mouse.up();
  await page.keyboard.up("Space");
  const panned = await handle.boundingBox();
  expect(panned?.x).not.toBe(fitted.x);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  expect((await handle.boundingBox())?.x).toBe(panned?.x);
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(draft);
  await page.reload();
  await expect.poll(async () => (await handle.boundingBox())?.x).toBe(fitted.x);
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(draft);
});
