const developmentSites = [
  { href: "/lab/ds", label: "DS" },
  { href: "/lab", label: "lab" },
  { href: "/lab/studies", label: "studies" },
  { href: "/lab/ship-cad", label: "ShipCAD" },
] as const;

export function developmentSiteLinks(
  currentSite: (typeof developmentSites)[number]["href"],
) {
  return developmentSites.filter(({ href }) => href !== currentSite);
}
