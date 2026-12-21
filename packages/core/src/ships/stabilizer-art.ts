/** Ship-local outlet artwork. Local +x points along the applied force. */
export const STABILIZER_ART = {
  housing: {
    points: [
      [-1.2, -3.2],
      [1, -2.6],
      [1, 2.6],
      [-1.2, 3.2],
    ],
    color: "#080b13",
  },
  vent: { x: -0.45, y: -2.2, width: 0.9, height: 4.4, color: "#303d4c" },
  bevel: { x: 0.65, y1: -2.5, y2: 2.5, width: 0.25, color: "#718594" },
  slit: { x: -0.7, y1: -2.3, y2: 2.3, width: 0.45, color: "#69cfff" },
} as const;

const STABILIZER_LINES = [STABILIZER_ART.bevel, STABILIZER_ART.slit] as const;

/** Paint one outlet at the origin, oriented along local +x. */
export function drawStabilizerOutlet(ctx: CanvasRenderingContext2D) {
  const { housing, vent } = STABILIZER_ART;
  ctx.fillStyle = housing.color;
  ctx.beginPath();
  ctx.moveTo(...housing.points[0]);
  for (let i = 1; i < housing.points.length; i++) {
    const point = housing.points[i];
    ctx.lineTo(point[0], point[1]);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = vent.color;
  ctx.fillRect(vent.x, vent.y, vent.width, vent.height);
  for (const line of STABILIZER_LINES) {
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width;
    ctx.beginPath();
    ctx.moveTo(line.x, line.y1);
    ctx.lineTo(line.x, line.y2);
    ctx.stroke();
  }
}
