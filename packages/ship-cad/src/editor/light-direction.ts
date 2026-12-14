export function directionStep(
  event: KeyboardEvent,
  direction: number,
): number | undefined {
  const bearing = Math.round(direction);
  switch (event.key) {
    case "ArrowUp":
    case "ArrowRight":
      return (bearing + 1) % 360;
    case "ArrowDown":
    case "ArrowLeft":
      return (bearing + 359) % 360;
    case "Home":
      return 0;
    case "End":
      return 359;
  }
}
