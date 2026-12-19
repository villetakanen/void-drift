import { CHALLENGE } from "@void-drift/mode-a";

export const challengeTitle = CHALLENGE.replaceAll("-", " ").replace(
  /\b[a-z]/g,
  (c) => c.toUpperCase(),
);
