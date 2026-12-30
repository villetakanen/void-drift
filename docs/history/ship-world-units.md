# Ship geometry verification for [#126](https://github.com/villetakanen/void-drift/issues/126)

The reference is the source of release `v0.8.5` (`631f0ce0`). The comparison
used the release and working tree in separate bundles on the same machine.
The [fleet regression test](../../packages/mode-a/src/lib/fleet-world-units.test.ts)
retains the measured hull spans, contact radii and starter steering values.

## Geometry and motion

All nine hulls and 52 mounts matched within an absolute tolerance of
`1e-10`. The Wasp measured 32.175 WU along the hull and 23.4 WU across it
in both builds. Its two weapons sat at (0.975, ±7.8) WU and the engine
nozzle sat at (−18.525, 0) WU.

For each player starter, replace one fitting at a time with each part the
loadout schema accepts. Include the unchanged starters and hostile A/H-K.
This produced 366 distinct loadouts. Apply 120 powered engine steps of
1/60 s from rest at 0.3 radians, with 40 steps each of left, both and right
thrust. Final velocity, heading, angular velocity, stats, collision radius,
weapon poses and plume emitters matched within the same tolerance.

## Canvas comparison

Chrome drew the nine starter and hostile builds and 12 additional fitting
examples covering all 15 part IDs. Both renderers used a transparent 800 × 480
canvas, centre (400, 240), zero rotation and the same pixels per world unit.
Compare the RGBA buffers at each zoom. Coverage counts pixels with nonzero
alpha. The last column measures the largest absolute channel difference on
a 0–255 scale.

| Zoom | Covered pixels per build set | Coverage differences | Pixels with any RGBA difference | Max channel difference |
| --- | ---: | ---: | ---: | ---: |
| 1× | 12,933 | 0 | 1 | 1 |
| 2× | 48,947 | 0 | 0 | 0 |
| 4× | 191,205 | 0 | 98 | 2 |
| 8× | 755,474 | 0 | 880 | 2 |

The nine standard builds were pixel-identical at 1× and 2×. These results
cover the ship renderer. They do not measure complete game screenshots.

## Saved geometry and audit

The [SVG master tests](../../packages/ship-cad/src/lib/svg-master.test.ts)
repeat metadata import, save, reopen and export three times with a cockpit
and mirrored stabilizers. Each export matches the original SVG exactly.

Only pre-2.0 model migration and recognised legacy SVG registration convert
old coordinates. Current documents, hulls, fittings and mount callbacks use
world units. Other occurrences of 0.65 include authored distances such as
the stabilizer outlet depth, dimensionless curve reaches, sky parallax and
effect opacity. Camera projection is unchanged.
