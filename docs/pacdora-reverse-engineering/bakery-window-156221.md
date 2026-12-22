# Bakery Box with Window 156221

[Pacdora drawing 156221](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-with-window-dieline-156221) matches the local catalogue entry `bakery-window-box` on baseline `448676c`.
On 22 December 2026 we compared the visible editor layers in Manufacture mode for L 200 × W 150 × H 51 mm. Each capture used the default window, platform, liner, lock tab and wing settings. Stock keys identify the local material selected from the corresponding grade or flute. Other numeric Pacdora material identifiers were unavailable.

| Stock | Caliper, mm | Cut width, mm | Cut height, mm | Scores | Bleed, mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| art-200g | 0.2 | 409.8 | 751.2 | 20 | 3 |
| art-350g | 0.32 | 409.4 | 750.0 | 20 | 3 |
| art-custom | 0.2 | 409.8 | 751.2 | 20 | 3 |
| corrugated-b | 3 | 408.0 | 724.0 | 24 | 5 |
| corrugated-be | 4 | 407.0 | 715.5 | 24 | 5 |
| corrugated-c | 4 | 407.0 | 715.5 | 24 | 5 |
| corrugated-custom | 1.5 | 409.0 | 739.0 | 24 | 5 |
| corrugated-e | 1.5 | 409.0 | 739.0 | 24 | 5 |
| corrugated-f | 1.2 | 409.0 | 742.3 | 24 | 5 |
| corrugated-n | 1 | 409.0 | 743.5 | 24 | 5 |
| kraft-190g | 0.26 | 409.3 | 750.6 | 20 | 3 |
| kraft-250g | 0.33 | 409.4 | 749.925 | 20 | 3 |
| kraft-350g | 0.46 | 409.6 | 748.34 | 20 | 3 |
| kraft-custom | 0.5 | 409.6 | 748.1 | 20 | 3 |
| white-210g | 0.27 | 409.3 | 750.525 | 20 | 3 |
| white-250g | 0.35 | 409.4 | 749.3 | 20 | 3 |
| white-300g | 0.42 | 409.5 | 748.73 | 20 | 3 |
| white-350g | 0.5 | 409.6 | 748.1 | 20 | 3 |
| white-400g | 0.55 | 409.7 | 747.65 | 24 | 3 |
| white-custom | 0.5 | 409.6 | 748.1 | 20 | 3 |

## Export check

`reference/bakery-156221-editor.json` records the visible blue knife, red score endpoints, green bleed, sheet labels and panel contours. The White 350 g preset keeps its previous `default-156221-editor.json` and calibrated generator. All coordinates are millimetres from the upper left of the cut bounds. The green path requires subtracting its bleed margin from each coordinate. The cut bounds retain the extra decimal digits that rounded editor labels omit.

`bakery156221Editor.test.ts` selects each material in a fresh editor design, checks caliper and bleed, exports the local DXF, and independently samples the corresponding editor SVG and converts it to DXF with positive Y up. The test compares both directions after a single cut-origin alignment, with a 0.02 mm tolerance. It checks the outer contour, lock tab, liner opening, slot and lid window separately for the replacement profiles. Separate short scores at the front and sides stay in the exported crease layer.

Maximum sampled errors were 0.004773 mm cut, 1e-06 mm crease and 0.002604 mm bleed. These are sampled errors across 20 material selections. Coverage is limited to the listed 2D settings. Other sizes, tooling adjustments and unlisted calipers retain their previous paths. A saved design without the measured preset marker remains unchanged.

Run `node_modules/.bin/vitest run --maxWorkers=1 bakery156221Editor` to repeat the checks.
