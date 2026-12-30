import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import "@void-drift/design-system/styles/buttons.css";
import { expect, type TestContext, test } from "vitest";
import { userEvent } from "vitest/browser";

function fixture({ onTestFinished }: TestContext) {
  const host = document.createElement("div");
  // Stable colors make both the inherited surface and the drawn states observable.
  host.style.cssText =
    "--button-ground: rgb(21, 31, 41); --color-bracket: rgb(51, 61, 71); --color-action: rgb(101, 201, 31); --color-text-muted: rgb(111, 121, 131); --duration-fast: 0s; --button-transition: none";
  document.body.append(host);
  onTestFinished(() => host.remove());
  return host;
}

function action<T extends "button" | "a">(
  host: HTMLElement,
  tag: T,
  classes = "btn",
) {
  const element = document.createElement(tag);
  element.className = classes;
  element.textContent = "Action";
  if (element instanceof HTMLAnchorElement) element.href = "#action";
  host.append(element);
  return element;
}

const style = (element: Element, pseudo?: string) =>
  getComputedStyle(element, pseudo);
const pane = (element: Element) => style(element, "::before").backgroundColor;
const edge = (element: Element) =>
  style(element).getPropertyValue("--btn-edge").trim();
const transparent = "rgba(0, 0, 0, 0)";

test("bracketed actions share inset geometry across states", (context) => {
  const host = fixture(context);
  for (const variant of ["", "btn-card", "btn-filled"]) {
    for (const state of ["rest", "focus", "unavailable", "blocked"]) {
      const element = action(host, "button", `btn ${variant}`);
      if (state === "focus") element.dataset.labState = "focus";
      if (state === "unavailable" || state === "blocked")
        element.disabled = true;
      if (state === "blocked") element.classList.add("btn-blocked");
      expect(style(element, "::after").inset).toBe("3px");
      expect(style(element).getPropertyValue("--_edge-width").trim()).toBe(
        "2px",
      );
    }
  }
});

test("bare buttons and links draw the normal pane and brackets on each ground, like the legacy alias", (context) => {
  const host = fixture(context);
  for (const ground of ["rgb(21, 31, 41)", "rgb(31, 41, 51)"]) {
    host.style.setProperty("--button-ground", ground);
    for (const tag of ["button", "a"] as const) {
      const bare = action(host, tag);
      const legacy = action(host, tag, "btn btn-normal");
      expect(pane(bare)).toBe(ground);
      expect(style(bare).backgroundColor).toBe(transparent);
      expect(edge(bare)).toBe("rgb(51, 61, 71)");
      expect(style(bare, "::after").backgroundImage).toContain("30%");
      expect(style(bare, "::after").clipPath).toContain("polygon");
      expect(style(bare).minHeight).toBe("44px");
      for (const state of ["pointer", "focus", "held"]) {
        bare.dataset.labState = state;
        legacy.dataset.labState = state;
        expect(edge(bare)).toBe("rgb(101, 201, 31)");
        expect(pane(bare)).toBe(pane(legacy));
        expect(edge(bare)).toBe(edge(legacy));
      }
      expect(pane(bare)).not.toBe(ground);
      bare.remove();
      legacy.remove();
    }
  }
});

test("keyboard focus lights normal brackets and removes the shared ring", async (context) => {
  const host = fixture(context);
  const button = action(host, "button");
  await userEvent.keyboard("{Tab}");
  expect(document.activeElement).toBe(button);
  expect(edge(button)).toBe("rgb(101, 201, 31)");
  expect(style(button).outlineStyle).toBe("none");
});

test("unavailable and blocked normal actions retain their frames without pointer feedback", (context) => {
  const host = fixture(context);
  for (const tag of ["button", "a"] as const) {
    for (const suffix of ["", " btn-normal"]) {
      const normal = action(host, tag, `btn${suffix}`);
      const blocked = action(host, tag, `btn${suffix} btn-blocked`);
      for (const element of [normal, blocked]) {
        if (element instanceof HTMLButtonElement) element.disabled = true;
        else element.setAttribute("aria-disabled", "true");
        element.dataset.labState = "held";
        expect(style(element).opacity).toBe("1");
      }
      expect(pane(normal)).toBe(transparent);
      expect(style(normal).color).toBe("rgb(111, 121, 131)");
      expect(edge(normal)).toBe("rgb(51, 61, 71)");
      expect(pane(blocked)).not.toBe(transparent);
      expect(edge(blocked)).not.toBe(edge(normal));
      expect(style(blocked).color).not.toBe(style(normal).color);
    }
  }
});

test("pressed cards stay transparent without the ordinary pressed indicator", (context) => {
  const host = fixture(context);
  const card = action(host, "button", "btn btn-card");
  const ordinary = action(host, "button");
  const legacy = action(host, "button", "btn btn-normal");
  const filled = action(host, "button", "btn btn-filled");
  const mixed = action(host, "button", "btn btn-normal btn-filled");
  card.setAttribute("aria-pressed", "true");
  ordinary.setAttribute("aria-pressed", "true");
  legacy.setAttribute("aria-pressed", "true");
  filled.setAttribute("aria-pressed", "true");
  mixed.setAttribute("aria-pressed", "true");
  const band = document.createElement("span");
  band.className = "unsanctioned-band";
  card.append(band);
  expect(pane(card)).toBe(transparent);
  expect(style(card).boxShadow).toBe("none");
  expect(style(card, "::before").boxShadow).toBe("none");
  expect(style(ordinary, "::before").boxShadow).not.toBe("none");
  expect(style(legacy, "::before").boxShadow).toBe(
    style(ordinary, "::before").boxShadow,
  );
  expect(style(mixed, "::before").boxShadow).toBe(
    style(filled, "::before").boxShadow,
  );
  expect(style(mixed).boxShadow).toBe(style(filled).boxShadow);
  expect(style(band).backgroundImage).toContain(edge(card));
  card.dataset.labState = "focus";
  expect(style(band).backgroundImage).toContain(edge(card));
});

test("explicit variants keep their own surfaces and unavailable treatments", (context) => {
  const host = fixture(context);
  for (const variant of [
    "btn-filled",
    "btn-ghost",
    "btn-danger",
    "btn-link",
    "text-link",
  ]) {
    const element = action(host, "button", `btn ${variant}`);
    expect(pane(element)).not.toBe("rgb(21, 31, 41)");
    if (variant !== "btn-filled")
      expect(style(element, "::after").content).toBe("none");
    element.disabled = true;
    if (variant === "btn-filled" || variant === "text-link") {
      expect(style(element).opacity).toBe("1");
      expect(style(element).color).toBe("rgb(111, 121, 131)");
    } else {
      expect(Number(style(element).opacity)).toBeLessThan(1);
    }
    if (variant === "btn-filled") {
      expect(style(element).backgroundColor).toBe(transparent);
      expect(edge(element)).toBe("rgb(101, 201, 31)");
    }
    if (variant === "text-link")
      expect(style(element).textDecorationLine).toBe("none");
  }
});
