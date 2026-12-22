# Local tuck motion checks, 21 December 2026

The baseline was commit `448676c` plus the 21 December working tree immediately before the motion changes. These tests use unmarked saved and custom inputs from [the product fixture](../../resources/js/fixtures/products.json) and [the fold cases](../../resources/js/lib/three/foldCases.ts). They check local motion only. This run has no matched Pacdora animation, selected stock label or observed reference size mode. All values below are millimetres.

| Local input | Length × width × height | Caliper |
|---|---:|---:|
| Square cosmetics jar | 50 × 50 × 45 | 0.5 |
| Face cream open tuck | 65 × 65 × 69 | 0.5 |
| Straight, reverse, snap-lock, auto-lock, auto bottom and window | 100 × 60 × 140 | 0.4 |
| Hanging window | 100 × 40 × 160 | 0.4 |
| Macaron | 60 × 60 × 180 | 0.5 |
| Plain reverse, straight, macaron, auto bottom, windowed gift and five gift variations | 120 × 80 × 40 | 0.4 |

The first ten products also run at the short and tall heights defined in `foldCases.ts`. Twelve combinations use the 100 × 60 × 140 input, both tuck orientations, three bottom styles and both hanger settings. The five plain variants add up to 47 shared tuck cases. The last five gift variations are separate.

## Changes and checks

- The tongue follows the space between its own score and the opposite wall. That space is the box width minus the distance between the lid and tuck scores. In the generic motion the allowance tapers to zero over the final 1% of lid travel. Previously sampled profiles keep their original motion where a separate measured drawing exists.
- The standard long-tab snap retains the 120° milestones at 37.5%, 50% and 62.5%. The notched back presses farther inside before the side flaps and front tongue return. This clears a crossing seen during the 65% transition. The measured 102010 and short-tab profiles keep their earlier keys.
- On shallow crash-lock cartons where the half-width flap reaches the wall height, the hooks now straighten over the final 15° of the long flap. A finer sweep of the 120 × 80 × 40 example had detected a 1.533 mm penetration at 69.8%.
- [Shallow gift cartons](gift-tuck-20261221.md) close the bottom flaps in sequence. The two-lid model seats the front lid first. The roof model folds its seam before the gussets and wings move inside. Measured catalogue drawings return before these stage changes.

The [tuck regression](../../resources/js/lib/three/tuckInsertion.test.ts) and [gift regression](../../resources/js/lib/three/giftTuckMotion.test.ts) sample 501 positions on representative inputs. The local sweep used the existing collision checker defaults of 0.5 mm plane tolerance and 1.5 mm inside margin. All 47 shared tuck cases plus four shallow gift variations passed both the original 101-position check and a 501-position sweep. Comparison with the pre-change drawings preserved the cut, scores, bleed, panel geometry and endpoint transforms.

## Remaining custom-size mismatch

The unmarked **120 × 80 × 40 mm** `tuck-tongue-inserts` sample fails at closure. Resizing the archived 302 mm design leaves a 7.112 mm front slot against an 18.598 mm tongue hinge. The four base flaps now clear each other. The upper tongue still crosses Cover 2 in the closed position and the original full-motion test remains active. A timing change cannot admit a rigid tongue through that opening. No clasp, knife or score has been removed. This custom size needs a tooling decision or a measured same-size drawing. The [110810 catalogue measurements](gift-tuck-20261221.md) at 302 × 102 × 153.5 are separate.
