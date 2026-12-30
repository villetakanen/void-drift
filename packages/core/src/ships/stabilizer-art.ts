/** Distance in WU from the stabilizer pivot to the plume origin. */
export const STABILIZER_OUTLET_DEPTH = 0.65;

/** Ship-local outlet artwork. Local +x points along the applied force. */
export const STABILIZER_ART = {
  housing: {
    points: [
      [-0.78, -2.08],
      [0.65, -1.69],
      [0.65, 1.69],
      [-0.78, 2.08],
    ],
    color: "#080b13",
  },
  vent: { x: -0.2925, y: -1.43, width: 0.585, height: 2.86, color: "#303d4c" },
  bevel: { x: 0.4225, y1: -1.625, y2: 1.625, width: 0.1625, color: "#718594" },
  slit: { x: -0.455, y1: -1.495, y2: 1.495, width: 0.2925, color: "#69cfff" },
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
