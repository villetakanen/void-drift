import { describe, expect, it } from "vitest";
import { Simulation, stockSettings } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };

describe("current stock flight contacts", () => {
  it("ends a stock Survival run on star contact", () => {
    const sim = new Simulation({
      ...stockSettings(),
      mode: "survival",
      encounters: false,
    });
    sim.planets.length = 0;
    sim.start();
    sim.ship.pos.set(sim.star.pos.x + sim.star.radius, sim.star.pos.y);
    sim.ship.vel.set(-100, 0);
    sim.step(idle);
    expect(sim.ship.collisionShape).toBeDefined();
    expect(sim.state.status).toBe("GAME_OVER");
    expect(sim.state.deathCause).toBe("STAR");
  });

  it("prioritizes an initial star overlap over zero hull without closing velocity", () => {
    const sim = new Simulation({
      ...stockSettings(),
      mode: "survival",
      encounters: false,
    });
    sim.planets.length = 0;
    sim.start();
    sim.ship.pos.set(sim.star.pos.x, sim.star.pos.y);
    sim.ship.vel.set(0, 0);
    sim.state.resources.hull = 0;
    sim.step(idle);
    expect(sim.state.deathCause).toBe("STAR");
  });

  it("protects a stock Practice ship at the star", () => {
    const sim = new Simulation({ ...stockSettings(), mode: "practice" });
    sim.planets.length = 0;
    sim.start();
    sim.ship.pos.set(sim.star.pos.x + sim.star.radius, sim.star.pos.y);
    sim.ship.vel.set(-100, 0);
    sim.step(idle);
    expect(sim.state.status).toBe("PLAYING");
    expect(sim.state.resources.hull).toBe(100);
  });
});
