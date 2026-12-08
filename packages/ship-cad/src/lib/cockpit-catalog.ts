import {
  AEGIS_VISOR_OUTLINE,
  AEGIS_VISOR_SVG,
} from "@void-drift/core/ships/aegis-visor";
import { createCockpitCatalog } from "@void-drift/design-system/cockpits";

export const { COCKPITS, COCKPIT_LIST, getCockpit, toCockpitSvgStamp } =
  createCockpitCatalog({
    svg: AEGIS_VISOR_SVG,
    outline: AEGIS_VISOR_OUTLINE,
  });
