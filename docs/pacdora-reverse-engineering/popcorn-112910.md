# Popcorn Box 112910

The [112910 editor](https://www.pacdora.com/dielines-detail/popcorn-box-dieline-112910)
was measured on 2026-12-21 against baseline `448676c` for `popcorn-box`.
In Manufacture mode the editor showed a 64 × 64 mm base and 106 mm wall.
The opening was 77 × 77 mm and the snap bottom and glue flap used the
default settings. White 350 was selected at first load. No paid exports
were used.

The named grades below were selected individually. The visible blue and red
SVG layers were read after the drawing regenerated. The green path offset
was read from its translation. Calipers came from the displayed controls
and were cross-checked against the front relief. All dimensions are in mm.
The original landmark readings live in `popcorn112910.test.ts`. A second
pass recorded the [full SVG contours](../../resources/js/lib/dieline/reference/popcorn-112910-editor.json)
for all 18 selections at the same inputs. The stock key identifies the
selection. Each row stores the combined outline, nine separate face paths,
eight scores, the green contour, its translation and the earlier sheet
extrema. Each circular arc has equal radii, so its axis rotation can be
normalized to zero without changing its shape.

| Stock | Caliper | Height | Bleed width |
| --- | ---: | ---: | ---: |
| art-200g | 0.20 | 170.916231 | 3 |
| kraft-190g | 0.26 | 170.901679 | 3 |
| white-210g | 0.27 | 170.899254 | 3 |
| art-350g | 0.32 | 170.887127 | 3 |
| kraft-250g | 0.33 | 170.884702 | 3 |
| white-250g | 0.35 | 170.879851 | 3 |
| white-300g | 0.42 | 170.862874 | 3 |
| kraft-350g | 0.46 | 170.853172 | 3 |
| white-350g | 0.50 | 170.843471 | 3 |
| white-400g | 0.55 | 170.776774 | 3 |
| corrugated-n | 1 | 170.722204 | 5 |
| corrugated-f | 1.2 | 170.697951 | 5 |
| corrugated-e | 1.5 | 170.661571 | 5 |
| corrugated-b | 3 | 170.358405 | 5 |

The custom corrugated selection at 1.5 mm yielded identical rendered
layers to corrugated-e. Each of white-custom, kraft-custom and art-custom
at 0.50 mm matched the cut and scores of white-350g. Art required increasing
the input to its displayed upper limit. The second pass captured custom
paper directly from a paper selection and confirmed 3 mm margins. On
changing from corrugated back to custom paper the editor previously
retained a 5 mm offset. The app uses the 3 mm paper setting by default.
Bleed after switching in that order remains a known difference.

## Normalization and scope

The left and right cut extrema were x = 0.408877 and 319.903509 in the
editor, a width of 319.494632. The upper wall edge is y = 0. The lower
extent lies on the right 5 mm tongue arc rotated through 14.036106°.
Its y maximum exceeds the end tangent by 5 × (1 − cos(14.036106°)).
The eight straight scores stayed fixed. The relief, tongue and side tabs
changed independently. For F, E and B the side tab span decreased from
16 to 15 mm. There were no through holes or separate slots.

At the measured size, each caliper agrees with both axes of the angled
front relief. The generator computes the cut and creases from the wall
and flap dimensions. Fresh catalogue designs at a measured caliper use
the translated green contour for the default margin and export it as a
DXF layer. Manual margin changes leave cuts and scores intact. Structural
overrides and older designs without the marker keep their previous
geometry. The local sheet writer rounds to 0.001 mm. Tests compare the
extrema, notch, side cut landmarks, glue and tongue to that precision,
with 0.002 mm allowed for score endpoints after merging. The 32-segment
quarter rounds have at most 0.00181 mm chord deviation before rounding.

## Checks

Run `node_modules/.bin/vitest run --maxWorkers=1 popcorn112910Editor.test.ts popcorn112910.test.ts popcornPacdora.test.ts`.

An independent parser samples the SVG within 0.0005 mm and writes reference
DXF layers. The bidirectional sampled comparison uses a 0.02 mm limit for
curve sampling and coordinate precision. The maximum differences over
all stocks were 0.002477 mm on cut, 0.000744 mm on crease and 0.001787 mm
on bleed.

The nine face outlines were checked against the bounds and area of the
twelve local pieces. Two side tabs and a tongue move separately in the
preview and share their parent flaps without additional score lines.
The 101-step local sweep reported no panel crossings. At closure the back
meets the glue seam, the rim remains open at 77 × 77 mm and the flaps sit
level at the 64 × 64 mm foot. Matched-camera 3D appearance, alternate
calipers and other dimensions remain unverified.
