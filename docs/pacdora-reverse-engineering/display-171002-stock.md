# Counter Display Box · 171002

The local product `display-box` uses [Display tray box 171002](https://www.pacdora.com/dielines-detail/custom-dimensions-display-box-ramp-dieline-171002). The template appears under Display Boxes in Pacdora's catalogue. Repository baseline `448676c`. Measurements taken from the visible editor in millimetres on 22 December 2026.

## Template identification

Pacdora opened at 312 × 202 × 101 mm in Manufacture mode with E-flute selected. The sheet was 404 × 629 mm. All sixteen score segments agreed endpoint for endpoint, in the same order, with the [archived Illustrator drawing measurements](../../resources/js/lib/dieline/displayPacdora.test.ts). The four slots have a 2.5 mm end radius. Their top edges start at x = 144.5 and 224.5 mm on the y = 108.5 mm score. The second pair lies on the y = 420.5 mm score. The front ends at a height of 51 mm and the back at 101 mm. Each has a 5 mm rim and a return carrying two locks.

That comparison identifies the structure. The older local test uses a nominal thickness of 0.5 mm and does not establish stock parity at other sizes.

## Stock measurements

The catalogue preset uses Manufacture dimensions **250 × 150 × 120 mm** with the default flap settings. The material selector and caliper field supplied the stock and thickness for each drawing. [Normalized editor SVG paths](../../resources/js/lib/dieline/reference/display-171002-manufacture.json) retain the visible knife, score runs, artwork masks and bleed. [Production measurements](../../resources/js/lib/dieline/reference/display-171002-stock.json) record the wall and lock allowances and the print margin for each stock.

The front wall is 60 mm high. The side walls rise to a 120 mm back. Four open locks use angled cuts shared between the ends and the base. In this version the inside return folds directly onto its end wall. The closed-slot version adds two rim strips between the outer and inner faces. Each crease stops at its locks. Selecting a different caliper, resizing the tray or opening an older design without the measured preset marker keeps the existing generator. Changing bleed alone retains the measured knife.

| Stock | Thickness | Sheet | Locks | Creases | Return inset | Tab width | Corner relief | Bleed |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `art-200g` | 0.2 | 390 × 614 | Open | 14 | 0.2 | 28.5 | 0 | 5 |
| `art-350g` | 0.32 | 390 × 615 | Open | 14 | 0.3 | 28.5 | 0.5 | 5 |
| `art-custom` | 0.2 | 390 × 614 | Open | 14 | 0.2 | 28.5 | 0 | 5 |
| `corrugated-a` | 5 | 390 × 644 | Closed | 16 | 3 | 19 | 3 | 5 |
| `corrugated-b` | 3 | 390 × 632 | Closed | 16 | 2 | 23 | 2 | 5 |
| `corrugated-be` | 4 | 390 × 638 | Closed | 16 | 2.5 | 21 | 2.5 | 5 |
| `corrugated-c` | 4 | 390 × 638 | Closed | 16 | 2.5 | 21 | 2.5 | 5 |
| `corrugated-custom` | 1.5 | 390 × 623 | Closed | 16 | 1.5 | 26 | 1.5 | 5 |
| `corrugated-e` | 1.5 | 390 × 623 | Closed | 16 | 1.5 | 26 | 1.5 | 5 |
| `corrugated-f` | 1.2 | 390 × 620 | Closed | 16 | 1.2 | 26.5 | 1 | 5 |
| `corrugated-n` | 1 | 390 × 619 | Closed | 16 | 1 | 27 | 1 | 5 |
| `kraft-190g` | 0.26 | 390 × 614 | Open | 14 | 0.3 | 28.5 | 0.5 | 5 |
| `kraft-250g` | 0.33 | 390 × 615 | Open | 14 | 0.3 | 28.5 | 0.5 | 5 |
| `kraft-350g` | 0.46 | 390 × 615 | Open | 14 | 0.5 | 28 | 0.5 | 5 |
| `kraft-custom` | 0.5 | 390 × 616 | Open | 14 | 0.5 | 28 | 0.5 | 5 |
| `white-210g` | 0.27 | 390 × 614 | Open | 14 | 0.3 | 28.5 | 0.5 | 5 |
| `white-250g` | 0.35 | 390 × 615 | Open | 14 | 0.4 | 28.5 | 0.5 | 5 |
| `white-300g` | 0.42 | 390 × 615 | Open | 14 | 0.4 | 28 | 0.5 | 5 |
| `white-350g` | 0.5 | 390 × 616 | Open | 14 | 0.5 | 28 | 0.5 | 5 |
| `white-400g` | 0.55 | 390 × 616 | Open | 14 | 0.6 | 28 | 0.5 | 5 |
| `white-custom` | 0.5 | 390 × 616 | Open | 14 | 0.5 | 28 | 0.5 | 5 |

All dimensions are in millimetres. The [regression suite](../../resources/js/lib/dieline/display171002Stocks.test.ts) uses the editor material switch and compares the local DXF to an independently sampled reference in both directions. All 21 stock settings passed within 0.02 mm. Maximum sampled deviations were 0.002409 mm on cuts, 0.000001 mm on creases and 0.000469 mm on bleed. This is a 2D check only.
