import { ARENA_RADIUS, Vec2 } from "./Physics";
/** Arena radius the whole-system level fits, in world units. */
export const CAMERA_ARENA_RADIUS = ARENA_RADIUS;
/** Smallest fitting box side in logical units; an empty active area uses it. */
export const CAMERA_MIN_FIT = 1;
/** Scale of the closest zoom level. */
export const CAMERA_CLOSEST_ZOOM = 1.6;
/** Flight framing tuning: the widest level in CSS pixels per world unit, speed
 * in world units/second, clearance in logical pixels, response rates in
 * inverse seconds. */
const SPEED_CAMERA = {
  widestCssPerUnit: 0.5,
  wideSpeed: 400,
  closeSpeed: 100,
  fullOffsetSpeed: 600,
  offsetRadiusFraction: 0.25,
  clearance: 16,
  centreRate: 0.5,
  velocityMatchRate: 1.5,
  turnLookAheadSeconds: 3,
  settlePixels: 0.05,
  widenRate: 8,
  standardTightenRate: 2,
  inwardMagnifications: [1, 2, 4, 8],
  inwardHoldSeconds: 1.5,
};
type Point = { x: number; y: number };
type FramingBody = Point & { radius: number };
type FlightFraming = { radius: number; wrapped?: boolean };
type TargetFraming = FlightFraming & { target?: Point | null };
export interface CameraOptions {
  smoothing?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  /** Fitting box (the active area) in logical units; defaults to the viewport. */
  fitWidth?: number;
  fitHeight?: number;
}
export class Camera {
  public pos = new Vec2(960, 540);
  public arenaRadius = ARENA_RADIUS;
  public zoom = 1;
  public zoomLevel = 0;
  public zoomLevels: number[] = [];
  public viewportWidth: number;
  public viewportHeight: number;
  /**
   * The centred box that framing fits ship, star and arena into, in logical
   * units. `null` fits the full viewport. Rendering always covers the viewport.
   */
  public fitWidth: number | null;
  public fitHeight: number | null;
  /** CSS pixels per logical unit of the stage; speed levels are fixed in CSS. */
  public cssScale = 1;
  private mode: "follow" | "speed" | "target" = "follow";
  private returning = false;
  // View centre displacement from the ship, in logical screen units.
  private speedPan = new Vec2(0, 0);
  private restingPan = new Vec2(0, 0);
  private flightPan = false;
  private wrapped = false;
  private panVelocity = new Vec2(0, 0);
  private previousPanSubject = new Vec2(0, 0);
  private previousTravelDirection = new Vec2(0, 0);
  private inwardRate = 0;
  private widenFilterZoom: number | null = null;
  private lastSpeed: number | null = null;
  private accelerating = false;
  private inwardCandidate: number | null = null;
  private inwardSeconds = 0;
  // Active seconds held in an entrance view wider than 1x; null otherwise.
  private entranceSeconds: number | null = null;
  private subject: FramingBody | null = null;
  private framingTarget: { point: Point; radius: number } | null = null;
  private targetPull = new Vec2(0, 0);
  private encounter = false;
  private previousRange = Infinity;
  private outsideSeconds = 0;
  private target = new Vec2(960, 540);
  private targetZoom = 1;
  private smoothing: number;
  private offset = new Vec2(0, 0);
  private view = { x: 0, y: 0 };
  private viewRect = { x: 0, y: 0, width: 0, height: 0 };
  constructor(options: CameraOptions = {}) {
    this.smoothing = options.smoothing ?? 4;
    this.viewportWidth = options.viewportWidth ?? 1920;
    this.viewportHeight = options.viewportHeight ?? 1080;
    this.fitWidth = options.fitWidth ?? null;
    this.fitHeight = options.fitHeight ?? null;
  }
  /** Width of the box framing fits into. */
  get activeWidth() {
    // A collapsing fitting box shrinks continuously to a minimum instead of
    // jumping back to the full viewport.
    return this.fitWidth === null
      ? this.viewportWidth
      : Math.max(CAMERA_MIN_FIT, this.fitWidth);
  }
  /** Height of the box framing fits into. */
  get activeHeight() {
    return this.fitHeight === null
      ? this.viewportHeight
      : Math.max(CAMERA_MIN_FIT, this.fitHeight);
  }
  get speedFraming() {
    return this.mode === "speed";
  }
  private get flightFraming() {
    return this.mode !== "follow";
  }
  private get targetFraming() {
    return this.mode === "target";
  }
  /** The 1× speed level in logical pixels per world unit. */
  get speedWidestZoom() {
    return SPEED_CAMERA.widestCssPerUnit / this.cssScale;
  }
  /** The 1×, 2×, 4× and 8× speed levels in logical pixels per world unit. */
  get speedZoomLevels() {
    const widest = this.speedWidestZoom;
    return SPEED_CAMERA.inwardMagnifications.map((level) => widest * level);
  }
  /** Hold the upper label until the next outward level is reached. */
  get speedZoomMode() {
    const widest = this.speedWidestZoom;
    if (this.targetFraming) return Math.round((this.zoom / widest) * 10) / 10;
    const levels = SPEED_CAMERA.inwardMagnifications;
    const tolerance = this.targetFraming ? 1 : 1 + 1e-10;
    return (
      levels.find((level) => this.zoom <= widest * level * tolerance) ??
      levels[levels.length - 1]
    );
  }
  /**
   * Sets the centred fitting box; `null` fits the full viewport again.
   * `cssScale` is the stage's CSS pixels per logical unit.
   */
  setActiveArea(
    width: number | null,
    height: number | null,
    cssScale = this.cssScale,
  ) {
    const scale = cssScale > 0 && Number.isFinite(cssScale) ? cssScale : 1;
    const changed =
      this.fitWidth !== width ||
      this.fitHeight !== height ||
      this.cssScale !== scale;
    if (changed) {
      this.inwardRate = 0;
      this.resetSpeedEligibility();
      this.widenFilterZoom = null;
    }
    this.fitWidth = width;
    this.fitHeight = height;
    const rebaseZoom = this.targetFraming && this.cssScale !== scale;
    if (rebaseZoom) {
      // Changing CSS scale changes the logical size of each zoom level.
      const magnification = this.zoom / this.speedWidestZoom;
      this.zoom = (SPEED_CAMERA.widestCssPerUnit / scale) * magnification;
    }
    this.cssScale = scale;
    if (rebaseZoom) this.placeSpeedCamera();
    else this.containShip();
  }
  setTarget(x: number, y: number) {
    this.target.set(x, y);
  }
  setOffset(x: number, y: number) {
    this.offset.set(x, y);
  }
  frame(
    shipX: number,
    shipY: number,
    starX: number,
    starY: number,
    padding: number,
    smoothing: number,
    snap = false,
    zoomSteps = 5,
    previewLevel: number | null = null,
  ) {
    this.resetSpeedEligibility();
    this.entranceSeconds = null;
    this.widenFilterZoom = null;
    this.lastSpeed = null;
    this.previousPanSubject.set(shipX, shipY);
    const previous = { x: this.pos.x, y: this.pos.y, zoom: this.zoom };
    if (this.flightFraming) this.returning = !snap;
    this.mode = "follow";
    this.framingTarget = null;
    if (snap) this.returning = false;
    this.smoothing = smoothing;
    this.target.set((shipX + starX) / 2, (shipY + starY) / 2);
    // Framing fits the active area; the active area and the viewport share a
    // centre, so the render transform below stays centred on `pos`.
    const width = this.activeWidth;
    const height = this.activeHeight;
    const fit = Math.min(
      width / (Math.abs(shipX - starX) + padding * 2),
      height / (Math.abs(shipY - starY) + padding * 2),
    );
    // The widest view contains the selected arena. Levels are
    // evenly spaced by scale ratio, from the whole system to close flight.
    const minimum =
      Math.min(width, height) / (this.arenaRadius * 2 + padding * 2);
    if (
      this.zoomLevels.length !== zoomSteps ||
      this.zoomLevels[0] !== minimum
    ) {
      this.zoomLevels = Array.from(
        { length: zoomSteps },
        (_, i) =>
          minimum * (CAMERA_CLOSEST_ZOOM / minimum) ** (i / (zoomSteps - 1)),
      );
      snap = true;
    }
    let level = 0;
    for (let i = 1; i < this.zoomLevels.length; i++) {
      // Require 8% spare room to zoom back in; zoom out as soon as needed.
      const margin = !snap && i > this.zoomLevel ? 1.08 : 1;
      if (this.zoomLevels[i] * margin <= fit) level = i;
    }
    if (previewLevel !== null)
      level = Math.max(0, Math.min(zoomSteps - 1, previewLevel));
    if (previewLevel === 0) this.target.set(starX, starY);
    this.targetZoom = this.zoomLevels[level];
    if (snap || level !== this.zoomLevel) {
      this.pos.set(this.target.x, this.target.y);
    }
    this.zoomLevel = level;
    this.zoom = this.targetZoom;
    if (this.returning) {
      this.pos.set(previous.x, previous.y);
      this.zoom = previous.zoom;
      this.containShip();
    } else this.subject = null;
  }
  /**
   * Speed selects zoom; motion matching and residual centring select pan.
   * `entrance` is the star on a new run: the first view then contains both
   * the star and the ship. If it is wider than 1x, it cuts to 1x after a
   * fixed hold of active time, whatever the speed does.
   * `framing.radius` is the arrow circle radius in logical screen units.
   * `framing.wrapped` retains the last on-screen placement and scale, whereas
   * `snap` is a reset that discards placement, pan and zoom history.
   */
  frameSpeed(
    x: number,
    y: number,
    velocityX: number,
    velocityY: number,
    radius: number,
    snap = false,
    entrance: FramingBody | null = null,
    framing?: FlightFraming,
  ) {
    this.frameFlight(
      "speed",
      x,
      y,
      velocityX,
      velocityY,
      radius,
      snap,
      entrance,
      framing,
    );
  }
  /** Flight framing with a point that can widen the view and veto inward cuts. */
  frameTarget(
    x: number,
    y: number,
    velocityX: number,
    velocityY: number,
    radius: number,
    snap: boolean,
    entrance: FramingBody | null,
    framing: TargetFraming,
  ) {
    this.frameFlight(
      "target",
      x,
      y,
      velocityX,
      velocityY,
      radius,
      snap,
      entrance,
      framing,
    );
  }
  private frameFlight(
    mode: "speed" | "target",
    x: number,
    y: number,
    velocityX: number,
    velocityY: number,
    radius: number,
    snap: boolean,
    entrance: FramingBody | null,
    framing?: TargetFraming,
  ) {
    const entering = this.mode !== mode;
    if (!snap && framing?.wrapped) {
      const previous = this.subject ?? this.previousPanSubject;
      this.speedPan.set(
        (this.pos.x + this.offset.x - previous.x) * this.zoom,
        (this.pos.y + this.offset.y - previous.y) * this.zoom,
      );
    }
    if (entering || snap || framing?.wrapped) {
      this.encounter = false;
      this.previousRange = Infinity;
      this.outsideSeconds = 0;
    }
    if (entering || snap) {
      this.inwardRate = 0;
      this.resetSpeedEligibility();
      if (snap) this.entranceSeconds = null;
      this.widenFilterZoom = null;
      this.lastSpeed = null;
      this.panVelocity.set(0, 0);
      this.previousPanSubject.set(x, y);
      this.previousTravelDirection.set(0, 0);
    }
    this.mode = mode;
    this.returning = false;
    this.subject = { x, y, radius };
    this.framingTarget =
      mode === "target" && framing?.target
        ? { point: framing.target, radius: framing.radius }
        : null;
    this.flightPan = framing !== undefined;
    this.wrapped = !snap && (framing?.wrapped ?? false);
    const speed = Math.hypot(velocityX, velocityY);
    const offsetFraction =
      mode === "target" ? 1 / 3 : SPEED_CAMERA.offsetRadiusFraction;
    const panFactor =
      ((framing?.radius ?? 0) * offsetFraction) /
      Math.max(speed, SPEED_CAMERA.fullOffsetSpeed);
    this.restingPan.set(velocityX * panFactor, velocityY * panFactor);
    this.accelerating = this.lastSpeed !== null && speed > this.lastSpeed;
    if (this.accelerating && !this.framingTarget) this.resetSpeedEligibility();
    this.lastSpeed = speed;
    // Equal speed bands halve desired magnification: 8x through 100u/s,
    // 4x at 200u/s, 2x at 300u/s and 1x at 400u/s. Demand stays continuous.
    const speedBand = (SPEED_CAMERA.wideSpeed - SPEED_CAMERA.closeSpeed) / 3;
    const exponent = Math.max(
      0,
      Math.min(3, (SPEED_CAMERA.wideSpeed - speed) / speedBand),
    );
    this.targetZoom = this.speedWidestZoom * 2 ** exponent;
    if (this.wrapped) {
      this.previousPanSubject.set(x, y);
      this.previousTravelDirection.set(0, 0);
      this.placeSpeedCamera();
      return;
    }
    if (snap && entrance) {
      // Centre the bounding box of both bodies and fit it within the safe area.
      const left = Math.min(x - radius, entrance.x - entrance.radius);
      const right = Math.max(x + radius, entrance.x + entrance.radius);
      const top = Math.min(y - radius, entrance.y - entrance.radius);
      const bottom = Math.max(y + radius, entrance.y + entrance.radius);
      const clearance = this.shipClearance;
      const fit = Math.min(
        (this.activeWidth / 2 - clearance) / Math.max((right - left) / 2, 1),
        (this.activeHeight / 2 - clearance) / Math.max((bottom - top) / 2, 1),
      );
      this.zoom = Math.min(this.targetZoom, fit);
      if (!this.targetFraming && this.zoom < this.speedWidestZoom * (1 - 1e-10))
        this.entranceSeconds = 0;
      this.pos.set(
        (left + right) / 2 - this.offset.x,
        (top + bottom) / 2 - this.offset.y,
      );
    } else if (snap) {
      this.zoom = Math.min(this.targetZoom, this.shipFitZoom());
      this.speedPan.set(this.restingPan.x, this.restingPan.y);
      if (this.flightPan) this.panVelocity.set(velocityX, velocityY);
      this.placeSpeedCamera();
      return;
    }
    // Preserve the current transform until the next simulation-time update.
    // Containment measures displacement for motion matching and anchored zoom.
    this.containShip();
  }
  /** Clear pending qualification without moving the camera, including in Pause. */
  resetSpeedEligibility() {
    this.inwardCandidate = null;
    this.inwardSeconds = 0;
  }
  private placeSpeedCamera() {
    if (!this.subject) return;
    this.pos.set(
      this.subject.x + this.speedPan.x / this.zoom - this.offset.x,
      this.subject.y + this.speedPan.y / this.zoom - this.offset.y,
    );
    this.containShip();
  }
  private shipFitZoom() {
    if (!this.subject) return Number.POSITIVE_INFINITY;
    const shortSide = Math.min(this.activeWidth, this.activeHeight);
    return (
      (shortSide / 2 - this.shipClearance) / Math.max(this.subject.radius, 1)
    );
  }
  private get shipClearance() {
    // Retain positive clearance even while the aspect gate collapses the box.
    const shortSide = Math.min(this.activeWidth, this.activeHeight);
    return Math.min(SPEED_CAMERA.clearance, shortSide / 4);
  }
  /** Target displacement from the view centre after anchoring and containment. */
  private projectFramingTarget(point: Point, ship: FramingBody, zoom: number) {
    const clearance = this.shipClearance;
    const halfX = Math.max(
      0,
      this.activeWidth / 2 - clearance - ship.radius * zoom,
    );
    const halfY = Math.max(
      0,
      this.activeHeight / 2 - clearance - ship.radius * zoom,
    );
    return {
      x:
        (point.x - ship.x) * zoom -
        Math.max(-halfX, Math.min(halfX, this.speedPan.x)),
      y:
        (point.y - ship.y) * zoom -
        Math.max(-halfY, Math.min(halfY, this.speedPan.y)),
    };
  }
  private targetFits(zoom: number) {
    if (!this.framingTarget || !this.subject) return true;
    const { point, radius } = this.framingTarget;
    const projected = this.projectFramingTarget(point, this.subject, zoom);
    return Math.hypot(projected.x, projected.y) < radius;
  }
  private targetFitZoom(desired: number) {
    const target = this.framingTarget;
    const ship = this.subject;
    const widest = this.speedWidestZoom;
    if (!target || !ship || desired <= widest || this.targetFits(desired))
      return desired;

    // The projected point changes linearly with zoom between the scales where
    // the hull starts to clamp the anchored pan on either axis. Find the first
    // intersection with the arrow circle as zoom decreases across those pieces.
    const clearance = this.shipClearance;
    const boundaries = [
      (this.activeWidth / 2 - clearance - Math.abs(this.speedPan.x)) /
        ship.radius,
      (this.activeHeight / 2 - clearance - Math.abs(this.speedPan.y)) /
        ship.radius,
    ].filter((zoom) => zoom > widest && zoom < desired);
    boundaries.sort((a, b) => b - a);
    boundaries.push(widest);
    // Settle just inside the circle so rounding the render transform cannot
    // leave a cue visible at the resting scale.
    const radius = target.radius * (1 - 1e-10);
    let upper = desired;
    let start = this.projectFramingTarget(target.point, ship, upper);
    for (const lower of boundaries) {
      const end = this.projectFramingTarget(target.point, ship, lower);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const slope = start.x * dx + start.y * dy;
      const outside = start.x ** 2 + start.y ** 2 - radius ** 2;
      if (outside <= 0) return upper;
      const discriminant = slope ** 2 - (dx ** 2 + dy ** 2) * outside;
      if (slope < 0 && discriminant >= 0) {
        const fraction = outside / (-slope + Math.sqrt(discriminant));
        if (fraction <= 1) return upper + (lower - upper) * fraction;
      }
      upper = lower;
      start = end;
    }
    return widest;
  }
  private widenZoom(demand: number, dt: number) {
    // Two equal-rate filters give a critically damped step response: zero
    // initial slope, then acceleration and a gentle settle. Integrate exactly
    // for simulation-time equivalence; retarget within the outward interval.
    const initialZoom = this.zoom;
    const filtered = Math.max(
      demand,
      Math.min(this.zoom, this.widenFilterZoom ?? this.zoom),
    );
    const decay = Math.exp(-SPEED_CAMERA.widenRate * dt);
    this.zoom = Math.min(
      this.zoom,
      demand +
        (this.zoom -
          demand +
          SPEED_CAMERA.widenRate * (filtered - demand) * dt) *
          decay,
    );
    if (this.targetFraming)
      this.zoom = Math.max(this.zoom, initialZoom * 2 ** -dt);
    this.widenFilterZoom = demand + (filtered - demand) * decay;
    if (
      this.targetFraming &&
      this.zoom - demand <= this.speedWidestZoom * 1e-10
    )
      this.zoom = demand;
  }
  private updateSpeedZoom(dt: number, holdScale = false) {
    if (!this.targetFraming && this.entranceSeconds !== null) {
      // Speed always permits 1x, so the entrance hold is fixed: neither
      // acceleration nor speed demand delays or redirects the cut.
      this.entranceSeconds += dt;
      if (
        holdScale ||
        this.entranceSeconds + 1e-9 < SPEED_CAMERA.inwardHoldSeconds
      )
        return;
      this.entranceSeconds = null;
      this.zoom = Math.max(this.zoom, this.speedWidestZoom);
      this.resetSpeedEligibility();
      return;
    }
    if (this.targetFraming) {
      this.entranceSeconds = null;
      if (holdScale) return;
      if (this.zoom < this.speedWidestZoom) {
        this.inwardRate = 0;
        const floor = Math.min(this.speedWidestZoom, this.shipFitZoom());
        const travelSeconds = Math.max(0, Math.log2(floor / this.zoom));
        this.widenFilterZoom = null;
        if (dt < travelSeconds) {
          this.zoom *= 2 ** dt;
          return;
        }
        this.zoom = floor;
        if (floor < this.speedWidestZoom) return;
        dt -= travelSeconds;
      }
      const demand = Math.min(
        this.targetFitZoom(this.targetZoom),
        this.shipFitZoom(),
      );
      if (demand < this.zoom) {
        this.inwardRate = 0;
        this.widenZoom(demand, dt);
      } else {
        this.widenFilterZoom = null;
        // Ease into a slow log-scale drift, braking as the framing gap closes.
        const gap = Math.log2(demand / this.zoom);
        const desiredRate = Math.min(0.22, gap / 3);
        const previousRate = this.inwardRate;
        const response = -Math.expm1(-dt / 0.9);
        this.inwardRate += (desiredRate - previousRate) * response;
        const travel =
          desiredRate * dt + (previousRate - desiredRate) * 0.9 * response;
        this.zoom *= 2 ** Math.min(gap, travel);
        if (travel >= gap) this.inwardRate = 0;
      }
      return;
    }
    if (this.targetZoom < this.zoom) {
      this.resetSpeedEligibility();
      if (!holdScale) this.widenZoom(this.targetZoom, dt);
      return;
    }
    this.widenFilterZoom = null;
    const candidate = this.speedZoomLevels.find(
      (level) => level > this.zoom * (1 + 1e-10),
    );
    if (
      this.accelerating ||
      candidate === undefined ||
      candidate > this.targetZoom * (1 + 1e-10) ||
      candidate > this.shipFitZoom()
    ) {
      this.resetSpeedEligibility();
      return;
    }
    if (candidate !== this.inwardCandidate) {
      this.resetSpeedEligibility();
      this.inwardCandidate = candidate;
    }
    this.inwardSeconds += dt;
    if (holdScale || this.inwardSeconds + 1e-9 < SPEED_CAMERA.inwardHoldSeconds)
      return;
    this.zoom = candidate;
    this.resetSpeedEligibility();
  }
  /** Refresh the subject during standard-policy transitions and geometry changes. */
  keepShipVisible(x: number, y: number, radius: number) {
    if (!this.flightFraming && !this.returning) return;
    this.subject = { x, y, radius };
    this.containShip();
  }
  private containShip() {
    if (!this.subject) return;
    const { x, y, radius } = this.subject;
    const clearance = this.shipClearance;
    this.zoom = Math.min(this.zoom, this.shipFitZoom());
    const halfX = (this.activeWidth / 2 - clearance) / this.zoom - radius;
    const halfY = (this.activeHeight / 2 - clearance) / this.zoom - radius;
    this.pos.x =
      Math.max(x - halfX, Math.min(x + halfX, this.pos.x + this.offset.x)) -
      this.offset.x;
    this.pos.y =
      Math.max(y - halfY, Math.min(y + halfY, this.pos.y + this.offset.y)) -
      this.offset.y;
    if (this.flightFraming) {
      this.speedPan.set(
        (this.pos.x + this.offset.x - x) * this.zoom,
        (this.pos.y + this.offset.y - y) * this.zoom,
      );
    }
  }
  private updateEncounter(dt: number) {
    const target = this.framingTarget;
    const ship = this.subject;
    this.targetPull.set(0, 0);
    if (!target || !ship) {
      this.encounter = false;
      this.previousRange = Infinity;
      this.outsideSeconds = 0;
      return;
    }
    const dx = target.point.x - ship.x;
    const dy = target.point.y - ship.y;
    const range = Math.hypot(dx, dy);
    const radialSpeed = (range - this.previousRange) / dt;
    this.previousRange = range;
    const projection = this.projectFramingTarget(target.point, ship, this.zoom);
    const screenRange = Math.hypot(projection.x, projection.y);
    const earlyPickup =
      !this.encounter &&
      radialSpeed <= 0 &&
      screenRange < target.radius * 1.125;
    if (screenRange < target.radius || earlyPickup) {
      this.encounter = true;
      this.outsideSeconds = 0;
    } else if (radialSpeed > 0) {
      this.outsideSeconds += dt;
      if (this.outsideSeconds >= 0.5) this.encounter = false;
    } else {
      this.outsideSeconds = 0;
    }
    if (!this.encounter) {
      this.framingTarget = null;
      return;
    }
    const pull = (Math.min(1, screenRange / target.radius) * target.radius) / 8;
    this.targetPull.set(
      (dx / Math.max(1, range)) * pull,
      (dy / Math.max(1, range)) * pull,
    );
    // Leave headroom around the pair and roughly half a second of travel ahead.
    const lead = (this.lastSpeed ?? 0) * 0.5;
    const fit = Math.min(
      this.speedWidestZoom * 8,
      (target.radius * 0.85) / Math.max(1, range + lead),
    );
    // Fade the encounter contribution as separation grows, without a speed threshold jump.
    const weight = Math.max(0, Math.min(1, (60 - radialSpeed) / 48));
    this.targetZoom *= Math.max(1, fit / this.targetZoom) ** weight;
  }
  /** Exact coupled velocity matching and easing toward the resting pan for one step. */
  private followAxis(
    displacement: number,
    movement: number,
    resting: number,
    axis: "x" | "y",
    dt: number,
  ) {
    const velocity = movement / dt;
    // Do not carry faster or reversed camera travel into a brake/reversal.
    // At rest this removes momentum, leaving monotonic residual centring.
    const tracked =
      velocity >= 0
        ? Math.max(0, Math.min(velocity, this.panVelocity[axis]))
        : Math.min(0, Math.max(velocity, this.panVelocity[axis]));
    const centreDecay = Math.exp(-SPEED_CAMERA.centreRate * dt);
    const velocityDecay = Math.exp(-SPEED_CAMERA.velocityMatchRate * dt);
    const relativeVelocity = tracked - velocity;
    const rateDifference =
      SPEED_CAMERA.centreRate - SPEED_CAMERA.velocityMatchRate;
    const response =
      Math.abs(rateDifference) < 1e-9
        ? dt * centreDecay
        : (velocityDecay - centreDecay) / rateDifference;
    // frameSpeed receives the position AFTER the simulation step. Recover its
    // starting displacement, then integrate both responses over that step.
    const residual =
      (displacement + movement * this.zoom - resting) * centreDecay +
      relativeVelocity * this.zoom * response;
    this.panVelocity[axis] = velocity + relativeVelocity * velocityDecay;
    const remainingTravel =
      Math.abs(relativeVelocity) *
      this.zoom *
      (this.flightPan ? 1 / SPEED_CAMERA.velocityMatchRate : dt);
    return Math.abs(residual) < SPEED_CAMERA.settlePixels &&
      remainingTravel < SPEED_CAMERA.settlePixels
      ? resting
      : resting + residual;
  }
  /** Track a sustained turn and return the lead angle for the eased pan. */
  private trackSpeedPanTurn(x: number, y: number, dt: number) {
    const previous = this.previousTravelDirection;
    const dot = previous.x * x + previous.y * y;
    const cross = previous.x * y - previous.y * x;
    previous.set(x, y);
    // A stop or abrupt reversal starts a fresh direction instead of steering sideways.
    if (dot <= 0) return 0;
    // Ignore roundoff in successive positions along the same straight line.
    if (Math.abs(cross) <= dot * dt * 1e-6) return 0;
    const turn = Math.atan2(cross, dot);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    // Keep motion matching aligned with the ship as its travel direction rotates.
    const { x: trackedX, y: trackedY } = this.panVelocity;
    this.panVelocity.set(
      trackedX * cos - trackedY * sin,
      trackedX * sin + trackedY * cos,
    );
    const lead = (turn / dt) * SPEED_CAMERA.turnLookAheadSeconds;
    return Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lead));
  }
  update(dt: number) {
    if (this.flightFraming) {
      if (dt <= 0 || !this.subject) return;
      if (this.wrapped) {
        // The wrap is an active step for eligibility, with pan and scale held.
        this.updateSpeedZoom(dt, true);
        this.wrapped = false;
        return;
      }
      // Use actual unwrapped travel for pan; world velocity still selects zoom.
      // Reset/wrap set the baseline directly, so neither invents camera speed.
      if (this.targetFraming) this.updateEncounter(dt);
      const movementX = this.subject.x - this.previousPanSubject.x;
      const movementY = this.subject.y - this.previousPanSubject.y;
      const turn = this.flightPan
        ? this.trackSpeedPanTurn(movementX, movementY, dt)
        : 0;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      this.speedPan.x = this.followAxis(
        this.speedPan.x,
        movementX,
        this.restingPan.x * cos -
          this.restingPan.y * sin +
          (this.targetFraming ? this.targetPull.x : 0),
        "x",
        dt,
      );
      this.speedPan.y = this.followAxis(
        this.speedPan.y,
        movementY,
        this.restingPan.x * sin +
          this.restingPan.y * cos +
          (this.targetFraming ? this.targetPull.y : 0),
        "y",
        dt,
      );
      this.previousPanSubject.set(this.subject.x, this.subject.y);
      this.updateSpeedZoom(dt);
      // Zoom anchors the ship independently of ordinary follow pan; safety wins.
      this.placeSpeedCamera();
      return;
    }
    const amount = 1 - Math.exp(-this.smoothing * dt);
    this.pos.x += (this.target.x - this.pos.x) * amount;
    this.pos.y += (this.target.y - this.pos.y) * amount;
    if (this.returning) {
      const rate =
        this.targetZoom < this.zoom
          ? SPEED_CAMERA.widenRate
          : SPEED_CAMERA.standardTightenRate;
      this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-rate * dt));
      this.containShip();
      if (
        this.returning &&
        Math.abs(this.zoom - this.targetZoom) < 0.00001 &&
        Math.hypot(this.target.x - this.pos.x, this.target.y - this.pos.y) <
          0.01
      ) {
        this.zoom = this.targetZoom;
        this.returning = false;
        this.subject = null;
      }
    }
  }
  /** Effective world-space centre, independent of zoom. */
  getViewCentre() {
    return { x: this.pos.x + this.offset.x, y: this.pos.y + this.offset.y };
  }
  getViewOffset() {
    this.view.x =
      this.pos.x - this.viewportWidth / (2 * this.zoom) + this.offset.x;
    this.view.y =
      this.pos.y - this.viewportHeight / (2 * this.zoom) + this.offset.y;
    return this.view;
  }
  /** The visible world rectangle over the full viewport; reused, not copied. */
  getViewRect() {
    const offset = this.getViewOffset();
    this.viewRect.x = offset.x;
    this.viewRect.y = offset.y;
    this.viewRect.width = this.viewportWidth / this.zoom;
    this.viewRect.height = this.viewportHeight / this.zoom;
    return this.viewRect;
  }
  worldToScreen(x: number, y: number) {
    const offset = this.getViewOffset();
    return { x: (x - offset.x) * this.zoom, y: (y - offset.y) * this.zoom };
  }
  screenToWorld(x: number, y: number) {
    const offset = this.getViewOffset();
    return { x: x / this.zoom + offset.x, y: y / this.zoom + offset.y };
  }
  applyTransform(ctx: CanvasRenderingContext2D) {
    const offset = this.getViewOffset();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-offset.x, -offset.y);
  }
  resetTransform(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
