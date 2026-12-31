# Drawer Gift Box — Pacdora 128020

[Public template](https://www.pacdora.com/dielines-detail/custom-dimensions-tray-boxes-dieline-128020) · Local `drawer-gift-box` · `drawer128020` · **Not clear**

## White 210 tool update, 2026-12-30

At 341.6 × 241.6 × 61 mm Manufacture, White 210 at 0.27 mm with Window off, the sheet measures 1001.17 × 767.2. Its sleeve measures 342.11 × 639.97 and tray 649.06 × 549.06. The supplied geometry supersedes the earlier local knife and scores in this state. The 36 physical scores measure 6708.1466 mm, matching 6708.15 at display precision. The 0.000001 mm H_F assembly link is excluded. The knife measures about 5391.22 versus screen 5390.09, still a 1.13 mm failure. The part drawings retain local cut, score and bleed paths. Other states keep their existing generator.

The A4 test now reads compressed PDF streams by their declared byte length. A checksum ending in 0x0d was previously truncated. Drawer export tests check local dimensions and labels. Physical comparison to Pacdora downloads remains open.

## Live checks, 2026-12-29

Chrome Abdullah Engineer, FREE account. Checked model ID 128020 under Info. The public page opened twice at White 350 g. The requested local preset stays White 210 g, locked 0.27 mm. After the Drawer-only migration 2026_12_28_161500 and a hard refresh, the local preset showed 341.6 × 241.6 × 61, sleeve 342.11 × 639.97 and tray 649.06 × 549.06. Both local views were inspected before the last material changes.

### Material defaults at Manufacture 341.6 × 241.6 × 61 mm

All sizes in mm. The displayed sheet and piece dimensions match at these inputs. The last two columns compare Pacdora Info with measured local DXF paths, rounded to two decimals. Every row has a cut discrepancy. A matching sheet alone does not verify the die. Live readings used a second read after the wait. On E the first reading still showed F.

| Stock | Thickness | Pacdora design | Local design | Cut, Pacdora / local | Crease, Pacdora / local |
| --- | ---: | --- | --- | --- | --- |
| white-210g | 0.27 | 1001.17 × 767.2 | 1001.17 × 767.2 | 5390.09 / 5395.42 | 6708.15 / 6707.51 |
| white-250g | 0.35 | 1001.15 × 767.2 | 1001.15 × 767.2 | 5389.96 / 5395.22 | 6708.15 / 6707.75 |
| white-300g | 0.42 | 1001.12 × 767.2 | 1001.12 × 767.2 | 5389.82 / 5395.02 | 6708.15 / 6707.91 |
| white-350g | 0.5 | 1001.1 × 767.2 | 1001.1 × 767.2 | 5393.69 / 5394.82 | 6708.15 / 6708.15 |
| white-400g | 0.55 | 1001.05 × 767.2 | 1001.05 × 767.2 | 5393.53 / 5394.62 | 6708.15 / 6708.15 |
| white-custom | 0.5 | 1001.1 × 767.2 | 1001.1 × 767.2 | 5393.69 / 5394.82 | 6708.15 / 6708.15 |
| kraft-190g | 0.26 | 1001.16 × 767.2 | 1001.16 × 767.2 | 5390.08 / 5395.42 | 6708.15 / 6707.43 |
| kraft-250g | 0.33 | 1001.13 × 767.2 | 1001.13 × 767.2 | 5389.94 / 5395.22 | 6708.15 / 6707.59 |
| kraft-350g | 0.46 | 1001.06 × 767.2 | 1001.06 × 767.2 | 5389.66 / 5394.82 | 6708.15 / 6707.83 |
| kraft-custom | 0.5 | 1001.1 × 767.2 | 1001.1 × 767.2 | 5393.69 / 5394.82 | 6708.15 / 6708.15 |
| art-200g | 0.2 | 1001.2 × 767.2 | 1001.2 × 767.2 | 5390.23 / 5395.62 | 6708.15 / 6707.35 |
| art-350g | 0.32 | 1001.12 × 767.2 | 1001.12 × 767.2 | 5389.93 / 5395.22 | 6708.15 / 6707.51 |
| art-custom | 0.2 | 1001.2 × 767.2 | 1001.2 × 767.2 | 5390.23 / 5395.62 | 6708.15 / 6707.35 |
| corrugated-n | 1 | 1001.2 × 766.7 | 1001.2 × 766.7 | 5395.21 / 5393.02 | 6704.15 / 6710.55 |
| corrugated-f | 1.2 | 1001.4 × 768.4 | 1001.4 × 768.4 | 5398.34 / 5397.02 | 6704.15 / 6712.15 |
| corrugated-e | 1.5 | 1000.7 × 770.95 | 1000.7 × 770.95 | 5405.03 / 5401.02 | 6704.15 / 6710.55 |
| corrugated-b | 3 | 1000.2 × 783.7 | 1000.2 × 783.7 | 5428.5 / 5427.02 | 6704.15 / 6714.55 |
| corrugated-custom | 1.5 | 1000.7 × 770.95 | 1000.7 × 770.95 | 5405.03 / 5401.02 | 6704.15 / 6710.55 |

The ten fixed grades showed a disabled Thickness field. Scrolling the White list revealed a working Custom white paperboard option. It is now selectable in the editor and accepted by server validation. A click on greyed Kraft 120 g left White 400 g / 0.55 selected after 8 seconds. The three extra White weights 120/190/230 were absent. Corrugated C/BE/A/BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA were listed. All thirteen greyed flute clicks left White 210 g, thickness 0.27 and 1001.17 × 767.2 unchanged. Each was checked twice with a 6–10 second pause. This confirms 14/14 greyed rows at the catalogue dimensions.

### Editable thickness endpoints

Both ends were read separately. A 0.1 mm entry on Custom Kraft settled at 0.2 and 0.9 became 0.8. No additional error text observed. These results cover the sheet and arrows, not full contours at each thickness.

| Picker | Displayed range | Minimum sheet | Maximum sheet |
| --- | --- | --- | --- |
| Custom White | (0.2~0.8mm) | 1001.2 × 767.2 | 1001 × 766.7 |
| Custom Kraft | (0.2~0.8mm) | 1001.2 × 767.2 | 1001 × 766.7 |
| Custom Art | (0.2~0.5mm) | 1001.2 × 767.2 | 1001.1 × 767.2 |
| N | (0.8~1mm) | 1001 × 766.7 | 1001.2 × 766.7 |
| F | (1~1.2mm) | 1001.2 × 766.7 | 1001.4 × 768.4 |
| E | (1.1~2mm) | 1001.3 × 767.55 | 1001.2 × 775.2 |
| B | (2.5~3mm) | 1000.7 × 779.45 | 1000.2 × 783.7 |
| Custom Corrugated | (0.8~3mm) | 1001 × 766.7 | 1000.2 × 783.7 |

### Thickness steps at 341.6 × 241.6 × 61 mm, Manufacture

Pacdora 128020 Info, Custom White 0.2–0.8 and Custom Corrugated 0.8–3, with a second reading after each wait. Direct entry of 0.8 on corrugated matched White 0.8. Decrementing from 0.9 had left Info showing the 0.9 values even after the thickness displayed 0.8. These measurements do not independently certify the intermediate steps on the other stocks.

All 29 design sizes matched locally at the displayed precision. Inner and Outer were checked against the local readouts. Cut and crease compare Pacdora Info with local DXF line lengths in mm. A nonzero difference remains a failure. The reference export and Info also disagree at White 350 g.

| mm | Inner | Outer | Design, both | Cut, Pacdora / local | Crease, Pacdora / local |
| ---: | --- | --- | --- | --- | --- |
| 0.2 | 301 × 201 × 60.6 | 342 × 242.6 × 61.6 | 1001.2 × 767.2 | 5390.23 / 5395.62 | 6708.15 / 6707.35 |
| 0.3 | 300.7 × 200.7 × 60.4 | 342.2 × 243.1 × 61.9 | 1001.2 × 767.2 | 5390.12 / 5395.42 | 6708.15 / 6707.75 |
| 0.4 | 300.3 × 200.3 × 60.2 | 342.3 × 243.5 × 62.1 | 1001.1 × 767.2 | 5389.8 / 5395.02 | 6708.15 / 6707.75 |
| 0.5 | 300 × 200 × 60 | 342.5 × 244 × 62.4 | 1001.1 × 767.2 | 5393.69 / 5394.82 | 6708.15 / 6708.15 |
| 0.6 | 299.7 × 199.7 × 59.8 | 342.7 × 244.5 × 62.7 | 1001.1 × 766.7 | 5392.58 / 5393.62 | 6708.15 / 6708.55 |
| 0.7 | 299.3 × 199.3 × 59.6 | 342.8 × 244.9 × 62.9 | 1001 × 766.7 | 5392.26 / 5393.22 | 6708.15 / 6708.55 |
| 0.8 | 299 × 199 × 59.4 | 343 × 245.4 × 63.2 | 1001 × 766.7 | 5392.15 / 5393.02 | 6708.15 / 6708.95 |
| 0.9 | 298.7 × 198.7 × 59.2 | 343.2 × 245.9 × 63.5 | 1001 × 766.7 | 5395.45 / 5392.82 | 6704.15 / 6709.35 |
| 1 | 298.6 × 198.6 × 59 | 343.6 × 246.6 × 64 | 1001.2 × 766.7 | 5395.21 / 5393.02 | 6704.15 / 6710.55 |
| 1.1 | 298.4 × 198.4 × 58.8 | 343.9 × 247.2 × 64.4 | 1001.3 × 767.55 | 5396.78 / 5395.02 | 6704.15 / 6711.35 |
| 1.2 | 298.2 × 198.2 × 58.6 | 344.2 × 247.8 × 64.8 | 1001.4 × 768.4 | 5398.34 / 5397.02 | 6704.15 / 6712.15 |
| 1.3 | 298 × 198 × 58.4 | 344.5 × 248.4 × 65.2 | 1001.5 × 769.25 | 5399.9 / 5399.02 | 6704.15 / 6712.95 |
| 1.4 | 297.8 × 197.8 × 58.2 | 344.8 × 249 × 65.6 | 1001.6 × 770.1 | 5401.47 / 5401.02 | 6704.15 / 6713.75 |
| 1.5 | 296.6 × 196.6 × 58 | 344.1 × 248.6 × 65 | 1000.7 × 770.95 | 5405.03 / 5401.02 | 6704.15 / 6710.55 |
| 1.6 | 296.4 × 196.4 × 57.8 | 344.4 × 249.2 × 65.4 | 1000.8 × 771.8 | 5406.6 / 5403.02 | 6704.15 / 6711.35 |
| 1.7 | 296.2 × 196.2 × 57.6 | 344.7 × 249.8 × 65.8 | 1000.9 × 772.65 | 5408.16 / 5405.02 | 6704.15 / 6712.15 |
| 1.8 | 296 × 196 × 57.4 | 345 × 250.4 × 66.2 | 1001 × 773.5 | 5409.73 / 5407.02 | 6704.15 / 6712.95 |
| 1.9 | 295.8 × 195.8 × 57.2 | 345.3 × 251 × 66.6 | 1001.1 × 774.35 | 5411.29 / 5409.02 | 6704.15 / 6713.75 |
| 2 | 295.6 × 195.6 × 57 | 345.6 × 251.6 × 67 | 1001.2 × 775.2 | 5412.85 / 5411.02 | 6704.15 / 6714.55 |
| 2.1 | 295.4 × 195.4 × 56.8 | 345.9 × 252.2 × 67.4 | 1001.3 × 776.05 | 5414.42 / 5413.02 | 6704.15 / 6715.35 |
| 2.2 | 295.2 × 195.2 × 56.6 | 346.2 × 252.8 × 67.8 | 1001.4 × 776.9 | 5415.98 / 5415.02 | 6704.15 / 6716.15 |
| 2.3 | 294 × 194 × 56.4 | 345.5 × 252.4 × 67.2 | 1000.5 × 777.75 | 5415.55 / 5415.02 | 6704.15 / 6712.95 |
| 2.4 | 293.8 × 193.8 × 56.2 | 345.8 × 253 × 67.6 | 1000.6 × 778.6 | 5417.11 / 5417.02 | 6704.15 / 6713.75 |
| 2.5 | 293.6 × 193.6 × 56 | 346.1 × 253.6 × 68 | 1000.7 × 779.45 | 5422.68 / 5419.02 | 6704.15 / 6714.55 |
| 2.6 | 293.4 × 193.4 × 55.8 | 346.4 × 254.2 × 68.4 | 1000.8 × 780.3 | 5424.24 / 5421.02 | 6704.15 / 6715.35 |
| 2.7 | 293.2 × 193.2 × 55.6 | 346.7 × 254.8 × 68.8 | 1000.9 × 781.15 | 5425.8 / 5423.02 | 6704.15 / 6716.15 |
| 2.8 | 293 × 193 × 55.4 | 347 × 255.4 × 69.2 | 1001 × 782 | 5427.37 / 5425.02 | 6704.15 / 6716.95 |
| 2.9 | 292.8 × 192.8 × 55.2 | 347.3 × 256 × 69.6 | 1001.1 × 782.85 | 5428.93 / 5427.02 | 6704.15 / 6717.75 |
| 3 | 291.6 × 191.6 × 55 | 346.6 × 255.6 × 69 | 1000.2 × 783.7 | 5428.5 / 5427.02 | 6704.15 / 6714.55 |

At 0.6 the sleeve arrow dropped to 639.8, then rose to 639.9 at 0.7. Sleeve lengths were 342.7 and 342.8, tray widths 648.4 and 648.2. The 0.7 tray height was 548.2. The 0.6 tray height at H61 was not independently read in this pass.

At H62, selecting Custom White and then changing thickness gave the following results.

| Thickness | Pacdora and local design | Sleeve | Tray | Pacdora Info cut / crease |
| ---: | --- | --- | --- | --- |
| 0.5 | 1005.1 × 771.2 | 342.5 × 642.2 | 652.6 × 552.6 | 5416.22 / 6724.61 |
| 0.6 | 1005.1 × 770.7 | 342.7 × 641.8 | 652.4 × 552.4 | 5415.11 / 6724.61 |
| 0.7 | 1005 × 770.7 | 342.8 × 641.9 | 652.2 × 552.2 | 5414.8 / 6724.61 |

The order matters. Changing H61 to H62 or H62 to H61 with Custom White already at 0.7 selected Art 200 g at 0.2. The design became 1005.2 × 771.2 or 1001.2 × 767.2 respectively. The store handles those specific edits and the two previously observed length edits. No general stock eligibility threshold was established.

### White 210 single-axis limits, Manufacture in mm

Each axis was changed with the other two at their preset values. Entering 1 or 9999 gave the following settled states. The width minimum changed height too. At maximum length, both width limits and maximum height the warning read “The dimensions you define may cause printing errors”. No such warning was observed at minimum height. At the end the baseline was restored. The preceding Custom Corrugated 0.8 to White 210 selection retained a 5 mm bleed in Details at the measured limits.

| Input | Settled L × W × H | G / GG / L5 | Pacdora and local design | Info cut / crease |
| --- | --- | --- | --- | --- |
| L min | 48.8 × 241.6 × 61 | 2 / 25 / 121 | 395.57 × 757.2 | 4163.29 / 3194.55 |
| L max | 2000 × 241.6 × 61 | 15 / 25 / 121 | 4323.97 × 770.2 | 12040.72 / 26608.95 |
| W min | 341.6 × 48.8 × 48.8 | 2 / 13 / 24 | 932.37 × 322.8 | 3109.18 / 4964.92 |
| W max | 341.6 × 2000 × 61 | 15 / 45 / 1000 | 2654.01 × 4287 | 23020.21 / 20775.35 |
| H min | 341.6 × 241.6 × 10.5 | 12 / 11 / 121 | 896.01 × 565.2 | 4232.74 / 5876.84 |
| H max | 341.6 × 241.6 × 241.6 | 12 / 45 / 121 | 1723.57 × 1489.6 | 9491.66 / 9681.08 |

At the two extremes where L5 tips set the tray width, the local drawing uses the measured overall tip span with symmetric placement. Full notch, gusset, radius, crease and cut positions at these sizes remain unverified. The 10.5 mm depth in particular needs a separate shallow notch inspection. W restored to 241.6 while H was still 48.8 gave a 952.37 × 718.4 sheet and 609.57 sleeve height. The sleeve height at that intermediate state is still unresolved.

### White 210 modes

Entered fields and blue labels remained 341.6 × 241.6 × 61 throughout. Changing mode reinterpreted those numbers. Manufacture was restored and reread. Cushion 20 and gap 10 stayed fixed.

| Mode | Manufacture | Inner | Outer | Sheet | Sleeve | Tray | G / GG / L5 | Info cut / crease |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Manufacture | 341.6 × 241.6 × 61 | 300.76 × 200.76 × 60.46 | 342.11 × 242.92 × 61.78 | 1001.17 × 767.2 | 342.11 × 639.97 | 649.06 × 549.06 | 12 / 25 / 121 | 5390.09 / 6708.15 |
| Inner | 382.44 × 282.44 × 61.54 | 341.6 × 241.6 × 61 | 382.95 × 283.76 × 62.32 | 1091.01 × 854.04 | 382.95 × 722.73 | 698.06 × 598.06 | 15 / 25 / 141 | 5989.53 / 7533.84 |
| Outer | 341.09 × 240.28 × 60.22 | 300.25 × 199.44 × 59.68 | 341.6 × 241.6 × 61 | 997.03 × 761.44 | 341.6 × 635.77 | 645.43 × 544.62 | 12 / 25 / 120 | 5353.68 / 6678.63 |

Fresh White 350 → White 210 gave bleed 3. B → White 210 and N → Custom Art → White 210 retained bleed 5. These two measured transitions are now handled in the editor. Other transition paths are not checked. Advanced settings stopped at “Upgrade to unlock advanced parameters.” and “Upgrade to Business”. Export stopped at the crown on “Download the dieline”.

### Limits and other measured states

White 210, Manufacture, W 241.6 and H 61. Entering length 1 settled at 48.8. No warning text was observed. Sheet 395.57 × 757.2, sleeve 49.31 × 639.97, tray 336.26 × 529.06, G 2, GG 25, L5 121. Info cut 4163.29 and crease 3194.55. Local clamp and size adjustment apply only for this measured stock and cross-section. Chrome capture timed out on the upper-bound test. Final Pacdora tab state and restore are unverified.

At 357.3 × 223.7 × 67.9 Custom Corrugated, thickness 1.5 gave 1059.7 × 762.75, sleeve 359.8 × 617.7, tray 689.9 × 556.3. At 1.8 it gave 1060 × 765.3, sleeve 360.7 × 627, tray 689.3 × 555.7. G 12, GG 25, L5 112, cushion 20, gap 10, bleed 5. The 627 sleeve is scoped to this measured state.

Two automatic stock changes need more evidence. Changing length from 341.6 to 357.3 at Custom White 0.8 switched to Art 200 g at 0.2. Changing length back at width 223.7, height 67.9 and Custom Corrugated 1.8 selected B 3. No general threshold inferred.

Earlier White 350 measurements give G 15 and GG 35 at 383.2 × 283.2 × 62, and G 15 and GG 25 when just length or width is changed to that value. The size band boundaries are unknown. At height 62 the design matches but White 350 Info cut/crease 5416.22 / 6724.61 differs from local 5408.96 / 6720.15. E 1.5 gives 5427.57 / 6720.61 versus local 5415.16 / 6722.55.

## Paired SVG audit, 2026-12-29

The existing Pacdora export `drawer_gift_box_341.6×241.6×61_mm.svg`
is the White 350 g / 0.5 mm Manufacture reference identified above.
It has Dimensions and Annotations. Measurements used its physical page,
transforms and visible paths, normalized from points to mm with the
cut origin at (96, 177.5296875). No screenshot or project link is included.

Both front ear creases at x 525.7 and 827.9 ran from y 476.1 to
534.6. The file puts them at 478.1 to 536.6. Moving the two hinges
restores the free 2 mm cuts at the cushion and removes the overlapping
cuts at the lock diagonals. Their lengths alone missed this error.
The knife path now uses 96 chords per arc. The 350 g reference state
also uses the measured bleed joins and the dimensioned SVG page.
Other calipers and sizes have no measured page or bleed override.

| White 350 g, mm | Pacdora SVG | Local after fix | Largest sampled positional difference |
| --- | ---: | ---: | ---: |
| Cut | 5394.819745 | 5394.818868 | 0.000803 |
| Crease | 6708.146637 | 6708.145601 | 0.000259 |
| Bleed perimeter | 5067.018438 | 5067.007644 | 0.001417 |

The comparison sampled reference arcs and quadratics at 128 intervals
and checked distances to segments in both directions, including endpoints
and interior points. The reference cut length uses circular arc lengths.
The residuals are nonzero. Pacdora Info cut 5393.69 differs from the
local file by +1.129 mm. The file and Info give different targets.

| Export at default L/W/H, mm | White 210 g local | White 350 g local | Pacdora measurement |
| --- | --- | --- | --- |
| SVG page, dimensions on | 1037.17 × 803.2 | 1193.1 × 1050.729688 | 350 g same page, previously local 1037.1 × 803.2 |
| PDF 1:1 MediaBox | 1031.17 × 852.2 | 1031.1 × 852.2 | Not checked |
| DXF CUT extents | 1001.17 × 767.2 | 1001.1 × 767.2 | Not checked |
| DXF BLEED extents | 1007.17 × 773.2 | 1007.1 × 773.2 | Not checked |

## Drawer-only tests

The 128020 filter ran 46 tests across ten files. All 46 passed, with 77 tests skipped. Separate focused runs passed the thickness-range test and the minimum-length test plus a repeat of the White 210 modes test. Total 48 distinct tests passed. Seven direct server validator checks passed for Custom White at 0.1, 0.2, 0.5, 0.8 and 0.9 and rejected Kraft 120 g and C-flute. PHP syntax and scoped Git whitespace checks passed.

## Open verification

Not checked in full — dimensions affecting stock eligibility, 20+ size cases on two boards, remaining size limits and clamp wording, intermediate thickness steps, both Pacdora views, every contour by stock, and Pacdora PDF/DXF and White 210 SVG. No premium action taken. Final hard refresh after all the changes remains unverified.
