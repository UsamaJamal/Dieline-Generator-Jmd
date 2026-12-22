# Window gift and buttonhole ampoule cartons • 21 December 2026

On baseline `448676c`, the signed-in Pacdora editor was read in Manufacture dimensions with default flap settings. The [Barbie gift box 102630](https://www.pacdora.com/dielines-detail/barbie-gift-box-template-dieline-102630), slug `barbie-gift-box`, opened at the local size 120 × 60 × 180 mm. The [Buttonhole Ampoule Box 10201104](https://www.pacdora.com/dielines-detail/buttonhole-ampoule-box-dieline-10201104), slug `buttonhole-ampoule-box`, opened at 45 × 45 × 60 mm. Its default White 350 g sheet was 192.5 × 150.75 mm. After entering the local 44 × 39 × 60 mm, the drawing showed 178.5 × 139.75 mm on the same white stock. All subsequent ampoule samples used the local size.

The [sheet register](../pacdora-sheets-2026-12-21.csv) records 18 and 16 stock settings respectively. White 210, 250, 300, 350, 400, Kraft 190, 250, 350, and Art 200, 350 paper grades use 0.27, 0.35, 0.42, 0.5, 0.55, 0.26, 0.33, 0.46, 0.2 and 0.32 mm. N and F on Ampoule both gave 1 mm, with F constrained to 1–1 mm. The custom paper samples were set to 0.5 mm. The custom corrugated samples were 1.5 mm for gift and 1 mm for ampoule.

## Drawing observations

The selected grade and the visible SVG were read after redraw. Sheet edges, tuck shoulders, round reliefs and the window and thumb opening came from the blue cuts. Red lines gave twelve score runs per template. In thin ampoule stock the lid and dust flap scores meet. The editor preserves their individual runs. Green path translations showed 3 mm bleed on the ten named paper grades and 5 mm on corrugated board. The unprinted glue flap is excluded. On Ampoule, selecting custom paper after corrugated preserved a 5 mm bleed. The fresh paper profile uses 3 mm and manual bleed settings take precedence.

The gift carton shortens both lids by the shoulder drop. Its 90 × 140 mm window with 6 mm corners stays centred on the front. Ampoule has one lid and a 9 mm thumb arc. Its bottom tongue narrows by the caliper while the receiving opening stays fixed. The two templates differ in relief radii on 0.42 and 0.46 mm paper. See `windowAmpouleMeasured.test.ts` for measured coordinates and `styles/measured-window-ampoule.ts` for the table and construction.

## Verification scope

Tests compare sampled controls and extents on the local 0.001 mm panel grid, allowing 0.0005 mm rounding. Fold matrices for open, half and closed positions are checked locally. Alternative sizes, inside/outside dimensions and matched 3D camera views remain unverified. Only fresh standard profiles at these sizes and recorded calipers use the measured geometry. Manual structural changes and prior designs retain the existing generator.

[Measured editor layers](../../resources/js/lib/dieline/reference/paper-editor-20261221.json) retain each selected stock and caliper, including the margin after a stock change. [Export comparisons](../../resources/js/lib/dieline/paperEditorOverlay.test.ts) passed for 18 Barbie Gift settings and 16 Buttonhole Ampoule settings. They check the open slits, window or thumb opening, 12 scores and complete margin in both directions at 0.02 mm. An early 0.5 mm Custom White reading on 10201104 retained the previous 0.2 mm outline. Two repeat selections confirmed the 139.75 mm cutting height. The stale reading was discarded.
