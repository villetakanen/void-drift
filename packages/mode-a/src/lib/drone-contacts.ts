import { type CollisionBody, closestSurface } from "@void-drift/core";
import type { DroneFlight } from "./drone-flight";
import type { ContactShip } from "./flight-contacts";
import { DRONE_BODY } from "./schemas/drone-body";

/** Attach free drones to the shared contact world for this flight step. */
export function droneContacts(
  system: DroneFlight,
  _dt: number,
  ships: ContactShip[],
  bodies: CollisionBody[],
) {
  const attached = system.drones
    .filter((drone) => {
      if (drone.hull <= 0 || !drone.released) return false;
      if (!drone.contactReady) {
        const carrier = ships.find((ship) => ship.id === drone.carrierId);
        drone.contactReady =
          !carrier ||
          closestSurface(
            carrier.body.shape,
            carrier.body.start,
            drone.previousX,
            drone.previousY,
          ).distance > 3;
      }
      return drone.contactReady;
    })
    .map((drone) => {
      const body: CollisionBody = {
        id: `drone:${drone.id}`,
        kind: "transient",
        shape: { radius: 3 },
        start: {
          x: drone.previousX,
          y: drone.previousY,
          rotation: drone.rotation,
        },
        end: { x: drone.x, y: drone.y, rotation: drone.rotation },
        vx: drone.vx,
        vy: drone.vy,
        spin: drone.spin,
        mass: DRONE_BODY.mass,
        inertia: DRONE_BODY.inertia,
        maxSpin: (DRONE_BODY.maxTurn * Math.PI) / 180,
      };
      bodies.push(body);
      return { drone, body, terrain: false };
    });
  return {
    impact(
      a: CollisionBody,
      b: CollisionBody,
      time: number,
      _point: { x: number; y: number },
    ) {
      const entry = attached.find(({ body }) => body === a || body === b);
      if (!entry || entry.body.removed) return;
      const other = entry.body === a ? b : a;
      const carrier = ships.find(
        (ship) => ship.body === other && ship.id === entry.drone.carrierId,
      );
      if (
        carrier &&
        entry.drone.target === null &&
        entry.drone.destination === carrier.id
      ) {
        // Resolve recovery alongside fuse and terrain events in time order.
        entry.body.removed = true;
      } else if (other.id.startsWith("world:")) {
        // Preserve the solver event; moving terrain cannot be rechecked at its final pose.
        entry.drone.terrainContact = {
          time,
          x: entry.body.end.x,
          y: entry.body.end.y,
        };
        entry.terrain = true;
        entry.body.removed = true;
      }
    },
    finish() {
      for (const { drone, body, terrain } of attached) {
        if (terrain || body.removed || drone.hull <= 0) continue;
        drone.x = body.end.x;
        drone.y = body.end.y;
        drone.rotation = body.end.rotation;
        drone.vx = body.vx;
        drone.vy = body.vy;
        drone.spin = body.spin;
      }
    },
  };
}
