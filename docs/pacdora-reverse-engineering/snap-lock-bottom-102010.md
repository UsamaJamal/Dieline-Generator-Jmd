# Snap Lock Bottom Box · 102010

The `snap-lock-bottom-box` catalogue entry uses [Pacdora model 102010](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-auto-bottome-snap-lock-dieline-102010). The 21 December 2026 editor readings use Manufacture dimensions of 120.6 × 60.6 × 161.1 mm, the default tuck and a snap-lock bottom. The repository baseline is `448676c`.

## Measured stock

The [editor profiles](../../resources/js/lib/dieline/reference/snap-102010-editor.json) retain each recorded cut contour, 12 score segments, 13 face outlines and the original bleed outline. Each material ID is the picker key. The extra custom 1 mm reading matches the N flute geometry and is counted separately from the 18 selections only in regression testing.

| Material | Thickness (mm) | Sheet W × H (mm) | Bleed (mm) |
| --- | ---: | ---: | ---: |
| art-200g | 0.2 | 377.9 × 282.7 | 3 |
| art-350g | 0.32 | 377.9 × 282.5 | 3 |
| art-custom | 0.5 | 377.9 × 282.25 | 3 |
| corrugated-b | 3 | 377.4 × 280 | 5 |
| corrugated-custom | 1.5 | 377.4 × 281.5 | 5 |
| corrugated-custom (additional reading) | 1 | 377.4 × 282 | 5 |
| corrugated-e | 1.5 | 377.4 × 281.5 | 5 |
| corrugated-f | 1.2 | 377.4 × 281.8 | 5 |
| corrugated-n | 1 | 377.4 × 282 | 5 |
| kraft-190g | 0.26 | 377.9 × 282.6 | 3 |
| kraft-250g | 0.33 | 377.9 × 282.5 | 3 |
| kraft-350g | 0.46 | 377.9 × 282.3 | 3 |
| kraft-custom | 0.5 | 377.9 × 282.25 | 3 |
| white-210g | 0.27 | 377.9 × 282.6 | 3 |
| white-250g | 0.35 | 377.9 × 282.5 | 3 |
| white-300g | 0.42 | 377.9 × 282.35 | 3 |
| white-350g | 0.5 | 377.9 × 282.25 | 3 |
| white-400g | 0.55 | 377.9 × 282.45 | 3 |
| white-custom | 0.5 | 377.9 × 282.25 | 3 |

## Geometry and scope

Fresh catalogue designs supply the selected material at render time. The profile requires both the snap-lock and measured-preset markers, the same options, the recorded size and the matching grade and caliper. Saved designs without the markers, resized boxes and custom flap edits retain the earlier generator. A bleed-only adjustment keeps the measured knife and score geometry.

The measured net has a 16 mm glue flap, 15 mm tuck, 38 mm dust flaps and a 16 mm locking tongue. The shoulders end in two open slits with the extension rounded to the nearest 0.05 mm. The B flute uses a 3 mm shoulder drop. Some thinner boards have collinear lid and dust scores that remain separate in the export.

The generator reconstructs the knife from the individual face boundaries, hinges and measured slit lengths. The [regression test](../../resources/js/lib/dieline/snap102010Editor.test.ts) uses a separate SVG sampler to compare against the editor's combined knife, scores and bleed in both directions at 0.02 mm tolerance. The bleed contour is translated back to the common cut origin before export. Only the listed settings have measured reference support.

The largest sampled differences, rounded up, were 0.002759 mm for cuts, 0.000419 mm for creases and 0.001418 mm for bleed. All 18 stock selections passed. The additional 1 mm custom reading also passed.

## Local preview

The local fold tree keeps the panel IDs and splits the front tongue for stacking without adding a cutting or scoring operation. The notched back, sides and front reach staggered inward angles before snapping flat. The upper tongue rolls over the shoulder, with a maximum bend radius of 2.5 mm to clear the front on B flute. On the flush paper grades the dust flaps depress temporarily during insertion.

The checks cover material switching in one design, 13 face outlines, 14 linked local panels, a 101-position mid-plane sweep and the flat seated bottom. The folding stages and bending adjustments are local approximations. Physical board fit and matched Pacdora views throughout the animation remain unverified.
