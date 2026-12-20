# Flip Top Box with Front Tab Lock — Pacdora 151120

Source: https://www.pacdora.com/dielines-detail/flip-top-box-with-front-tab-lock-dieline-151120
Local generator: `generateFlipTop` (`flip-top` without `lockFlipTop`), `styles/handle.ts` + `styles/flipTopReference.ts`
Test: `resources/js/lib/dieline/flipTopFrontTabLock151120.test.ts`
DXF evidence (custom corrugated board, 0.8 mm): `resources/js/fixtures/dielines/flip-top-front-tab-lock-151120-380x290x57-custom-corrugated-0.8mm-reference.dxf`

## Result

No code change was needed. The local generator already follows board thickness and gives Pacdora's
panel sizes and overall extents at every caliper measured.

## Measured (380 × 290 × 57 mm, Manufacture dimensions)

Read from the on-screen dieline SVG (creases and cut bounding box, mm), 4 s after each change.

| t (mm) | stock | overall W | overall H | side panel | lid length | base | back / front wall |
|---|---|---|---|---|---|---|---|
| 0.5 | 350 g white paperboard | 495 | 751.5 | 57.5 | 290.5 | 380 × 290 | 57 / 57 |
| 0.8 | custom corrugated | 495.6 | 751.8 | 57.8 | 290.8 | 380 × 290 | 57 / 57 |
| 0.9 | custom corrugated | 495.8 | 751.9 | 57.9 | 290.9 | 380 × 290 | 57 / 57 |
| 1.0 | custom corrugated, also F-flute | 496 | 752 | 58 | 291 | 380 × 290 | 57 / 57 |

Rule: side panels = D + t, lid length = W + t, overall = (L + 2D + 2t) × (2W + 3D + 0.5 + t).
Linear over the range Pacdora offers.

Materials offered by Pacdora for this box: white paperboard, kraft paperboard, art paper, and
corrugated N-flute, F-flute and custom (0.8–1 mm). E-flute and B-flute are greyed out.

## Not verified

- Calipers above 1 mm: Pacdora does not offer them for this box, so the app's thicker flutes
  extrapolate the same rule with no reference.
- Only the 380 × 290 × 57 size was measured.
- Small details that move with caliper in Pacdora (dust-flap crease end points such as 55.7 / 348.3
  at 0.8 mm, the 404 crease overrun) were recorded but not compared with the local output.
- The cut outline was not compared point by point with the DXF.
- Kraft and art paper calipers were not sampled individually.

## Parity status

Panel sizes and overall extents: verified at 4 calipers for one size. Not a full outline match.
