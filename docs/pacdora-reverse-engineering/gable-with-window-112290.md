# Gable Box with Window — Pacdora 112290

The local `gable-box` catalogue entry corresponds to [Pacdora 112290](https://www.pacdora.com/dielines-detail/gable-box-with-window-dieline-112290). The implementation starts from commit `448676c`.

## White 350 at 0.5 mm, 22 December 2026

The initial [public editor measurement](../../resources/js/lib/dieline/reference/gable-112290-editor.json)
records the 350 g white paperboard selection at 300 × 150 × 180 mm Manufacture dimensions.
The default window, snap-lock bottom and handle were unchanged. The visible text labels in the drawing are
ordered length, height and width. The actual crease lengths confirm the order. The stock label and
catalogue identify the 0.5 mm board. The 3 mm bleed comes from the bleed path's translation on both axes.
The second source is the [archived DXF](../../resources/js/fixtures/dielines/gable-with-window-112290-300x150x180-white-350g-0.5mm-reference.dxf).
The two sources agree within 0.0005 mm on all three sampled layers.

The previous local file had up to 8.6591 mm of cut deviation and 0.2334 mm of crease deviation.
Its DXF lacked a bleed layer. The [measured profile](../../resources/js/lib/dieline/styles/gable112290Editor.ts)
rebuilds the cut from the 15 visible faces, 16 scores and three punched openings. The two open
handle notches meet the roof cuts, forming 100 × 38 mm grip openings. The two 3 mm slide slots,
240 × 120 mm front window, 0.4 mm bottom score insets and 0.2 mm wall gaps use the measured geometry.
The knife spans 944.5 × 446.6025403784 mm. Its 446.60 mm height label is only for display.

The [regression](../../resources/js/lib/dieline/gable112290Editor.test.ts) compares the exported DXF in both directions against both sources
using a 0.02 mm sampling tolerance. Across both references the maximum sampled differences, rounded up,
were 0.002648 mm for the cut, 0.000460 mm for creases and 0.001572 mm for bleed. The test
independently parses the editor SVG and checks each of the six closed outlines.
Unmarked saved drawings and changed sizes retain the previous generator.

The local fold check compares both grip openings at closure and tests for centre-plane crossings at
501 positions. It uses a 0.002 mm plane tolerance and 0.01 mm inside margin. A successful check
does not establish physical fit, artwork, lighting, motion timing or matching Pacdora camera views.

## Other stock choices on 22 December 2026

The signed-in 112290 editor supplied the other [20 normalized drawings](../../resources/js/lib/dieline/reference/gable-112290-editor-grades.json)
at the original 300 × 150 × 180 mm Manufacture dimensions, with the window,
handle and snap-lock bottom unchanged. Stock and thickness were recorded
at each selection. Each SVG included 15 visible faces, six closed knife
contours, 16 scores and one bleed outline. The 446.60 mm display label
represents a 446.602540378 mm knife height. Coordinates retain nine decimal places.

The original Art 350 and Kraft 250 drawings matched the overall size but
had up to 8.587 mm cut error and lacked an exported bleed layer. White 400
was 0.5 mm too narrow. The recorded drawing has a 149.5 mm free side wall
at 0.55 mm and a tongue shoulder at x = 719.725 mm.

| Stock | Caliper (mm) | Width (mm) | Slide slot (mm) | Bottom radius (mm) | Relief (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| White 210 / 250 / 300 / 350 / 400 | 0.27 / 0.35 / 0.42 / 0.50 / 0.55 | 944.5 | 3 | 0.5 | 0.3 | 3 |
| Kraft 190 / 250 / 350 | 0.26 / 0.33 / 0.46 | 944.5 | 3 | 0.5 | 0.3 | 3 |
| Art 200 / 350 | 0.20 / 0.32 | 944.5 | 3 | 0.5 | 0.3 | 3 |
| Custom White and custom Kraft | 0.50 | 944.5 | 3 | 0.5 | 0.3 | 3 |
| Custom Art | 0.20 | 944.5 | 3 | 0.5 | 0.3 | 3 |
| N and F | 1.00 / 1.20 | 944 | 3 | 0.5 | 0.3 | 5 |
| E and custom corrugated | 1.50 | 944 | 3 | 1 | 0.7 | 5 |
| B | 3 | 944 | 6 | 2 | 1.3 | 5 |
| C and BE | 4 | 944 | 8 | 2.5 | 1.7 | 5 |
| A | 5 | 943 | 10 | 3 | 2 | 5 |

The slide slot width comes from the two straight sides. Radius and relief
come from the first arc of the side bottom flap and its vertical drop from
the score. These measurements also drive the editor details and slot arrow.

All 21 stock choices passed the 2D comparison. The [stock regression](../../resources/js/lib/dieline/gable112290Grades.test.ts)
checks the selected material through the editor store and compares the
generated DXF in both directions against separately sampled SVG paths.
At the 0.02 mm threshold the largest errors, including the archived
White 350 comparison, were 0.002793 mm cut, 0.000460 mm score and
0.001668 mm bleed.

## Earlier measurements of wall positions

On this box Pacdora's dieline is almost independent of the board: the wall panels, roof, handle and
overall height are identical from 0.3 mm to 4 mm. Two small things move with the board. The wall
split (glue flap and free side wall) is reproduced across the table. The
later full stock checks above supersede these partial measurements.

## Measured (300 × 150 × 180 mm, Manufacture dimensions)

Read from the on-screen dieline SVG (creases and cut bounding box, mm), 4 s after each change.
Left to right Pacdora has: glue flap 45, wall 300, wall 150, wall 300 (window), free side wall.

| t (mm) | stock | overall W × H | free side wall | bottom crease inset | wall crease bottom gap |
|---|---|---|---|---|---|
| 0.3 | custom kraft | 944.5 × 446.6 | 149.5 | 0.4 | 0.2 |
| 0.5 | 350 g white paperboard, custom kraft | 944.5 × 446.6 | 149.5 | 0.4 | 0.2 |
| 0.6 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 0.7 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 0.8 | custom kraft | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.0 | N-flute | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.2 | corrugated (second flute in the list) | 944 × 446.6 | 149 | 0.4 | 0.2 |
| 1.5 | corrugated | 944 × 446.6 | 149 | 0.71 | 0.3 |
| 3.0 | corrugated | 944 × 446.6 | 149 | 1.52 | 0.7 |
| 4.0 | C-flute | 944 × 446.6 | 149 | 1.83 | 0.8 |

"Bottom crease inset" is how far each bottom-flap crease stops short of the wall crease on both
sides; "wall crease bottom gap" is how far the vertical wall creases stop above the bottom crease.
Both describe the corner relief notch, which grows with the board.

Wall creases at x = 45 / 345 / 495 / 795, top crease y = 161.6, bottom crease y = 341.6, handle
crease y = 75, window 240 × 120 at every thickness.

This earlier session showed white paperboard, kraft paperboard, art paper and N through C.
The 22 December editor also allowed selections of A and BE.

## Earlier generator and saved drawings

- Overall 944.5 × 446.6 at 0.5 mm, walls 300 / 150 / 300 × 180, window 240 × 120: same as Pacdora.
- The wall split now matches Pacdora (`generateGable` in `styles/handle.ts`, 2026-12-20): glue flap
  45 mm (= W·0.3 at the reference W = 150) and free side wall W − 0.5 for board ≤ 0.5 mm / W − 1 for
  ≥ 0.6 mm. The wall creases sit at 45 / 345 / 495 / 795 from the glue-flap edge, exactly Pacdora's,
  and the free side wall's roof-gable flap and bottom flap are trimmed to the same width so nothing
  overhangs it (one affine x-squish about the side-2 hinge, gated to the plain gable).
- Overall width is now 944.5 at ≤ 0.5 mm and 944 from 0.6 mm, matching Pacdora. (Previously it was
  stuck at 944.5 with glue flap 44.5 / free side wall 150, so every wall crease was 0.5 mm off.)
- The bottom is the shared snap-lock `bottomPanels`, which already takes the thickness; its corner
  relief was not compared with Pacdora's inset values above.

## Implemented and verified (2026-12-20)

- The 45 mm glue flap and the free side wall W − 0.5 (≤ 0.5 mm) / W − 1 (≥ 0.6 mm), with the wall
  creases at 45 / 345 / 495 / 795 and the overall width 944.5 (≤ 0.5 mm) / 944 (≥ 0.6 mm). Covered by
  `gableWindow112290.test.ts` ("splits the walls exactly as Pacdora").

## Generic generator away from the recorded size (30 December 2026)

The measured drawings above still apply only at 300 × 150 × 180 mm. Away from that size the
plain gable generator used to take over with a different wall split (glue 44.5, free side wall
untrimmed), a closed rounded grip hole, a width-scaled slide slot, the shared snap-lock bottom
shape, 3 mm bleed on every board (a bleed edit was dropped), and Flap Details frozen at the
recorded values. The generic path for gable + window + snap-lock now carries the recorded rules
to every size: glue `min(45, 0.3W)`, free side trim 0.5 / 1 / 2 mm by board (paper / N–BE / A),
recorded handle ear and open grip notch, slide slot `max(3, 2t)` with its top 25 mm below the
gable peak, recorded snap-lock bottom shape (MR 8 step, tongue `L-W-0.5`, notch clearing it by
MR a side, BR/RY board tiers), bleed 3 mm paper / 5 mm corrugated with edits honoured, and Flap
Details following the current dimensions and board. At the recorded size the generic net now
reproduces the measured overall 944.5 × 446.603 mm, slot, grip and tongue; the measured sheet
still overrides it there. Covered by `gable112290Generic.test.ts` (not yet run on the PC).

## Remaining evidence

- Only 300 × 150 × 180 mm was measured on Pacdora. The generic rules above are extrapolations of
  that one size plus the grade table: caps/tiers (glue cap, handle `W/2`, grip `L/3`, snap tab
  `0.2W`, roof inset, window 0.8L × 2D/3, slot top/foot, BR/RY steps, bleed boundary at custom
  0.8 mm) need a Pacdora range sweep (~20 sizes, second board, custom thickness steps, greyed
  grades at changed sizes, size limits) before this box can be called done. Visual 3D review at
  changed sizes also remains unverified.
