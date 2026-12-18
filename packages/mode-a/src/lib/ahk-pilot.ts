import {
  antipodalWrap,
  CURRENT_ARENA_RADIUS,
  type GameObject,
  getPlanetInfluenceRadius,
  type Planet,
  planetPull,
  type Star,
  starPull,
  updatePlanetOrbit,
} from "@void-drift/core";
import type { AhkObjective } from "./ahk-objective";
import { chooseEnemyAction } from "./enemy-ai";
import {
  ASSEMBLED_ION_DEFAULTS,
  type AssembledIonSettings,
} from "./schemas/ion";
import type { FlightLoadout } from "./schemas/loadout";
import { DRONE_LAUNCHER, POINT_DEFENCE } from "./schemas/salvage";
import {
  applyScoutTableImpulse,
  interpolateScoutEntry,
  SCOUT_PREDICTOR_COMMANDS,
  SCOUT_PREDICTOR_STEP,
  scoutFlightProfile,
} from "./scout-predictor";

export interface AhkPilotState {
  ship: GameObject;
  loadout: FlightLoadout;
  resources: { power: number };
  angularMotion: { velocity: number };
  objective: AhkObjective;
}

const SEQUENCES = [
  [0, 0],
  [0, 3],
  [1, 0],
  [1, 1],
  [1, 3],
  [2, 0],
  [2, 2],
  [2, 3],
  [3, 0],
  [3, 3],
] as const;
const STEPS = 12;
const STANDOFF_INNER = Math.floor(POINT_DEFENCE.reach) + 1;
const STANDOFF_MIDPOINT = (STANDOFF_INNER + DRONE_LAUNCHER.range) / 2;

function clearance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
) {
  const dx = bx - ax,
    dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length
    ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length))
    : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) - radius;
}

/** Predict bounded, precomputed flight alternatives without changing the encounter. */
export function planAhk(
  actor: AhkPilotState,
  target: GameObject,
  star: Star,
  planets: Planet[],
  ion: AssembledIonSettings = ASSEMBLED_ION_DEFAULTS,
  arenaRadius = CURRENT_ARENA_RADIUS,
) {
  const dt = SCOUT_PREDICTOR_STEP;
  const horizonSeconds = STEPS * dt;
  // A depleted carrier cannot power steering, and must never wrap back into play.
  if (actor.objective === "depart" || actor.resources.power <= 0)
    return {
      command: SCOUT_PREDICTOR_COMMANDS[0],
      horizonSeconds,
      candidateCount: 1,
      score: 0,
      path: [{ x: actor.ship.pos.x, y: actor.ship.pos.y }],
    };
  const profile = scoutFlightProfile(actor.loadout, ion);
  const { stats } = profile;
  const ephemeris = [planets];
  for (let step = 0; step < STEPS; step++)
    ephemeris.push(
      ephemeris[step].map((planet) => {
        const next = { ...planet, pos: planet.pos.clone() };
        updatePlanetOrbit(next, dt);
        return next;
      }),
    );
  const retreat = actor.objective !== "attack";
  return chooseEnemyAction(SEQUENCES, ([first, second]) => {
    const ship = {
      ...actor.ship,
      pos: actor.ship.pos.clone(),
      vel: actor.ship.vel.clone(),
    };
    let spin = actor.angularMotion.velocity,
      power = actor.resources.power,
      minClearance = Infinity,
      wellTime = 0,
      attackDistance = 0,
      departed = false;
    const path = [{ x: ship.pos.x, y: ship.pos.y }];
    for (let step = 0; step < STEPS; step++) {
      const x = ship.pos.x,
        y = ship.pos.y;
      const inWell = ephemeris[step].some(
        (p) =>
          Math.hypot(x - p.pos.x, y - p.pos.y) < getPlanetInfluenceRadius(p),
      );
      if (inWell && !departed) wellTime += dt;
      const available = departed
        ? 0
        : Math.max(
            0,
            Math.min(
              stats.capacity,
              power +
                ((inWell ? stats.gravityGeneration : 0) -
                  stats.lifeSupportDrain) *
                  dt,
            ),
          );
      const entry = interpolateScoutEntry(
        profile,
        departed || available <= 0 ? 0 : step < 3 ? first : second,
        spin,
      );
      const cost = Math.max(0, -entry.energy),
        spent = Math.min(cost, available);
      const fraction = cost ? spent / cost : 1;
      power = available - spent;
      if (power <= 0) departed = true;
      applyScoutTableImpulse(
        ship,
        entry.dx * fraction,
        entry.dy * fraction,
        profile.speedLimit,
      );
      ship.rotation += entry.heading * fraction + spin * dt * (1 - fraction);
      spin += (entry.spin - spin) * fraction;
      const gravity = starPull(ship.pos, star, "inverse-square");
      for (const planet of ephemeris[step]) {
        const pull = planetPull(ship.pos, ship.radius, planet);
        gravity.x += pull.x;
        gravity.y += pull.y;
      }
      const endX = x + (ship.vel.x + (gravity.x * dt) / 2) * dt;
      const endY = y + (ship.vel.y + (gravity.y * dt) / 2) * dt;
      ship.vel.x += gravity.x * dt;
      ship.vel.y += gravity.y * dt;
      minClearance = Math.min(
        minClearance,
        clearance(
          x - star.pos.x,
          y - star.pos.y,
          endX - star.pos.x,
          endY - star.pos.y,
          Math.max(star.radius, star.damageField?.reach ?? 0) + ship.radius,
        ),
      );
      for (const [i, planet] of ephemeris[step + 1].entries()) {
        const before = ephemeris[step][i];
        minClearance = Math.min(
          minClearance,
          clearance(
            x - before.pos.x,
            y - before.pos.y,
            endX - planet.pos.x,
            endY - planet.pos.y,
            planet.radius + ship.radius,
          ),
        );
      }
      const wrapped = departed
        ? null
        : antipodalWrap(endX, endY, 960, 540, arenaRadius);
      ship.pos.set(wrapped?.x ?? endX, wrapped?.y ?? endY);
      if (!retreat) {
        const elapsed = (step + 1) * dt;
        const distance = Math.hypot(
          target.pos.x + target.vel.x * elapsed - ship.pos.x,
          target.pos.y + target.vel.y * elapsed - ship.pos.y,
        );
        attackDistance += Math.abs(distance - STANDOFF_MIDPOINT) / STEPS;
      }
      if (step % 2 === 1) path.push({ x: ship.pos.x, y: ship.pos.y });
    }
    let goal: number;
    if (retreat) {
      goal = planets.length
        ? Math.min(
            ...ephemeris[STEPS].map((planet) => {
              const distance = Math.hypot(
                ship.pos.x - planet.pos.x,
                ship.pos.y - planet.pos.y,
              );
              const reach = getPlanetInfluenceRadius(planet);
              const desired = Math.max(
                planet.radius + ship.radius + 45,
                reach * 0.7,
              );
              // Aim at the moving well, allowing for existing velocity. Only
              // reward heading while outside it: once charging, conserve power.
              const dx = planet.pos.x - ship.pos.x - ship.vel.x;
              const dy = planet.pos.y - ship.pos.y - ship.vel.y;
              const angle = Math.atan2(dy, dx) - ship.rotation;
              const heading = Math.abs(
                Math.atan2(Math.sin(angle), Math.cos(angle)),
              );
              return (
                Math.abs(distance - desired) +
                (distance > reach ? heading * 150 : 0)
              );
            }),
          )
        : 0;
      goal +=
        (actor.resources.power - power) * 3 -
        wellTime * 35 +
        ship.vel.mag() * 0.15;
    } else {
      const dx = target.pos.x + target.vel.x * horizonSeconds - ship.pos.x;
      const dy = target.pos.y + target.vel.y * horizonSeconds - ship.pos.y;
      const distance = Math.hypot(dx, dy);
      const radialSpeed = distance
        ? ((target.vel.x - ship.vel.x) * dx +
            (target.vel.y - ship.vel.y) * dy) /
          distance
        : 0;
      // When too close, value turning outward even before thrust can change
      // the range; otherwise a short horizon can prefer coasting indefinitely.
      const targetClosing = target.vel.x * dx + target.vel.y * dy < 0;
      let turnOut = 0;
      if (targetClosing || distance < STANDOFF_INNER) {
        const outwardAngle = Math.atan2(-dy, -dx) - ship.rotation;
        turnOut = Math.abs(
          Math.atan2(Math.sin(outwardAngle), Math.cos(outwardAngle)),
        );
      }
      // Let range error call for a modest closing or opening speed, while
      // braking radial motion as the carrier approaches the midpoint.
      const desiredRadialSpeed = Math.max(
        -100,
        Math.min(100, (STANDOFF_MIDPOINT - distance) * 0.15),
      );
      goal =
        attackDistance +
        Math.abs(distance - STANDOFF_MIDPOINT) +
        turnOut *
          Math.max(0, Math.min(1, (STANDOFF_MIDPOINT - distance) / 50)) *
          40 +
        Math.abs(radialSpeed - desiredRadialSpeed) * 1.5 +
        (actor.resources.power - power) * 0.4;
    }
    return {
      command: SCOUT_PREDICTOR_COMMANDS[first],
      horizonSeconds,
      candidateCount: SEQUENCES.length,
      score:
        goal +
        Math.max(0, 55 - minClearance) * 12 +
        (minClearance <= 0 ? 1_000_000 : 0) +
        Number(first !== second) * 2 +
        (departed ? 1_000_000 : 0),
      path,
    };
  });
}
