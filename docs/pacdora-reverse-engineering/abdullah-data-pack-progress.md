# Data pack comparison status

This is a status of the local work against `Desktop/die-line/CODEX-DATA-PACK.md` and the saved numeric geometry. It does not certify Pacdora parity. Current branch is `abdullah`. Changes after the latest user instruction are left uncommitted and unpushed.

The checklist numbers below follow the data pack's 18 rows in order. `P` means the entire row has direct evidence, `F` means a measured discrepancy, and `N` means some or all of the row has not been checked. A partial test is `N`. The report is deliberately strict.

| Box | Clear | Checklist | P | F | N |
| --- | --- | ---: | --- | --- | --- |
| 160010 FEFCO 0300 | No | 0/18 | — | 2 | 1, 3–18 |
| 112310 FEFCO 0217 | No | 0/18 | — | 2 | 1, 3–18 |
| 15001002 Sweet Box | No | 1/18 | 12 | 2, 7 | 1, 3–6, 8–11, 13–18 |
| 10001038 Square Cosmetics Jar | No | 0/18 | — | 2 | 1, 3–18 |
| 128020 Drawer Gift Box | No | 1/18 | 12 | 2 | 1, 3–11, 13–18 |
| 150011 FEFCO 0427 | No | 2/18 | 2, 12 | — | 1, 3–11, 13–18 |
| 361011 Flip Top Magnetic | No | 0/18 | — | — | 1–18 |
| 161012 Square Gift Cake | No | 1/18 | 12 | 2 | 1, 3–11, 13–18 |
| 151030 Flip Top Tuck Front | No | 0/18 | — | 2 | 1, 3–18 |
| 150233 Rotary Chocolate | No | 0/18 | — | 2 | 1, 3–18 |
| 112370 Roof Suitcase | No | 0/18 | — | 2 | 1, 3–18 |
| 102012 Snap Lock | No | 0/18 | — | 2 | 1, 3–18 |
| 36201107 Sleeve Pen | No | 0/18 | — | — | 1–18 |

Row 2 covers Manufacture design, Inner, Outer, cut, crease and bleed together. A failure in any measurement fails the whole row. Row 7 fails on Sweet because the screen shows 649 × 644.1 at E 1.6 and 651 × 644 at E 2, while the local design remains 648 × 644 at both settings. The tests that cover stock ranges or modes do not establish every required custom size, material combination, view or export, so those rows stay `N`.

| Box | Stock and thickness | Screen design in mm | Local design in mm | Measured issue |
| --- | --- | --- | --- | --- |
| 160010 | E 1.5 | 872 × 336.5 | 872 × 336.5 | E knife residual about 0.043 mm in the saved audit |
| 112310 | E 1.5 | 952 × 439 | 952 × 439 | Knife total differs from UI, score reference matches |
| 15001002 | E 1.5 | 648 × 644 | 648 × 644 | Knife path has a duplicate slot discrepancy, not duplicated locally |
| 10001038 | White350 0.5 | 212.5 × 166 | 212.5 × 166 | Local cut +0.26 mm versus UI |
| 128020 | White210 0.27 | 1001.17 × 767.2 | 1001.17 × 767.2 | Local physical cut about 5391.22 versus UI 5390.09 |
| 150011 | E 1.5 | 590 × 576 | 590 × 576 | The native API curve measured at 20 segments/turn gives 3638.709 versus saved UI 3638.71; high resolution physical path is 3640.19 |
| 361011 | Chipboard 2 | combined design not verified | local 983.6 × 716.2 | Six individual score sets now equal saved geometry, combined spacing unverified |
| 161012 | White350 0.5 | 453 × 220 | 453 × 220 | Local cut about 1939.96 versus UI 1939.6 |
| 151030 | E 1.5 | 620 × 753.5 | 620 × 753.5 | API path cut 5148.99 versus UI 5148.3 |
| 150233 | E 1.5 | 513 × 822 | 513 × 822 | API path cut 5422.80 versus UI 5421.57 |
| 112370 | E 1.5 | 892 × 413.5 | 892 × 413.5 | API path cut 3795.52 versus UI 3794.18 |
| 102012 | White350 0.5 | 377.9 × 282.25 | 377.9 × 282.25 | API path cut 1813.96 versus UI 1813.46 |
| 36201107 | No material selector, t2 | design not displayed | standard sleeve preview | Five-piece geometry unavailable, API rejected this model without charge |

Work already in the branch includes four measured catalogue dies, the Cake tray and lid, 0427 channel and paper profiles, 0217 PHP flute validation, the Flip 81-score set, and Drawer White210 paths. This round adds Manufacture labels for the new presets, limits measured dies to their observed dimensions, aligns 0300 export tests with its presentation format, and labels Sleeve Pen size modes in SVG and PDF. These current edits have no commit or push. The new preset tests pass 34/34. The 0300 focused file passes 19/19 with one existing todo. The full TypeScript check fails in existing audit tests and other shared code, including unrelated comparisons around line 798 of `catalogueMeasurements.ts` and a part type error in `result.ts`. No error was reported on the newly edited lines. `git diff --check` passes.

The saved free API balance was 64 before ten attempts and 55 after nine successful chargeable calls. The Sleeve Pen request was rejected without charge. This round made no API or Pacdora requests. The data pack's full material menus, greyed click proofs, 20-plus size sweeps, full view comparisons, limits, and physical Pacdora export measurements remain open. The FREE Download crown noted in earlier captures was not opened.

### 0427 saved geometry follow-up

Saved API nets for manufacture 315 × 202 × 62 at corrugated t1.41, 1.5, 3.09 and 4.09 now drive the exact measured face outlines, 22 fold segments, four lock holes, bleed and knife paths at those four calipers. The local approximate panel coordinates differed by several millimetres even when sheet bounds matched. Measured design sizes now read 589.91 × 576, 590 × 576, 590.09 × 586 and 590.09 × 592 respectively. Thicknesses between these four measurements still use the existing parametric generator; their complete die coordinates are not checked.

The E1.5 API path length, flattened at the current export precision, is 3640.19 mm. Pacdora's saved UI value is 3638.71 mm. Measuring the same native API curves with 20 segments per full turn gives 3638.709 mm, and the paper t0.5 reference gives 3444.602 mm versus UI 3444.62 mm. The displayed total and high resolution physical length are different measurements of the same source path; no knife edges were changed to force the total. Row 2 is now supported by the saved baseline API and UI data. This does not establish Pacdora's exact length algorithm at every material or custom state.

The saved corrugated t1.5 size sweep also supplies three exact custom dies: manufacture 170 × 80 × 70 produces design 370 × 463 with two lock holes and 20 folds; 220 × 120 × 60 produces 420 × 473 with four holes and 22 folds; 400 × 300 × 100 produces 900 × 813 with four holes and 22 folds. The former local generator used four holes and 22 folds even for 170 × 80 × 70. These exact measured profiles now replace the approximation at only those three states. The 20-plus size checklist row remains not checked.

The 0427 focused test passes 32/32 with its normal command. A fresh whole-project TypeScript run still fails on the same existing audit, catalogue type, result type and stock test errors outside the new 0427 changes; no new 0427 error was reported. No API credit, browser session, commit or push was used for this follow-up. In-app browser access reported unavailable for this chat, so Chrome same-state verification remains not checked.

### Focused verification sweep of the 12 target boxes

The saved data pack and current branch were read again. The target set used here is 112310, 15001002, 10001038, 128020, 150011, 361011, 161012, 151030, 150233, 112370, 102012 and 36201107. The separate 160010 FEFCO 0300 verify-only box was also run. These are local checks of recorded cases, not a fresh Pacdora browser comparison.

| Covered boxes | Focused files | Test result | Outstanding measured issue |
| --- | --- | --- | --- |
| 112310, 15001002, 10001038, 128020 | `fefco0217.test.ts`, `sweet15001002.test.ts`, `cosmeticsJar.test.ts`, `drawerGift128020.test.ts` | 138 pass, 1 expected fail | Sweet E thickness 1.6/2 design area remains the expected fail; baseline cut/read discrepancies above remain open |
| 150011, 361011, 161012, 151030, 150233, 112370, 102012, 36201107 | `fefco0427150011.test.ts`, `rigidMagnetic361011.test.ts`, `cake161012.test.ts`, `catalogueNets.test.ts`, `sleevePen36201107.test.ts` | 75 pass | Catalogue nets are scoped to measured sizes and calipers; Sleeve Pen lacks the five-piece die; Flip combined sheet spacing remains unverified |
| 160010 verify-only | `fefco0300.test.ts` | 19 pass, 1 todo | Full material, custom size and export verification not completed |

The runs used `--testTimeout 60000 --maxWorkers 1` because some existing material sweeps exceed Vitest's five-second per-test default. The 12 target box tests do not establish checklist rows 5–11 or 13–18 in full. The earlier 18-row verdicts above remain unchanged. No additional API request, browser access, commit or push was made during this sweep.

During the test run, the working tree acquired changes to `ProductSeeder.php`, `resources/js/fixtures/products.json` and a new migration for another box. These were not part of this verification work and were not edited or staged here.
