import "./styles/tokens.css";
import { flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { expect, type TestContext, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import NumberField from "./NumberField.svelte";
import RingSlider from "./RingSlider.svelte";

function fixture({ onTestFinished }: TestContext, initial = 18.3754) {
  const host = document.createElement("div");
  document.body.append(host);
  const value = writable(initial);
  const digits = writable<number | undefined>(undefined);
  const format = writable<((value: number) => string) | undefined>(undefined);
  const current = fromStore(value);
  const precision = fromStore(digits);
  const formatter = fromStore(format);
  const oncommit = vi.fn((proposal: number) => value.set(proposal));
  const field = mount(NumberField, {
    target: host,
    props: {
      label: "Exact",
      get value() {
        return current.current;
      },
      get digits() {
        return precision.current;
      },
      get format() {
        return formatter.current;
      },
      oncommit,
    },
  });
  const slider = mount(RingSlider, {
    target: host,
    props: {
      label: "Range",
      min: -100,
      max: 100,
      get value() {
        return current.current;
      },
      set value(next: number) {
        value.set(next);
      },
      get digits() {
        return precision.current;
      },
    },
  });
  flushSync();
  onTestFinished(async () => {
    await unmount(field);
    await unmount(slider);
    host.remove();
  });
  return {
    oncommit,
    update(next: number) {
      flushSync(() => value.set(next));
    },
    setDigits(next: number) {
      flushSync(() => digits.set(next));
    },
    setFormat(next: (value: number) => string) {
      flushSync(() => format.set(next));
    },
    field: page.getByRole("textbox", { name: "Exact" }),
    slider: page.getByRole("slider", { name: "Range" }),
    host,
  };
}

function sliderValue(host: HTMLElement) {
  return host.querySelector(".slider .value")?.textContent;
}

test("defaults format to two decimals while preserving the accepted range value", async (context) => {
  const { field, slider, host } = fixture(context);
  await expect.element(field).toHaveValue("18.38");
  expect(sliderValue(host)).toBe("18.38");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "18.38");
  expect((slider.element() as HTMLInputElement).valueAsNumber).toBe(18.3754);
});

test("four digits retain an off-grid value and arrow stepping starts there", async (context) => {
  const { field, slider, host, setDigits, update } = fixture(context);
  setDigits(4);
  await expect.element(field).toHaveValue("18.3754");
  expect(sliderValue(host)).toBe("18.3754");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "18.3754");
  expect((slider.element() as HTMLInputElement).valueAsNumber).toBe(18.3754);
  (slider.element() as HTMLInputElement).focus();
  await userEvent.keyboard("{ArrowRight}");
  expect((slider.element() as HTMLInputElement).valueAsNumber).toBe(18.3854);
  await expect.element(field).toHaveValue("18.3854");
  expect(sliderValue(host)).toBe("18.3854");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "18.3854");
  update(-12.3456);
  await expect.element(field).toHaveValue("-12.3456");
  expect((slider.element() as HTMLInputElement).valueAsNumber).toBe(-12.3456);
  await expect.element(slider).toHaveAttribute("aria-valuetext", "-12.3456");
  setDigits(0);
  update(7);
  await expect.element(field).toHaveValue("7");
  expect(sliderValue(host)).toBe("7");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "7");
});

test("commits the full proposal and formatting changes do not create a draft", async (context) => {
  const { field, oncommit, setDigits, setFormat } = fixture(context, 12);
  await field.click();
  setDigits(4);
  await expect.element(field).toHaveValue("12.0000");
  await expect
    .element(page.getByRole("button", { name: "Cancel Exact edit" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  expect(oncommit).not.toHaveBeenCalled();
  setFormat((value) => ` ${value} `);
  await expect.element(field).toHaveValue(" 12 ");
  await userEvent.keyboard("{Enter}");
  expect(oncommit).not.toHaveBeenCalled();
  await field.fill("18.3754");
  await userEvent.keyboard("{Enter}");
  expect(oncommit.mock.calls).toEqual([[18.3754]]);
});

test("a real draft survives formatting changes and can be cancelled; host values replace drafts", async (context) => {
  const { field, oncommit, setDigits, update } = fixture(context, 8);
  await field.click();
  await field.fill("-99");
  setDigits(4);
  await expect.element(field).toHaveValue("-99");
  await expect
    .element(page.getByRole("button", { name: "Cancel Exact edit" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(field).toHaveValue("8.0000");
  expect(oncommit).not.toHaveBeenCalled();
  await field.fill("25");
  update(-4.5);
  await expect.element(field).toHaveValue("-4.5000");
  await expect
    .element(page.getByRole("button", { name: "Cancel Exact edit" }))
    .not.toBeInTheDocument();
  expect(oncommit).not.toHaveBeenCalled();
});
