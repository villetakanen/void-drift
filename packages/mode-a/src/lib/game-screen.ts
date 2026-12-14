import { MIN_FLIGHT_ASPECT } from "@void-drift/core";

/** Logical stage height; the logical width follows the viewport ratio. */
export const GAME_HEIGHT = 1080;
/** Fixed gutters in CSS pixels, at every stage size. */
export const GAME_GUTTER_PX = { side: 180, edge: 48 } as const;

export interface GameRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GameScreen {
  /** Stage size in CSS pixels. */
  width: number;
  height: number;
  /** Stage size in logical units. */
  logicalWidth: number;
  logicalHeight: number;
  /** CSS pixels per logical unit. */
  scale: number;
  /** Gutters in CSS pixels: `side` at left and right, `edge` at top and bottom. */
  gutter: { side: number; edge: number };
  /** The centred active area inside the gutters, relative to the stage origin. */
  active: { css: GameRect; logical: GameRect };
}

/**
 * Screen geometry only; camera framing and control layout consume these bounds.
 * `width` and `height` are the safe viewport in CSS pixels.
 */
export function fitGameScreen(width: number, height: number): GameScreen {
  const availableWidth = Math.max(0, width);
  const availableHeight = Math.max(0, height);
  // A narrower (or empty) viewport holds the minimum-ratio stage behind the gate.
  const ratio = Math.max(
    MIN_FLIGHT_ASPECT,
    availableWidth / Math.max(1, availableHeight),
  );
  const logicalWidth = GAME_HEIGHT * ratio;
  const scale = Math.min(
    availableWidth / logicalWidth,
    availableHeight / GAME_HEIGHT,
  );
  const stageWidth = logicalWidth * scale;
  const stageHeight = GAME_HEIGHT * scale;
  const { side, edge } = GAME_GUTTER_PX;
  const activeWidth = Math.max(0, stageWidth - side * 2);
  const activeHeight = Math.max(0, stageHeight - edge * 2);
  const css: GameRect = {
    x: (stageWidth - activeWidth) / 2,
    y: (stageHeight - activeHeight) / 2,
    width: activeWidth,
    height: activeHeight,
  };
  const toLogical = (value: number) => (scale > 0 ? value / scale : 0);
  return {
    width: stageWidth,
    height: stageHeight,
    logicalWidth,
    logicalHeight: GAME_HEIGHT,
    scale,
    gutter: { side, edge },
    active: {
      css,
      logical: {
        x: toLogical(css.x),
        y: toLogical(css.y),
        width: toLogical(css.width),
        height: toLogical(css.height),
      },
    },
  };
}
