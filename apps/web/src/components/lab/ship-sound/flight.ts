import {
  buildMounts,
  PARTS,
  Simulation,
  stockSettings,
} from "@void-drift/mode-a";
import { type BurnId, inputAt } from "../../../lib/instrument/burns";
import { getFitting } from "./fittings";

export type Device = {
  id: string;
  part: string;
  output: number;
  charge: number;
  ignited: boolean;
};
const normalized = (n: number | undefined) => Math.max(0, Math.min(1, n ?? 0));

/** A fresh production simulation and its physical outlet identities. */
export class BenchRun {
  readonly sim: Simulation;
  readonly engines;
  tick = 0;
  constructor(fitting: string) {
    const loadout = getFitting(fitting).loadout;
    this.engines = buildMounts(loadout).filter(
      (mount) => mount.part && PARTS[mount.part].category === "E",
    );
    // Practice replenishes power, so long auditions do not end at power exhaustion.
    this.sim = new Simulation({
      ...stockSettings(loadout.chassis),
      loadout,
      mode: "practice",
      encounters: false,
      experimental: "On",
    });
    if (this.sim.salvage) this.sim.salvage.nextPass = Infinity;
    // Isolate propulsion from celestial collisions and gravity in the audition arena.
    this.sim.star.pos.set(100000, 100000);
    this.sim.planets.length = 0;
    this.sim.start();
  }
  step(burn: BurnId, manual: boolean | null): Device[] {
    const input =
      manual === null
        ? inputAt(burn, this.tick)
        : { left: manual, right: manual };
    this.sim.step({
      leftThruster: input.left,
      rightThruster: input.right,
      fire: false,
    });
    this.tick++;
    const ignitions = new Set(
      this.sim.fissionIgnitions.map((event) => event.mountKey),
    );
    return this.sim.emitters.map((emitter, index) => {
      const engine = this.engines[index];
      return {
        id: engine
          ? `engine:${engine.key}`
          : `stabilizer:${index - this.engines.length}`,
        part: engine?.part ?? "stabilizers",
        output: normalized(emitter.output),
        charge: normalized(emitter.charge),
        ignited: !!engine && ignitions.has(engine.key),
      };
    });
  }
}
