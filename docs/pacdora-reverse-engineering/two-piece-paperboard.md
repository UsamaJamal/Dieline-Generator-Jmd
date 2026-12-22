# Drawer 128030 and Telescopic 161015

Reviewed on 2026-12-21 against 448676c. The measurements below came from the supplied Pacdora session notes, comparison sheet and direct readings of the rendered drawer on all nine enabled grades. All measurements are in mm. Pacdora exports and 3D views remain unverified.

## [Drawer 128030](https://www.pacdora.com/dielines-detail/custom-dimensions-sleeve-box-tray-boxes-dieline-128030)

### Manufacture, 201.6 × 101.6 × 50.6

Signed-in Pacdora editor readings on 2026-12-21 for local `drawer-box`. The test uses the standard folding variant with no custom flaps or options. Separate editor flap settings and numeric remote stock IDs were not recorded. The table uses local stock slugs and the measured thickness t. The generator receives dimensions and caliper, so the same geometry applies to a custom board with identical inputs.

The local result in `drawer128030.test.ts` matches these rendered sheet, floor and fold measurements. Coordinates start at the upper left of the combined sheet and increase to the right and down. H2 and H1 give the left endpoints of the back lock and inner folds. L2 and L1 give the lower endpoints of the left lock and inner folds.

| Stock | t | Sheet W × H | Sleeve H | Floor X, Y | H2 X | L2 Y | L1 Y | H1 X |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kraft-250g | 0.33 | 656.94 × 426.345 | 327.39 | 115.87, 208.875 | 116.93 | 309.085 | 309.615 | 116.07 |
| kraft-190g | 0.26 | 657.08 × 426.24 | 327.18 | 115.94, 208.70 | 116.76 | 309.22 | 309.63 | 116.09 |
| kraft-350g | 0.46 | 656.68 × 426.54 | 327.78 | 115.74, 209.20 | 117.26 | 308.82 | 309.58 | 116.04 |
| art-200g | 0.20 | 657.20 × 426.15 | 327.00 | 116, 208.55 | 116.60 | 309.35 | 309.65 | 116.10 |
| art-350g | 0.32 | 656.96 × 426.33 | 327.36 | 115.88, 208.85 | 116.92 | 309.09 | 309.61 | 116.08 |
| white-210g | 0.27 | 657.06 × 426.255 | 327.21 | 115.93, 208.725 | 116.77 | 309.215 | 309.635 | 116.08 |
| white-250g | 0.35 | 656.90 × 426.375 | 327.45 | 115.85, 208.925 | 116.95 | 309.075 | 309.625 | 116.05 |
| white-300g | 0.42 | 656.76 × 426.48 | 327.66 | 115.78, 209.10 | 117.12 | 308.94 | 309.61 | 116.03 |
| white-350g | 0.50 | 656.60 × 426.60 | 327.90 | 115.70, 209.30 | 117.30 | 308.80 | 309.60 | 116 |

The tray starts at X 0. A 20 mm gap separates it from the 203.6 mm sleeve starting at Y 0. The sleeve scores fall at Y 52.1, 155.2 + t, 207.3 + 2t and 310.4 + 3t. The 16 mm glue flap retains its 15° taper. The corrected Kraft 250 sleeve height resolves the previous 0.68 mm excess. The floor starts at X 116.2 − t and Y 208.05 + 2.5t. The locks are 15 mm deep. The full corner diagonal measures 48 mm on Art 200 and 47 mm on the other eight grades. These relationships apply only to the table above.

### Corner cuts and lock perforations

Kraft 250 and White 300 show a 24 mm diagonal cut from the floor corner followed by a score to 47 mm. The remaining long and short lock end creases measure 20 and 10 mm respectively. The centre uses 2.5 mm cuts separated by 2.5 mm gaps. The measured counts leave less than a full gap at each end. The optional per-panel count preserves the legacy spacing for all other layouts.

| Stock | Back lock Y | First and last of 32 cuts, X | Left lock X | First and last of 16 cuts, Y |
| --- | --- | --- | --- | --- |
| kraft-250g | 108.005 | 137.92–140.42, 292.92–295.42 | 15 | 220.925–223.425, 295.925–298.425 |
| white-300g | 108.32 | 137.83–140.33, 292.83–295.33 | 15 | 221.15–223.65, 296.15–298.65 |

Local tests exercise editor store stock changes, panel positions, Details arrows, fold transforms at open, half and closed, and selected SVG and DXF checks. The other seven grades' corner cut lengths and perforations remain unverified. So do complete corner outlines, ears, slits, bleed, browser preview refresh, comparison with a Pacdora export and 3D fit.

### Earlier local drawer references

The following two folding drawer fixtures have their own dimensions and calipers. Their stock IDs, size modes and source template IDs are unknown. They do not count toward 128030 coverage. Custom flap settings and window variants bypass these allowances.

- The 250 × 179 × 44, 0.5 mm fixture in `drawerBox.test.ts` specifies 25 mm creases at the ends of the long lock strips and a perforated centre. The short strips remain creased throughout.
- The 85 × 40.6 × 20.6, 0.5 mm fixture in `drawerMeasurements.test.ts` expects a 19 mm corner diagonal at the displayed precision. The two-thirds reach used by the local Details measurement now drives both halves of each corner at that setting.

## [Telescopic 161015](https://www.pacdora.com/dielines-detail/telescopic-box-dieline-161015)

This is the earlier comparison. The [subsequent live measurements](telescopic-161015.md) identify the deeper left piece as the base and the shallower right piece as the lid and resolve the Kraft 250 part dimensions in the new catalogue preset.

Local lid-base-box, 100 × 100 × 30, Kraft 250 gsm (kraft-250g, 0.33). Flap settings were not independently recorded. The comparison sheet records the following two distinct modes.

| Mode | Lid | Base |
| --- | --- | --- |
| Inside | 222.66 × 222.00 | 198.06 × 197.40 |
| Manufacture | 219.34 × 219.34 | 196.34 × 196.34 |
| Local Inside | 221.98 × 221.98 | 219 × 219 |

The external bounds alone do not establish which walls and return folds should move. The base discrepancy exceeds 20 mm. These initial measurements alone were insufficient to change the tray geometry.
