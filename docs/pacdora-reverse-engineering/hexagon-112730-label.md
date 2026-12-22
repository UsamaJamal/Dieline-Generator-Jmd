# Hexagon 112730 editor height

The 2026-12-22 comparison for `custom-dimensions-tuck-end-hexagon`
on local baseline `9dacf31` uses [Pacdora 112730](https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-hexagon-dieline-112730).
The supplied screenshot shows Manufacture mode, White 210g
(`white-210g`, 0.27 mm), side 60.6 mm and body height 161.6 mm.
This preset uses the local Width field for body height. It has standard
shoulders and a perforated hexagonal lid, with no flap overrides.

The expected editor arrows are 376.1 × 371.52 mm. Each regular end
extends √3 × 60.6 mm, giving 371.524558 mm total height as also recorded
in the [demo measurements](demo-fold-orientations-20261221.md#separate-112730-hexagonal-variation-comparison).
Rounding the cut to 371.525 mm before formatting the label produced
371.53 mm. The dimension text now rounds the unrounded panel span once.
The cut, crease, bleed, fold geometry and catalogue preset are unchanged.

`hex112730Editor.test.ts` checks both canvas sides and the original
371.525 mm cut bounds. The screenshot establishes the displayed label
only. A matched White 210g export at the custom size remains unverified.
The 15 separate editor SVG comparisons use the 61 × 160 mm preset.
