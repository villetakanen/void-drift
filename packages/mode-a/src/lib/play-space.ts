import {
  isFlightSuitable,
  MIN_FLIGHT_HEIGHT,
  MIN_FLIGHT_WIDTH,
} from "@void-drift/core";

export interface PlaySpace {
  width: number;
  height: number;
  suitable: boolean;
  guidance: string;
}

export interface PlayEnvironment {
  readonly current: PlaySpace;
  refresh(): boolean;
  returnToEntry(): void;
}

export function assessPlaySpace(width: number, height: number): PlaySpace {
  const suitable = isFlightSuitable(width, height);
  const canRotate = !suitable && isFlightSuitable(height, width);
  const tooShort = height < MIN_FLIGHT_HEIGHT;
  const tooNarrow = width < MIN_FLIGHT_WIDTH || (!tooShort && !suitable);
  let guidance: string;
  if (canRotate) {
    guidance = "Rotate or resize to continue.";
  } else if (tooShort && tooNarrow) {
    guidance = "Enlarge the available space or use a larger screen.";
  } else if (tooShort) {
    guidance = "Increase the available height or use a larger screen.";
  } else {
    guidance = "Widen the available space to continue.";
  }
  return { width, height, suitable, guidance };
}

export const welcomeNotice = {
  guidance:
    "Space is more fun when you have more of it. Widen your window or play on a larger screen.",
  invitation:
    "You’re welcome to explore the world of Void Drift on a smaller screen, too.",
  links: [
    { label: "Field Guide", href: "/field-guide" },
    { label: "Top Scores", href: "/leaderboard" },
    { label: "Credits", href: "/field-guide/credits" },
  ],
};
