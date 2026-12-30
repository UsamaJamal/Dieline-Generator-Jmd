# Face Cream Open Tuck End Box

Assigned developer: Farukh. Local slug: `face-cream-open-tuck-end-box`. [Pacdora model 10001018](https://www.pacdora.com/dielines-detail/face-cream-open-tuck-end-box-dieline-10001018). Initial local revision: `9227934c5095a937000e27007c904ddf762795f4`.

Farukh supplied `face_Cream_Open_tuck_end_box_65×65×69_mm.dxf` (SHA-256 `f57526fab9bdabe742f0225f87d5a9961b84ed3b82cc235d52a7e2dfdf4c63ab`). The DXF declares millimetres. Its cut extents measure 275.5 × 224 mm. It contains 69 cut entities (52 straight segments and 17 circular arcs), 12 straight folds and 50 bleed entities (34 straight segments and 16 splines). The filename specifies the entered dimensions. It does not identify the selected stock, its caliper, or the size mode.

## Original local drawing

At the catalogue's 65 × 65 × 69 mm and 0.5 mm caliper the generic reverse-tuck preset exported a 275.5 × 228 mm sheet. Against the supplied DXF the largest sampled cut distance was 8.887 mm, the largest fold distance was 3.988 mm and the export lacked the BLEED layer. The comparison used the repository's `scripts/compare-dieline-dxf.mjs` with translation to the cut origin and a 0.02 mm tolerance.

## Pacdora readings (2026-12-24)

Default: 65 × 65 × 69 mm, manufacture dimensions, 350g white paperboard (0.5 mm), overall 275.5 × 224 mm — matching the DXF. Every material below was read at the default size after a 6–10 s wait.

| Material | Thickness | Overall |
|---|---:|---:|
| White 210/250/300/350/400g | 0.27/0.35/0.42/0.5/0.55 | 275.5 × 224.2/224.35/224.12/224/224.45 |
| Kraft 190/250/350g (120g not selectable) | 0.26/0.33/0.46 | 275.5 × 224.2/224/224.06 |
| Art 200/350g | 0.2/0.32 | 275.5 × 224.4/224 |
| N/F/E/B flute (C/BE/A not selectable) | 1/1.2/1.5/3 | 275 × 224/223.8/223.5/221 |

Custom ranges: kraft 0.2–0.8, art 0.2–0.5, N 0.8–1, F 1–1.2, E 1.1–2, B 2.5–3 mm.

## Implementation

`faceCreamOpenTuck` option on the measured reverse-tuck net (like Body Lotion 10001029), flap sizes from the DXF: glue 16 at 15°, tuck 13, lock 8, tuck radius 7, dust 32 radius 9 at 13°. Overall height follows 225 + raise − 2·drop at this size, with raise 0 below 0.35 mm board on this box and `pacdoraTuckBoard` above it; last-wall trim 0.5 mm on paper, 1 mm on flutes. Material overall sizes are asserted in `faceCream10001018.test.ts`.

## Re-verification fixes (2026-12-30)

Custom white paperboard is greyed/not selectable on this box only (`boxStock` scoped to `faceCreamOpenTuck`; plain reverse tuck keeps it selectable). A new custom selection starts at Pacdora's family default: custom kraft 0.5 mm, custom art 0.2 mm, custom corrugated 1.5 mm (`catalogueCaliper`, scoped the same way). Flap Details from flag-only editor params (no `flapSizes`) now shows the DXF sizes the generator draws — G glue 16, C tuck 13, A dust 32, bleed 3 — instead of generic reverse-tuck defaults; the G/C/A codes are group labels, as on the Arc holes bag. Cut length 1223.33 mm is asserted from the emitted cut segments in `faceCream10001018.test.ts`, with all material overall sizes above unchanged.

Bleed: Pacdora Details shows 5 mm, but the DXF bleed layer sits exactly 3 mm outside the printable net on every side (bleed bounds x 43–308.5, y 60–290 against printable x 46–305.5, y 63–287; the glue flap at x 30–46 is unprinted). The local bleed outline is therefore kept at 3 mm and the geometry is not distorted to 5 mm; whether Pacdora's canvas bleed outline itself is drawn at 3 or 5 mm is not checked.

Not checked: Pacdora Info inner/outer values (no inner/outer display pattern exists for reverse-tuck cartons locally; manufacture dimensions 65 × 65 × 69 are shown), Pacdora canvas bleed offset, custom white/corrugated ranges, 3D folding comparison, local test run and editor visual check (no shell on the PC; commands to be run by Farukh).
