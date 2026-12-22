# Pacdora materials and sheet checks, 21–22 December 2026

**88 of 88 catalogue rows passed their listed dieline checks.** Of these, 76 passed for every listed material sample and 12 passed for the four rigid cores only. All 88 rows await full visual 3D sign-off.

| Scope | Result | What the count means |
| --- | ---: | --- |
| [All listed material samples](pacdora-dieline-checks-2026-12-21.json) | 76 rows | 1394 stock settings passed the sheet size and exported cut, crease and bleed checks. Each custom option represents one sampled thickness. |
| [Rigid core drawings](pacdora-core-parts-2026-12-21.json) and [square drawer drawings](pacdora-drawer-parts-2026-12-21.json) | 12 of 12 rigid rows | 48 core configurations and 284 individual piece comparisons passed. Packed sheet size, wrap finish and 3D appearance require separate checks. |
| [Sheet dimensions](pacdora-sheets-2026-12-21.csv) | 1394 of 1,538 inputs | Both sheet axes matched. There were no mismatches among paired inputs. The [remaining 144 inputs](pacdora-pending-2026-12-21.csv) lack a matching sheet reference. |
| [Full visual 3D review](pacdora-box-status-2026-12-21.csv) | 0 of 88 rows | Local fold transforms and selected closed-pose checks cover only part of the visual review. Team approvals are separate. |

The [88-box list](pacdora-box-status-2026-12-21.csv) uses one row per local product. For a rigid row marked **Done (four cores)**, the DXF count of 4 means four board thicknesses. For the other rows it counts individual stock samples. The sheet size columns track the combined drawing, so a rigid row can have all four core checks and still need every packed layout verified.

## Material coverage

The [Hanging Fish Box 189020](pacdora-reverse-engineering/fish-189020-20261221.md) now includes N, F, E and custom corrugated in the 16 catalogue settings. Custom 0.8 and 2 mm are additional checks.

The [Half Slotted Carton 201010](pacdora-reverse-engineering/half-slotted-201010.md) passed 21 additional comparisons at 434 × 214 × 274 mm, including B-flute 3 mm at 1340 × 382 mm. The catalogue totals below use the original 300 × 200 × 150 mm settings.

The [Flip Top Gift Box 15001103](pacdora-reverse-engineering/flip-top-gift-15001103.md) passed 24 stock checks at 304 × 304 × 101 mm, including BB at 6 mm and BC and AB at 7 mm.

The [Folding Insert 310190](pacdora-reverse-engineering/insert-tuck-310190.md) picker includes all 31 reference grades, including five triple-wall boards at their measured default thicknesses.

The [original catalogue](pacdora-catalogue-2026-12-21.csv) includes 50 products. The [additional catalogue](pacdora-catalogue-added-2026-12-21.csv) adds 38 products including one fixed-size generator. Together, 88 rows link to 86 distinct Pacdora template IDs. The additional 158080 entry uses the model ID printed in the archived PDF and links to the live dieline editor. Its size is confirmed in both sources. The source snapshots are based on commit `448676c` and the 21 December working tree.

| Local inputs | Tested | Sheet sizes matched | Awaiting sheet reference |
| --- | ---: | ---: | ---: |
| Original 50 products | 884 | 824 | 60 |
| Additional 38 supported products | 654 | 570 | 84 |
| **All 88 supported products** | **1,538** | **1394** | **144** |

Across both catalogues, 1098 of 1,218 fixed stock sizes and 296 of 320 custom samples matched. The queue contains 120 fixed settings and 24 custom examples across 12 products. Earlier sweeps covered fewer catalogue rows, so their pending counts are not directly comparable.

The register covers 76 products with 1379 editor readings and 15 archive readings. The White 350 sheet for 161080 now uses both measured knife outlines including the projecting tabs. Of the 88 supported products, 76 matched every fixed sheet size, 0 matched some sizes and 12 still lack paired sheet measurements. Each comparison checks the product, template, stock, input dimensions and caliper. The maximum permitted difference per sheet axis is 0.005 mm. A zero source dimension means that axis is unused.

## Dieline evidence and limits

The [stock comparison register](pacdora-dieline-checks-2026-12-21.json) contains 1394 passing material settings across 76 products, including 296 individual custom samples. A stock checked with two different bleed settings counts once. A demo size or a partial landmark check alone cannot earn a dieline pass.

The tests compare cuts, scores and applicable bleed in both directions within 0.02 mm at the listed dimensions (Inner for Mailer 150010, Manufacture for the other products) and flap settings. Bleed is 3 or 5 mm as recorded for each setting. An independent SVG reader converts visible editor paths into reference geometry for comparison with the local DXF. The [0201 E-flute](pacdora-reverse-engineering/rsc-200010-archive.md) and [eleven 0409 profiles](pacdora-reverse-engineering/fefco-0409-151010-native.md) use native DXFs, as do [the four-corner tray](pacdora-reverse-engineering/four-corner-120100.md) and [the divider](pacdora-reverse-engineering/inserts-dividers-310260.md). For 158080 the archived E-flute PDF dated 4 December 2026 was cross-checked against the live editor. The editor supplied the remaining 17 samples. Some generators use the same captured measurements. Those checks establish export fidelity at the recorded settings. They cannot validate a new size, every custom caliper or physical tooling.

### Final six products

[Shipping Box](pacdora-reverse-engineering/rsc-200010-archive.md), Full Overlap, Half Slotted, [Octagon Flip Top](pacdora-reverse-engineering/octagon-flip-top-158080.md), [Circular Insert](pacdora-reverse-engineering/circular-insert-candidates.md) and Counter Display passed 131 material settings across the six templates. See the [88-box register](pacdora-box-status-2026-12-21.csv) for each scope.

### Rigid pieces

The rigid checks cover 1.5, 2, 2.5 and 3 mm greyboard. Board sheets have no print bleed. Printed pieces include 3 mm bleed. A part with no score is checked for the absence of a crease. Each core report covers every named piece. The eight local wrap choices share the default core geometry and have no separate verified Pacdora finish identity. The 144 local stock settings for packed sheets across the 12 core-checked rows remain in the sheet queue.

The 12 rows use 10 template IDs and 11 distinct template and size combinations. The two 362080 entries are aliases of the same drawing. Both catalogue routes were tested, so the 284 comparisons include 28 repeated pieces. Counting that drawing once gives 256 piece comparisons. The two 366010 rows have different dimensions and count separately.

| Product slug | Pacdora ID | Manufacture input (mm) | Pieces per core |
| --- | --- | --- | ---: |
| `rigid-lid-base` | 366010 | 200 × 150 × 60 | 4 |
| `luxury-box-with-lid` | 366010 | 180 × 100 × 40 | 4 |
| `square-double-opening-perfume-box` | 36001004 | 230 × 220 × 60 | 4 |
| `double-door-rigid-gift-box` | 362081 | 123 × 103 × 41.5 | 8 |
| `double-door-open-luxury-box` | 362080 | 123 × 103 × 41.5 | 7 |
| `double-door-luxury-box` | 362080 | 123 × 103 × 41.5 | 7 |
| `magnetic-gift-box` | 36101102 | 302 × 215 × 76 | 6 |
| `rigid-book` | 360101 | 214 × 154 × 57 | 7 |
| `rigid-drawer` | 362011 | 180 × 120 × 45 | 5 |
| `rigid-magnetic` | 361011 | 224 × 164 × 72 | 6 |
| `rigid-shoulder` | 360180 | 184 × 134 × 77 | 8 |
| `square-drawer-gift-box` | 36201101 | 210 × 210 × 60 | 5 |

See [rigid CAD measurements](pacdora-reverse-engineering/rigid-cad-20261221.md), [shoulder and drawer checks](pacdora-reverse-engineering/rigid-shoulder-drawer-local-20261221.md), [drawer 362011](pacdora-reverse-engineering/rigid-drawer-362011.md) and [square drawer 36201101](pacdora-reverse-engineering/square-drawer-36201101.md). Local assembly and combined DXF checks can detect lost edges or incorrect motion. They do not establish that Pacdora uses the same packed arrangement.

## Visual review

The latest runs check the 2D sheets and material switches. Earlier local runs also checked finite fold transforms at 0%, 50% and 100%. The [layer notes](pacdora-layer-checks-2026-12-21.json) record additional cut and pose results by product. Full visual approval requires matching open, halfway and closed views at the same dimensions and material. Check hinge order, tab interference, seams, finish and exposed flutes using the [parity checklist](pacdora-parity.md).

The [local folding checks](pacdora-reverse-engineering/extra-folds-local-20261221.md) passed 274 of 276 product and size cases and all six checker and tuck tests. Two custom sizes still collide. Template 110810 at 120 × 80 × 40 mm on 0.4 mm paper has an undersized slot. Template 151011 at 400 × 120 × 160 mm on 3 mm board has flaps longer than the available span. These results apply to the local simulations only.

The [public demo pose checks](pacdora-reverse-engineering/demo-fold-orientations-20261221.md) compare selected panel directions. Of 240 moving panels, 239 were within 0.8°. The remaining glue panel on 113010 differed by 44.4°. Applying that bend would leave an 11.274 mm tip gap. A second group of 38 moving panels across 150010, 102610 and 201010 closed within 0.8°. A separate 112730 demo had 18 of 18 directions within 1° after adjusting the measured glue flap angle. None of these checks covers a full set of rendered views.

## Source details

Public model details were read by nameKey as documented in [the project notes](pacdora-reverse-engineering/pacdora-dieline-format.md). Where available, demo geometry supplied sheet totals and extrusion depths. Public defaults can differ from live editor settings. For example, 100025 has an 80 × 70 × 110 catalogue entry and a 120.6 × 60.6 × 161.1 demo. For 220012 the live 220 × 80 × 280 seam measurements take precedence. Local dimensions in the pending CSV may represent inside measurements. Confirm the size mode and board or wrap selection before comparing them.

## Named stock measurements

[materialReferences.test.ts](../resources/js/lib/dieline/materialReferences.test.ts) holds the normalized numbers, in Manufacture mode, default flap settings unless specified. In that file White grades 210/250/300/350/400 map to white-210g through white-400g at 0.27/0.35/0.42/0.50/0.55. Kraft 120/190/250/350 map to kraft-120g through kraft-350g at 0.14/0.26/0.33/0.46. Art 200/350 map to art-200g and art-350g at 0.20/0.32. N/F/E/B/C/BE/A map to corrugated-n through corrugated-a at 1/1.2/1.5/3/4/4/5. The site library's older N, F and BE values remain intact for unrelated templates. Thickness changes apply on selection. Custom calipers remain independent.

| Reference and local slug | Input | What has evidence |
| --- | --- | --- |
| 151070 custom-dimensions-flip-top-flip-covers | 302 × 205.5 × 52 | Chrome editor and rendered SVG, 17 selections across both art grades, all five white, Kraft 190/250/350 and all seven flutes. Tests cover sheet bounds, all 272 score segments, two rounded cut joins per grade, rim, slot depth and selected tongue points. Rebuilt local editor checked with N, F, E and Art 350. E demo confirms 443 × 593. All 17 fixed grades and four custom samples passed cut, crease and 5 mm bleed comparisons at this size. |
| 109020 arc-overlap-lids-box | 163.5 × 62 × 208, glue 5, bleed 5 | Chrome editor and previously recorded comparison readings for White 210–400, Kraft 190–350, Art 200/350 and N/F/E/B. 14 sheet sizes and the 208 height label. E demo confirms 507 × 327. |
| 102010 snap-lock-bottom-box | 120.6 × 60.6 × 161.1 | 14 matching grade and sheet readings from the Dec 21 comparison sheet. Demo confirms 377.9 × 282.25 at 0.5. Lower slits and complete crease endpoints need separate validation. |
| 220012 shopping-bag | 220 × 80 × 280 | Earlier live readings in the comparison sheet for Kraft 120–350, White 210–350 and both Art grades. The seam takes one caliper from 620. Height stays 380. |
| 15001103 flip-top-gift-box | 304 × 304 × 101 | Supplied White 350 report, 911 × 710.5. The single rim allocation is inferred from White 300. An unlabelled 0.5 input keeps the previous profile. |
| 105014 auto-lock-bottom-box | 120.6 × 60.6 × 161.6 | [14 signed-in readings](pacdora-reverse-engineering/auto-lock-105014.md) in Manufacture mode include sheet size, wall heights, flap and lock landmarks. White 350 at 0.5 gives 377.9 × 284.75. Separate saved 0.4 SVG remains 377.9 × 285.25. |
| 246060 presentation-folder | 228.6 × 304.8, pocket 102 | [12 signed-in readings](pacdora-reverse-engineering/folder-246060.md) including pocket corners, spine setbacks and the stock-specific 1 mm limit on F. |
| 16001002 perfume-box-with-lid | 240 × 200 × 60 | [14 named grades](pacdora-reverse-engineering/perfume-box-with-lid-16001002.md) with a 360 × 320 tray and 15 mm gap. White 210, Art 350 and E were rechecked in the live drawing. |
| 152020 lock-flip-top-152020 | 151.6 × 100.6 × 60.6 | [14 named grades](pacdora-reverse-engineering/lock-flip-top-152020.md), including White 350 in the live editor. Dust scores, shoulder and glue relief checks. |
| 152210 easy-flip-top-box | 100.6 × 150.6 × 101.1 | [14 named grades](pacdora-reverse-engineering/easy-flip-top-152210.md). Five thin grades use square joints. E gave 531 × 337.8. |
| 102600 straight-tuck | 120 × 60 × 160 | [14 named grades](pacdora-reverse-engineering/straight-tuck-102600.md), all 182 crease segments and selected cut and bleed points. White 350 gives 375.5 × 309.25. |
| 100010 reverse-tuck | 120 × 60 × 160 | Defaults from model details agree with the [recorded measurements](pacdora-reverse-engineering/reverse-tuck-100010.md). The separate demo sheet is not used for those inputs. |

Asserted decimal numbers are the reference readings. Five-place comparisons detect calculation drift, and a 0.0001 mm tolerance locates selected SVG vertices. Neither test implies the reference display has submicron accuracy. The stock register above records the separate full export checks.

## Other sources

See [polygon cartons](pacdora-reverse-engineering/polygon-112700-113010.md), [Pizza and Carry Handle](pacdora-reverse-engineering/trays-20261221.md), [Drawer and Telescopic](pacdora-reverse-engineering/two-piece-paperboard.md), [Envelope](pacdora-reverse-engineering/envelope-245031.md), [Mailer DXFs](pacdora-reverse-engineering/mailer-150010-archive.md) and [hexagonal lid and base](pacdora-reverse-engineering/hex-lid-base-161080.md). The new 246060 preset uses the existing 102 mm pocket measurement with the API's White 300 default. The earlier 0.35 mm folder reference is a different stock. Rigid core and wrap settings remain separate. Saved and shared designs bypass the fresh catalogue picker.

## Additional live observations and local sweep

The in-app browser exposed the default Manufacture drawings before login. On 21 December the visible SVG paths confirmed 246060 presentation-folder, White 300 (0.42), face 228.6 × 304.8, 102 pocket, sheet 517.2 × 406.8. They confirmed 112047 roofing-cord-buckle-bottom-box, White 350 (0.50), 70 × 50 × 60, sheet 252.5 × 152.5 and 156221 bakery-window-box, White 350 (0.50), 200 × 150 × 51, sheet 409.6 × 748.1. These refer to default flaps and sheet extents only. See also [the current 100025 and 100242 windows](pacdora-reverse-engineering/window-demo-sheets.md) and [the White 350 telescopic profile](pacdora-reverse-engineering/telescopic-161015.md). The 100242 current live 0.50 sheet confirmed the demo size of 497.9 × 537.5. After sign-in, the editor supplied further measurements, including the 12 folder grades and the 14 Auto Lock grades above.

The 22 December editor drawings for Board Game Box 160160, Box with Lid 160024 and Flip Top Insert 150170 supplement the archived Illustrator measurements. Square Mailer 15001001 also has a paired E-flute drawing in Manufacture mode at 150 × 150 × 50 mm. The input dimensions in mm are the drawing dimensions. The original app size mode is unverified where absent from the file. The [Tongue Inserts 110810 test](../resources/js/lib/dieline/tongueInsertsPacdora.test.ts) records E at 1.5 mm. Its 1.1 and 2 mm custom measurements remain outside this comparison. For Tuck Lid 110900 and Roof 110890 the recorded 0.5 mm sheet extents agree with the corresponding public demo to display precision.

In particular, the 150170 drawing at 313 × 202 × 62 mm gives 574 × 850 mm while its public demo reports 572 × 850.25. The drawing remains the reference for that comparison. The [live tuck measurements](pacdora-reverse-engineering/gift-tuck-20261221.md) resolve the cut extents for 111070 and 111080. For 111080 the visible label is 426.6 mm high, but its projecting tabs extend to 443.94645–444.15858 mm. The report uses the cut extent. For 102622 the current 102 × 102 × 102 preset has separate live readings. The 153080 live Manufacture drawing confirms a 624 × 563 mm sheet on E-flute at 1.5 mm. None of these demos establishes a live same-settings mismatch.

For individual comparisons see [Flip Covers](pacdora-reverse-engineering/flip-covers-151070.md), [Envelope](pacdora-reverse-engineering/envelope-245031.md), [window and ampoule](pacdora-reverse-engineering/window-ampoule-20261221.md), [roof and lid](pacdora-reverse-engineering/roof-lid-editor-20261221.md), [fish](pacdora-reverse-engineering/fish-189020-20261221.md) and [cake](pacdora-reverse-engineering/cake-18022001-20261221.md).

## Reproducing the comparison

The sweep combines the [local product and material library](../resources/js/fixtures/dielines/catalogue-local-20261221.json), [earlier products](../resources/js/fixtures/dielines/catalogue-earlier-20261221.json) and [additional presets](../resources/js/fixtures/dielines/catalogue-added-20261221.json). The reported counts include retained results for unchanged products and fresh runs for changed routes. To rerun both catalogues from the repository root, use the following commands.

```sh
DIELINE_STOCK_REPORT=/tmp/dieline-checks.json DIELINE_ADDED_REPORT=/tmp/dieline-added.json npm test -- --maxWorkers=1 catalogueStockSweep
npm test -- --maxWorkers=1 rsc200010Grades fullOverlap200030Stocks halfSlotted201010 octagon158080 insert310016 display171002Stocks stockAvailability20261222
npm test -- --maxWorkers=1 rscArchive200010 fefco151010Native publicDefaults20261222 flipTopDxfLayers SvgOverlay EditorOverlay Editor.test.ts measuredReverseTuck rigidMagnetic361011 rigidDrawer362011 360101 octagonFlipTop158080
npm test -- --maxWorkers=1 cake11229001Stocks carry121082Grades gable112290Grades flipGift15001103Stocks flipInsert150170Grades square15001001Stocks snap153080Stocks lockLid160024Grades game160160Stocks support310140Stocks tuck310190Grades covered310270Stocks
npm test -- --maxWorkers=1 stockAvailability20261222 lotion10001029Stocks divider310260Stocks giftSleeve128022Grades openTray120090Stocks mailer150010Stocks fourCorner120100Grades selfLock120036Stocks folder151011Stocks rsc200010Grades halfSlotted201010Stocks
```

Review the test results before changing the evidence registers. The following command reads the two stock reports and those registers, updates the comparison page and regenerates both CSVs. It keeps review decisions and comments separate.

```sh
node scripts/refresh-material-checks.mjs /tmp/dieline-checks.json /tmp/dieline-added.json public/dieline-comparison.html
```
