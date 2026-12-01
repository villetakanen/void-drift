import { expect, test } from "../helpers/local-browser";
import { stagePoint } from "./ship-cad-point";

test("Space-pan preserves the keyboard preview that Enter places", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("radio", { name: "Add Face", exact: true }).click();
  const stage = page.getByRole("listbox", { name: "Add Face stage" });
  await stage.focus();
  await page.keyboard.press("Escape");
  await stage.click({ position: await stagePoint(stage, 0, 24) });
  const box = await stage.boundingBox();
  if (!box) throw new Error("Stage has no bounds");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press("ArrowRight");
  const candidate = stage.locator(".candidate-point");
  const coords = async () => [
    await candidate.getAttribute("cx"),
    await candidate.getAttribute("cy"),
  ];
  const preview = await coords();
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2);
  await page.mouse.up();
  await page.keyboard.up("Space");
  expect(await coords()).toEqual(preview);
  await page.keyboard.press("Enter");
  const pending = stage.locator(".pending-point");
  await expect(pending).toHaveCount(2);
  expect([
    await pending.last().getAttribute("cx"),
    await pending.last().getAttribute("cy"),
  ]).toEqual(preview);
  expect(errors).toEqual([]);
});

// View input must not leave a misleading point that the next click will not place.
test("Add Face preview follows view changes and a clamped pan before placement", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lab/ship-cad");
  await page.getByRole("checkbox", { name: "Grid" }).uncheck();
  await page.getByRole("radio", { name: "Add Face", exact: true }).click();
  const stage = page.getByRole("listbox", { name: "Add Face stage" });
  await stage.focus();
  await page.keyboard.press("Escape");
  await stage.click({ position: await stagePoint(stage, 0, 24) });
  const box = await stage.boundingBox();
  if (!box) throw new Error("Stage has no bounds");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const candidate = stage.locator(".candidate-point");
  const coords = async () => [
    await candidate.getAttribute("cx"),
    await candidate.getAttribute("cy"),
  ];
  const before = await coords();
  await page.mouse.wheel(10000, 0);
  await expect.poll(coords).not.toEqual(before);
  const afterWheel = await coords();
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2);
  expect(await coords()).toEqual(afterWheel);
  await page.mouse.up();
  await page.keyboard.up("Space");
  await expect.poll(coords).not.toEqual(afterWheel);
  await expect(stage).toBeFocused();
  await expect(page.getByText("1 of 3 points")).toBeVisible();
  const preview = await coords();
  await page.mouse.click(box.x + box.width / 2 - 60, box.y + box.height / 2);
  const pending = stage.locator(".pending-point");
  await expect(pending).toHaveCount(2);
  expect([
    await pending.last().getAttribute("cx"),
    await pending.last().getAttribute("cy"),
  ]).toEqual(preview);
  expect(errors).toEqual([]);
});
