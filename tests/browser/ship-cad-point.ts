import type { Locator } from "@playwright/test";

// Convert model coordinates through the rendered SVG, including Fit, pan and zoom.
export const stagePoint = async (stage: Locator, x: number, y: number) => {
  return stage.evaluate(
    (element, point) => {
      const svg = element.querySelector("svg");
      const matrix = svg?.getScreenCTM();
      if (!svg || !matrix) throw new Error("Stage SVG has no screen transform");
      const screen = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      const bounds = element.getBoundingClientRect();
      return { x: screen.x - bounds.left, y: screen.y - bounds.top };
    },
    { x, y },
  );
};
