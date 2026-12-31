# Hexagon Box 112700 custom-size audit

Local product `hexagon-box`, regular six-sided `polygon`, checked from `82a95b9` on Farukh. The two entered sizes are the hexagon side and wall height. Width is derived from the regular hexagon. The [Pacdora project](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-hexagon-dieline-112700?id=74147764) is separate from 112730. The [recorded default-size comparison](polygon-112700-113010-20261221.md) has 18 selectable stocks and one repeated custom flute thickness at 120.6 × 161.6 mm Manufacture.

| Side × height (mm) | Stock | Reference cut sheet (mm) | Local cut sheet (mm) | Status |
| --- | --- | --- | --- | --- |
| 900 × 300 | White 300, 0.42 mm | 5443 × 3466.39, user reading | 5414 × 3446.19 | Mismatch |
| 450 × 161.6 | White 300, 0.42 mm | — | 2714 × 1748.95 | Local only |
| 120.6 × 480 | White 300, 0.42 mm | — | 737.60 × 926.27 | Local only |
| 95.5 × 620 | White 300, 0.42 mm | — | 587 × 979.32 | Local only |
| 120.6 × 161.6 | White 300, 0.42 mm | 737.60 × 608.07, archived editor | 737.60 × 608.07 | Verified against archive |
| 152.4 × 184.8 | White 300, 0.42 mm | — | 928.40 × 741.23 | Local only |

Outside the archived size, the regular hexagon uses the same paper fallback even on thick corrugated board. At these custom sizes it has two full walls and four trimmed by 0.5 mm, a 16 mm glue flap, a 15 mm tuck before its 0.75 mm setback, and dust flaps capped at 60 mm. For these inputs the overall span is `6L - 4 × 0.5 + 16` by `D + 2(√3L + 15 - 0.75)`. These formulas describe the local fallback. The reported 900 mm drawing's extents are consistent with 45 mm glue and 25 mm tuck with a 0.65 mm setback if the same wall spans apply. Its overall numbers cannot identify where the wall and flap allowances change, the outlines of the side pieces, or the enabled thickness ranges.

The local picker reported N, F, E, B and Custom Corrugated enabled in each of the six settings above. This is the inherited polygon stock policy. It does not establish Pacdora availability away from the archived Manufacture size. For each custom-size row the local Art 200 (0.20 mm), White 350 (0.50 mm) and B-flute (3 mm) cut extents were identical to the White 300 result above. The archived default produces distinct measurements as expected.

| Stock at 120.6 × 161.6 mm | Archived reference cut sheet (mm) | Local cut sheet (mm) |
| --- | --- | --- |
| Art 200, 0.20 mm | 737.60 × 608.77 | 737.60 × 608.77 |
| White 350, 0.50 mm | 737.60 × 607.87 | 737.60 × 607.87 |
| B-flute, 3 mm | 735.60 × 603.37 | 735.60 × 603.37 |

For 112700 at the archived size, a switch to equivalent inch inputs now retains the measured panel, knife, crease and bleed geometry. The regression covers the editor's rounded inch representation, including custom corrugated and different paper calipers. A genuinely different entered side still follows the custom-size calculation.

Browser discovery timed out and the supplied live Pacdora project did not load in web search. The six-size material matrix, custom thickness bounds, alternate size modes, extended size sweep and custom-size layer comparison remain open. Measure the visible material menu, sheet and per-panel coordinates at the listed custom sizes before changing any flap thresholds or stock limits.
