import {
  type CollisionBody,
  type GameObject,
  type Resources,
  SHIP_IMPACT_DAMAGE,
  SURVIVAL_CONFIG,
} from "@void-drift/core";

export type ContactShip = {
  body: CollisionBody;
  ship: GameObject;
  id: number;
  resources: Resources;
  capacity: number;
  damage: (amount: number) => void;
};

/** Apply flight consequences before the collision world computes the impulse. */
export function shipContactImpact(
  ships: readonly ContactShip[],
  a: CollisionBody,
  b: CollisionBody,
  practicePlayerId?: number,
  starContact?: (ship: ContactShip) => void,
  shipDamage?: (
    victim: ContactShip,
    other: ContactShip,
    amount: number,
  ) => void,
  damageAllowed = true,
) {
  const first = ships.find((entry) => entry.body === a);
  const second = ships.find((entry) => entry.body === b);
  if (first && second) {
    for (const ship of [first, second]) {
      if (damageAllowed && ship.id !== practicePlayerId) {
        const other = ship === first ? second : first;
        if (shipDamage) shipDamage(ship, other, SHIP_IMPACT_DAMAGE);
        else ship.damage(SHIP_IMPACT_DAMAGE);
      }
      if (ship.resources.hull <= 0) ship.body.removed = true;
    }
  } else {
    const ship = first ?? second;
    const other = first ? b : a;
    if (!ship) return;
    if (other.id === "world:star") starContact?.(ship);
    else if (
      other.id.startsWith("world:planet:") &&
      ship.id !== practicePlayerId
    )
      ship.damage(SURVIVAL_CONFIG.PLANET_COLLISION_DAMAGE);
    if (ship.resources.hull <= 0) ship.body.removed = true;
  }
}
