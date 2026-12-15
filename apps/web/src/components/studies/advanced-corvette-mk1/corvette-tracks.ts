import { Vec2 } from "@void-drift/core";
import {
  defaultLoadout,
  flightChassis,
  LoadoutSchema,
  PARTS,
  STABILIZER_ENERGY,
} from "@void-drift/mode-a";
import {
  type BurnId,
  calculate,
  DT,
  EnergyAnalysis,
  energyTraces,
  inputAt,
  type Sample,
  TOTAL_TICKS,
  TRACK_COLORS,
  type Track,
  traces,
} from "../../../lib/instrument";
import { corvetteStepper } from "./corvette-flight";

/** Production references followed by the two study fittings. No collection or power feedback. */
export function corvetteTracks(
  burn: BurnId,
  bareMass: number,
  stabilizerPairs: number,
): Track[] {
  // Validate before calculating even the independent reference tracks.
  const light = corvetteStepper({
    engines: ["ion", "ion"],
    bareMass,
    stabilizerPairs,
  });
  const heavy = corvetteStepper({
    engines: ["heavy-ion", "heavy-ion"],
    bareMass,
    stabilizerPairs,
  });
  const energy = EnergyAnalysis.parse({ fields: [] });
  const fighters: Track[] = [false, true].map((aft, i) => {
    const loadout = LoadoutSchema.parse({
      ...defaultLoadout("fighter-mk2"),
      aft: aft ? ["ion", "ion"] : [null, null],
      linkedEngines: false,
    });
    const label = aft ? "Fighter · side + aft" : "Fighter · side";
    const vehicle = { label, loadout };
    const samples = calculate(vehicle, burn);
    return {
      label,
      color: TRACK_COLORS[i],
      samples,
      traces: {
        ...traces(samples),
        ...energyTraces(samples, vehicle, burn, energy),
      },
    };
  });
  const life = flightChassis(defaultLoadout("fighter-mk2")).lifeSupportDrain;
  const candidates = [light, heavy].map((model, i): Track => {
    const ship = {
      pos: new Vec2(0, 0),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 16,
    };
    const samples: Sample[] = [];
    const consumption: number[] = [];
    const record = () =>
      samples.push({
        x: ship.pos.x,
        y: ship.pos.y,
        vx: ship.vel.x,
        vy: ship.vel.y,
        heading: (ship.rotation * 180) / Math.PI,
        spin: (model.spin * 180) / Math.PI,
      });
    record();
    for (let tick = 0; tick < TOTAL_TICKS; tick++) {
      const input = inputAt(burn, tick);
      let duty = 0;
      model.step(ship, input, (stabilizerDuty) => {
        duty += stabilizerDuty / 4;
        ship.pos.x += (ship.vel.x * DT) / 4;
        ship.pos.y += (ship.vel.y * DT) / 4;
      });
      const engines =
        2 *
        (Number(input.left) + Number(input.right)) *
        PARTS[i === 0 ? "ion" : "heavy-ion"].draw;
      consumption.push(
        life +
          engines +
          duty * stabilizerPairs * STABILIZER_ENERGY * PARTS.ion.draw,
      );
      record();
    }
    // Shared energy convention: sample zero reports the first command; the
    // remaining samples describe the preceding tick and integrate from zero.
    consumption.unshift(consumption[0]);
    const collection = samples.map(() => 0);
    const netPower = consumption.map((draw) => -draw);
    let total = 0;
    const batteryChange = netPower.map((net, tick) => {
      if (tick) total += net * DT;
      return total;
    });
    return {
      label: i === 0 ? "Corvette · Light" : "Corvette · Heavy",
      color: TRACK_COLORS[i + 2],
      samples,
      traces: {
        ...traces(samples),
        collection,
        consumption,
        netPower,
        batteryChange,
      },
    };
  });
  return [...fighters, ...candidates];
}
