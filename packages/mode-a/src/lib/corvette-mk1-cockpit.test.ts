import { CORVETTE_MK1_DRAWING } from "@void-drift/core";
import { expect, it, vi } from "vitest";
import { drawCockpitMaterial } from "./cockpit-material";

it("places the Mk.2 visor at the Corvette Mk.1 cockpit", () => {
  const translate = vi.fn();
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_target, key) {
      if (key === "translate") return translate;
      if (key === "createLinearGradient") return () => ({ addColorStop() {} });
      if (key === "globalAlpha") return 1;
      return () => {};
    },
    set() {
      return true;
    },
  });
  drawCockpitMaterial(ctx, "corvette-mk1");
  expect(translate).toHaveBeenCalledWith(
    CORVETTE_MK1_DRAWING.cockpit.x,
    CORVETTE_MK1_DRAWING.cockpit.y,
  );
});
