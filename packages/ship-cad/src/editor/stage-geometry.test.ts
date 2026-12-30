import { describe, expect, it } from "vitest";
import { seedModel } from "../lib/body";
import { addCockpit } from "../lib/cockpit";
import { resolveFaces } from "../lib/model";
import { decodeModel } from "../lib/saved-model";
import { hitTestElement } from "../lib/selection-model";
import { stageGeometry } from "./stage-geometry";

describe("stage geometry", () => {
  it("excludes opaque artwork from bounds and hit testing", () => {
    const known = addCockpit(seedModel(), [], "visor");
    const [mesh, visor] = known.parts;
    const far = { x: 60, y: 60 };
    const future = { kind: "future", id: "hidden", cockpit: "aegis", ...far };
    const result = decodeModel(
      JSON.stringify({
        ...known,
        version: "2.5.2",
        parts: [mesh, future, visor],
      }),
    );
    if (result.kind !== "valid") throw Error(result.kind);
    const { model } = result;
    expect(stageGeometry(model, resolveFaces(model))).toEqual(
      stageGeometry(known, resolveFaces(known)),
    );
    expect(hitTestElement(model, far, "mesh", 1)).toBeNull();
    expect(hitTestElement(model, { x: 0, y: 0 }, "mesh", 1)).toEqual({
      kind: "mesh",
      id: "visor",
    });
  });
});
