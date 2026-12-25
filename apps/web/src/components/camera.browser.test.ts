import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import "@void-drift/design-system/styles/buttons.css";
import "@void-drift/design-system/styles/surfaces.css";
import "@void-drift/design-system/styles/typography.css";
import "../styles.css";
import "../styles/flight.css";

import {
  CHALLENGE,
  fittedParts,
  type HighScoreSubmission,
  type PersonalBestLookup,
  type SaveOutcome,
  Simulation,
  STEP,
  starterLoadout,
  stockSettings,
} from "@void-drift/mode-a";
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { settings } from "../lib/stores/settings";
import { setExperimentalSetting } from "../lib/stores/ship-setup";
import CameraTestEntry from "./CameraTestEntry.svelte";
import GameFieldBackdrop from "./GameFieldBackdrop.svelte";
import GameWrapper from "./GameWrapper.svelte";
import Settings from "./Settings.svelte";

const observations = vi.hoisted(() => ({
  submitScore:
    vi.fn<(submission: HighScoreSubmission) => Promise<SaveOutcome>>(),
  loadBest: vi.fn<() => Promise<PersonalBestLookup>>(),
  shipScreen: { x: 0, y: 0 },
}));

vi.mock(import("@void-drift/mode-a"), async (original) => ({
  ...(await original()),
  scoresAvailable: () => true,
  loadPersonalBest: observations.loadBest,
  submitHighScore: observations.submitScore,
}));

vi.mock(import("../lib/game-field"), async (original) => {
  const field = await original();
  return {
    ...field,
    drawGameField: ((frame, background) => {
      const { camera, sim } = frame;
      const { x, y } = camera.worldToScreen(sim.ship.pos.x, sim.ship.pos.y);
      observations.shipScreen = {
        x: x / camera.viewportWidth - 0.5,
        y: y / camera.viewportHeight - 0.5,
      };
      // Draw the player through the real world transform; omit unrelated art.
      field.drawGameField(frame, background, {
        include: (pass) => pass.id === "ship",
        presentFx: false,
      });
    }) satisfies typeof field.drawGameField,
  };
});

const seed = 21;
const loadout = starterLoadout("wasp");
const flight = { ...stockSettings("wasp"), loadout };
const idle = { leftThruster: false, rightThruster: false, fire: false };
const settingsKey = "void-drift:settings";
const storageKeys = [
  settingsKey,
  "void-drift:initials",
  "void-drift-builds-v3",
  "void-drift:experimental",
];

function deterministicClock() {
  let time = performance.now();
  let nextId = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.spyOn(performance, "now").mockImplementation(() => time);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  return (milliseconds: number, frameLength = 96) => {
    const end = time + milliseconds;
    while (time < end) {
      time = Math.min(end, time + frameLength);
      const pending = [...frames.values()];
      frames.clear();
      for (const draw of pending) draw(time);
    }
    flushSync();
  };
}

function element<T extends Element>(parent: ParentNode, selector: string) {
  const found = parent.querySelector<T>(selector);
  if (!found) throw new Error(`Missing ${selector}`);
  return found;
}

let runClock: ReturnType<typeof deterministicClock>;
let host: HTMLDivElement;
let mounted: ReturnType<typeof mount> | undefined;
let savedStorage: Map<string, string | null>;
async function resize(width: number, height: number) {
  await page.viewport(width, height);
  flushSync();
}

beforeEach(() => {
  savedStorage = new Map(
    storageKeys.map((key) => [key, localStorage.getItem(key)]),
  );
  for (const key of storageKeys) localStorage.removeItem(key);
  window.dispatchEvent(new Event("pageshow"));
  observations.loadBest.mockReset();
  observations.loadBest.mockResolvedValue({ status: "absent" });
  observations.submitScore.mockReset();
  observations.submitScore.mockResolvedValue({ outcome: "matching" });
  const entropy = crypto.getRandomValues.bind(crypto);
  vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
    if (array instanceof Uint32Array && array.length === 1) {
      array[0] = seed - 1;
      return array;
    }
    return entropy(array);
  });
  runClock = deterministicClock();
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(async () => {
  await unmountScreen();
  host.remove();
  for (const [key, value] of savedStorage) {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  }
  window.dispatchEvent(new Event("pageshow"));
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (window.innerWidth !== 1280 || window.innerHeight !== 720) {
    await resize(1280, 720);
  }
});

function startFlight() {
  mounted = mount(CameraTestEntry, {
    target: host,
    props: { launchSource: "hangar", loadout: flight.loadout },
  });
  flushSync();
  runClock(3500);
  const deck = element<HTMLElement>(host, ".flight-page");
  expect(deck.dataset.phase).toBe("playing");
  return deck;
}

test("decorative backdrops filter an opaque field beneath a crisp scrim", async () => {
  for (const standalone of [false, true]) {
    mounted = mount(GameFieldBackdrop, { target: host, props: { standalone } });
    flushSync();
    const stage = element<HTMLElement>(host, ".scrim-stage");
    const scrim = element<HTMLElement>(host, ".dialog-scrim");
    expect(stage.parentElement).toBe(scrim.parentElement);
    expect(stage.contains(scrim)).toBe(false);
    expect(getComputedStyle(stage).filter).toContain("blur(2px)");
    expect(getComputedStyle(stage).backgroundColor).not.toBe(
      "rgba(0, 0, 0, 0)",
    );
    expect(getComputedStyle(stage, "::after").zIndex).toBe("1");
    expect(getComputedStyle(scrim).filter).toBe("none");
    await unmountScreen();
  }

  mounted = mount(GameWrapper, { target: host });
  flushSync();
  expect(
    element(host, ".scrim-stage")
      .closest(".flight-stage-layer")
      ?.classList.contains("scrim-stage"),
  ).toBe(false);
  await unmountScreen();

  startFlight();
  expect(host.querySelector(".scrim-stage")).toBeNull();
  expect(host.querySelector(".dialog-scrim")).toBeNull();
});

async function unmountScreen() {
  if (mounted) await unmount(mounted);
  mounted = undefined;
}

function dispatchEscape(
  target: EventTarget,
  type: "keydown" | "keyup",
  repeat = false,
) {
  target.dispatchEvent(
    new KeyboardEvent(type, {
      code: "Escape",
      key: "Escape",
      repeat,
      bubbles: true,
    }),
  );
}

function zoom(deck: HTMLElement) {
  return Number(deck.dataset.zoom);
}

function zoomReadout(deck: HTMLElement) {
  const label = [...deck.querySelectorAll("small")].find(
    (node) => node.textContent === "ZOOM",
  );
  return label?.nextElementSibling?.textContent;
}

function wreckCue(deck: HTMLElement) {
  return deck.querySelector('[data-contact-kind="wreck"]');
}

/** Hold a predictable search-and-contact layout while normal flight steps run. */
function arrangeFlight(
  readLayout: () => { wreckDistance: number; coasting?: boolean },
) {
  const step = Simulation.prototype.step;
  return vi.spyOn(Simulation.prototype, "step").mockImplementation(function (
    this: Simulation,
    input,
  ) {
    const { wreckDistance, coasting } = readLayout();
    const station = { x: this.star.pos.x, y: this.star.pos.y - 800 };
    if (!coasting) this.ship.pos.set(station.x, station.y);
    this.ship.vel.set(coasting ? 600 : 0, 0);
    step.call(this, input);
    if (!coasting) {
      this.ship.pos.set(station.x, station.y);
      this.ship.vel.set(0, 0);
    }
    if (this.salvage) {
      const x = this.ship.pos.x + wreckDistance;
      const y = this.ship.pos.y;
      this.salvage.bodies = Number.isFinite(wreckDistance)
        ? [
            {
              id: 1000,
              group: 1000,
              kind: "wreck",
              x,
              y,
              previousX: x,
              previousY: y,
              vx: 0,
              vy: 0,
              radius: 16,
              hull: 100,
              rotation: 0,
            },
          ]
        : [];
    }
  });
}

/** Compare the completed browser flight with the same seed, fitting and input in replay. */
async function checkRankedReplay(finish: "save" | "return") {
  let finishLookup!: (value: PersonalBestLookup) => void;
  observations.loadBest.mockReturnValueOnce(
    new Promise((resolve) => {
      finishLookup = resolve;
    }),
  );
  const replay = new Simulation({ ...flight, arrival: true, seed });
  replay.start();
  while (replay.state.status === "PLAYING" && replay.ticks < 36000)
    replay.step(idle);
  expect(replay.state.status).toBe("GAME_OVER");

  const deck = startFlight();
  for (let second = 0; second <= replay.elapsedSeconds + 1; second++) {
    if (deck.dataset.status === "GAME_OVER") break;
    runClock(1000);
  }
  expect(deck.dataset.seed).toBe(String(seed));
  expect(deck.dataset.ticks).toBe(String(replay.ticks));
  const result = element<HTMLElement>(
    host,
    '[role="dialog"][aria-label="Run complete"]',
  );
  expect(element(result, "h1 .hero-value").textContent?.trim()).toBe(
    replay.survivalScore.toLocaleString("en-US"),
  );

  await expect.poll(() => observations.loadBest.mock.calls.length).toBe(1);
  await resize(500, 400);
  expect(element(host, '[role="dialog"][aria-label="Run complete"]')).toBe(
    result,
  );
  expect(result.querySelector(".ranked-entry input:enabled")).toBeNull();
  expect(observations.loadBest).toHaveBeenCalledTimes(1);
  finishLookup({ status: "absent" });
  await expect
    .poll(() => result.querySelector(".ranked-entry input:enabled"))
    .not.toBeNull();
  const initials = element<HTMLInputElement>(result, ".ranked-entry input");
  initials.value = "VD";
  initials.dispatchEvent(new InputEvent("input", { bubbles: true }));
  flushSync();
  const retry = [...result.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "Retry",
  );
  if (!retry) throw new Error("Missing flight Retry");
  await resize(500, 400);
  expect(retry.disabled).toBe(true);
  expect(initials.value).toBe("VD");
  initials.value = "VDT";
  initials.dispatchEvent(new InputEvent("input", { bubbles: true }));
  flushSync();
  await resize(1280, 720);
  expect(retry.disabled).toBe(false);
  expect(initials.value).toBe("VDT");
  let finishSave!: (outcome: SaveOutcome) => void;
  observations.submitScore.mockReturnValueOnce(
    new Promise((resolve) => {
      finishSave = resolve;
    }),
  );
  const save = element<HTMLButtonElement>(result, 'button[type="submit"]');
  save.click();
  flushSync();
  await resize(500, 400);
  expect(retry.disabled).toBe(true);
  expect(element(host, '[role="dialog"][aria-label="Run complete"]')).toBe(
    result,
  );
  expect(initials.value).toBe("VDT");
  save.click();
  await resize(1280, 720);
  expect(retry.disabled).toBe(false);
  expect(observations.submitScore).toHaveBeenCalledTimes(1);
  finishSave({ outcome: "failed" });
  await expect.poll(() => result.textContent).toContain("Score upload failed.");
  expect(initials.value).toBe("VDT");
  expect(observations.submitScore).toHaveBeenCalledExactlyOnceWith({
    initials: "VDT",
    seconds: replay.elapsedSeconds,
    score: replay.survivalScore,
    shipId: "wasp",
    fitting: fittedParts(loadout),
    stabilizers: loadout.stabilizers,
    linkedEngines: loadout.linkedEngines ?? false,
    challenge: CHALLENGE,
    deathCause: replay.state.deathCause,
  });
  if (finish === "return") {
    retry.focus();
    expect(document.activeElement).toBe(retry);
  }
  await resize(500, 400);
  if (finish === "return") {
    expect(document.activeElement).toBe(
      element(result, "button[data-autofocus]"),
    );
    expect(retry.disabled).toBe(true);
    retry.click();
    flushSync();
    expect(element(host, '[role="dialog"][aria-label="Run complete"]')).toBe(
      result,
    );
    element<HTMLButtonElement>(result, "button[data-autofocus]").click();
    flushSync();
    expect(host.textContent).toContain("Welcome to Void");
    await resize(1280, 720);
    expect(host.textContent).toContain("Hangar fixture");
    return;
  }
  let destination = "";
  const navigation = (window as unknown as { navigation: EventTarget })
    .navigation;
  const intercept = (event: Event) => {
    destination = (event as Event & { destination: { url: string } })
      .destination.url;
    event.preventDefault();
  };
  navigation.addEventListener("navigate", intercept, { once: true });
  try {
    observations.submitScore.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSave = resolve;
      }),
    );
    expect(save.disabled).toBe(false);
    save.click();
    await expect.poll(() => observations.submitScore.mock.calls.length).toBe(2);
    expect(observations.submitScore.mock.calls[1]).toEqual(
      observations.submitScore.mock.calls[0],
    );
    await resize(1280, 720);
    await resize(500, 400);
    save.click();
    expect(observations.submitScore).toHaveBeenCalledTimes(2);
    finishSave({ outcome: "saved", scoreId: "saved-score" });
    await expect
      .poll(() => destination)
      .toBe(new URL("/leaderboard", location.href).href);
    expect(observations.submitScore).toHaveBeenCalledTimes(2);
  } finally {
    navigation.removeEventListener("navigate", intercept);
  }
}

test("launch countdown stays paused after losing landscape flight space until a fresh Escape", async () => {
  const step = vi.spyOn(Simulation.prototype, "step");
  await resize(932, 430);
  mounted = mount(GameWrapper, { target: host });
  flushSync();
  expect(host.textContent).toContain("Welcome to Void");
  await resize(1280, 720);
  const start = [...host.querySelectorAll("button")].find((button) =>
    button.textContent?.includes("PRESS START"),
  );
  if (!start) throw new Error("Missing PRESS START");
  start.click();
  flushSync();
  const deck = element<HTMLElement>(host, ".flight-page");
  runClock(700);
  const countdown = deck.dataset.countdownText;
  expect(countdown).not.toBe("none");
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "KeyW", key: "w" }),
  );
  await resize(1000, 700);
  const interruption = element<HTMLElement>(
    host,
    '[role="dialog"][aria-label="More room needed"]',
  );
  expect(interruption.contains(document.activeElement)).toBe(true);
  await resize(1100, 600);
  expect(element(host, '[role="dialog"][aria-label="More room needed"]')).toBe(
    interruption,
  );
  const ticks = deck.dataset.ticks;
  runClock(5000);
  expect(deck.dataset.countdownText).toBe(countdown);
  expect(deck.dataset.ticks).toBe(ticks);
  expect(step).not.toHaveBeenCalled();

  dispatchEscape(window, "keydown");
  await resize(1280, 720);
  const paused = element<HTMLElement>(
    host,
    '[role="dialog"][aria-label="Paused"]',
  );
  dispatchEscape(paused, "keydown", true);
  flushSync();
  runClock(1000);
  expect(deck.dataset.paused).toBe("true");
  expect(deck.dataset.countdownText).toBe(countdown);
  dispatchEscape(window, "keyup");
  dispatchEscape(paused, "keydown");
  flushSync();
  expect(deck.dataset.paused).toBe("false");
  runClock(4000);
  expect(step).toHaveBeenCalled();
  expect(step.mock.calls[0][0]).toMatchObject(idle);

  element<HTMLButtonElement>(
    deck,
    'button[aria-keyshortcuts="Escape"]',
  ).click();
  flushSync();
  const abort = [...host.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "Abort",
  );
  if (!abort) throw new Error("Missing Abort");
  abort.click();
  flushSync();
  runClock(3500);
  expect(host.querySelector('[aria-label="Title screen"]')).not.toBeNull();
  expect(host.querySelector(".scrim-stage")).not.toBeNull();
  await resize(932, 430);
  expect(host.querySelector('[aria-label="More room needed"]')).not.toBeNull();
  expect(host.textContent).not.toContain("Welcome to Void");
  await resize(1280, 720);
  expect(host.querySelector('[aria-label="Title screen"]')).not.toBeNull();
  expect(host.querySelector(".scrim-stage")).not.toBeNull();
  expect(host.querySelector('[aria-label="More room needed"]')).toBeNull();
});

test("countdown stays frozen when suitability returns in the background", async () => {
  const step = vi.spyOn(Simulation.prototype, "step");
  let hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  mounted = mount(CameraTestEntry, {
    target: host,
    props: { launchSource: "hangar", loadout },
  });
  flushSync();
  const deck = element<HTMLElement>(host, ".flight-page");
  runClock(700);
  const countdown = deck.dataset.countdownText;
  const ticks = deck.dataset.ticks;
  hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  await resize(500, 400);
  runClock(5000);
  await resize(1280, 720);
  const paused = element<HTMLElement>(
    host,
    '[role="dialog"][aria-label="Paused"]',
  );
  element<HTMLButtonElement>(paused, "button[data-autofocus]").click();
  dispatchEscape(paused, "keydown");
  flushSync();
  runClock(5000);
  expect(deck.dataset.paused).toBe("true");
  expect(deck.dataset.countdownText).toBe(countdown);
  expect(deck.dataset.ticks).toBe(ticks);
  expect(step).not.toHaveBeenCalled();
  hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  dispatchEscape(window, "keyup");
  flushSync();
  runClock(1000);
  expect(deck.dataset.countdownText).toBe(countdown);
  element<HTMLButtonElement>(paused, "button[data-autofocus]").click();
  flushSync();
  runClock(4000);
  expect(step).toHaveBeenCalled();
});

test.each([
  ["survival", "Off", "GO"],
  ["survival", "On", "GO"],
  ["derelicts", "Off", "GO"],
  ["gauntlet", "Off", "FIGHT"],
  ["practice", "Off", "none"],
] as const)(
  "%s with Playground %s enables the weapons flap and Shift at %s",
  (mode, experimental, release) => {
    setExperimentalSetting(experimental);
    const step = vi.spyOn(Simulation.prototype, "step");
    mounted = mount(CameraTestEntry, {
      target: host,
      props: { launchSource: "hangar", loadout, mode },
    });
    flushSync();
    const deck = element<HTMLElement>(host, ".flight-page");
    expect(deck.dataset.experimental).toBe(experimental);
    const flap = 'button[aria-label="Automatic weapons"]';
    const pressShift = () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ShiftLeft", shiftKey: true }),
      );
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "ShiftLeft" }));
      flushSync();
    };
    if (mode !== "practice") {
      for (const numeral of ["3", "2", "1"]) {
        expect(deck.dataset.countdownText).toBe(numeral);
        expect(deck.querySelector(flap)).toBeNull();
        pressShift();
        for (
          let frame = 0;
          frame < 20 && deck.dataset.countdownText === numeral;
          frame++
        ) {
          expect(step).not.toHaveBeenCalled();
          runClock(100);
        }
      }
      expect(step).toHaveBeenCalled();
      expect(Number(deck.dataset.ticks)).toBeGreaterThan(0);
    }
    expect(deck.dataset.countdownText).toBe(release);
    expect(deck.dataset.phase).toBe("playing");
    const button = element<HTMLButtonElement>(deck, flap);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    button.click();
    flushSync();
    expect(button.getAttribute("aria-pressed")).toBe("false");
    pressShift();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    runClock(STEP * 1000 + 0.01);
    expect(step).toHaveBeenCalled();

    element<HTMLButtonElement>(
      deck,
      'button[aria-keyshortcuts="Escape"]',
    ).click();
    flushSync();
    const pausedTicks = deck.dataset.ticks;
    pressShift();
    runClock(100);
    expect(deck.dataset.ticks).toBe(pausedTicks);
    element<HTMLButtonElement>(
      deck,
      '[aria-label="Paused"] button[data-autofocus]',
    ).click();
    flushSync();
    expect(element(deck, flap).getAttribute("aria-pressed")).toBe("true");
  },
);

test("a fresh flight resumes continuous target framing from its paused view", async () => {
  let distance = Infinity;
  const fixture = arrangeFlight(() => ({ wreckDistance: distance }));
  const deck = startFlight();
  runClock(35000);
  expect(zoomReadout(deck)).toBe("8×");
  const close = zoom(deck);
  distance = 1000;
  runClock(500);
  expect(wreckCue(deck)).not.toBeNull();
  expect(zoom(deck)).toBeCloseTo(close, 3);
  // Walk the contact through pickup and then back out while it is framed.
  distance = 40;
  runClock(500);
  expect(wreckCue(deck)).toBeNull();
  distance = 280;
  runClock(400);
  const wide = zoom(deck);
  expect(wide).toBeLessThan(close);

  element<HTMLButtonElement>(
    deck,
    'button[aria-keyshortcuts="Escape"]',
  ).click();
  flushSync();
  const pausedTicks = deck.dataset.ticks;
  distance = 40;
  runClock(10000);
  expect(deck.dataset.ticks).toBe(pausedTicks);
  expect(zoom(deck)).toBeCloseTo(wide, 2);
  element<HTMLButtonElement>(
    deck,
    '[aria-label="Paused"] button[data-autofocus]',
  ).click();
  flushSync();
  runClock(STEP * 1000 + 0.01);
  expect(zoom(deck)).toBeCloseTo(wide, 2);
  runClock(2500);
  expect(zoom(deck)).toBeGreaterThan(wide);
  expect(wreckCue(deck)).toBeNull();

  await unmountScreen();
  fixture.mockRestore();
  await checkRankedReplay("save");
});

test("the restored Speed camera follows a fast wrap without a framing jump", async () => {
  mounted = mount(Settings, { target: host });
  flushSync();
  const label = [...host.querySelectorAll("label")].find(
    (candidate) => candidate.textContent?.trim() === "Speed camera",
  );
  const speedSwitch = label?.control;
  if (!(speedSwitch instanceof HTMLInputElement))
    throw new Error("Missing Speed camera switch");
  expect(speedSwitch.checked).toBe(false);
  speedSwitch.click();
  const saved = localStorage.getItem(settingsKey);
  if (saved === null) throw new Error("Options did not save its camera choice");

  // Restore from the saved choice after losing the in-memory preference.
  settings.set({ ...settings.get(), speedCamera: false });
  flushSync();
  expect(speedSwitch.checked).toBe(false);
  localStorage.setItem(settingsKey, saved);
  window.dispatchEvent(
    new PageTransitionEvent("pageshow", { persisted: true }),
  );
  flushSync();
  expect(speedSwitch.checked).toBe(true);
  await unmountScreen();

  let coasting = false;
  const fixture = arrangeFlight(() => ({ wreckDistance: 280, coasting }));
  const deck = startFlight();
  runClock(7000);
  expect(zoomReadout(deck)).toBe("8×");
  expect(wreckCue(deck)).not.toBeNull();
  const close = zoom(deck);
  coasting = true;
  runClock(900);
  expect(zoom(deck)).toBeLessThan(close * 0.65);
  const forwardOffset = observations.shipScreen.x;
  expect(forwardOffset).toBeGreaterThan(0);

  let wrapped = false;
  for (let tick = 0; tick < 120; tick++) {
    const beforeX = Number(deck.dataset.x);
    const beforeScreen = observations.shipScreen;
    const beforeZoom = zoom(deck);
    runClock(STEP * 1000 + 0.01);
    if (Math.abs(beforeX - Number(deck.dataset.x)) > 1200) {
      expect(beforeScreen.x).toBeLessThan(forwardOffset);
      expect(observations.shipScreen.x).toBeCloseTo(beforeScreen.x, 3);
      expect(observations.shipScreen.y).toBeCloseTo(beforeScreen.y, 3);
      expect(zoom(deck)).toBe(beforeZoom);
      wrapped = true;
      break;
    }
  }
  expect(wrapped).toBe(true);

  await unmountScreen();
  fixture.mockRestore();
  await checkRankedReplay("return");
});
