export const MIN_FLIGHT_WIDTH = 1024;
export const MIN_FLIGHT_HEIGHT = 640;
export const MIN_FLIGHT_ASPECT = 4 / 3;

/** Assess the safe flight layout box in CSS pixels, before gutters. */
export function isFlightSuitable(width: number, height: number): boolean {
  return (
    width >= MIN_FLIGHT_WIDTH &&
    height >= MIN_FLIGHT_HEIGHT &&
    width * 3 >= height * 4
  );
}
