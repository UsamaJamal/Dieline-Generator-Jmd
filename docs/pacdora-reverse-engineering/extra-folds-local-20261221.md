# Local closure and tab checks on 21 December 2026

The baseline was commit `448676c` with the working tree captured before each change. These checks use [the local seeds](../../resources/js/fixtures/products.json) and [the generated test inputs](../../resources/js/lib/three/foldCases.ts). The [template map](../pacdora-template-map.csv) records the source URL for each ID. The [unmapped list](../pacdora-unmapped-products.csv) explains why 310260 is outside the supplied 88. None of the local checks establishes Pacdora parity or adds a verified material.

Dimensions below are the actual millimetres in BoxParams. The local samples specify neither editor size mode nor stock ID, so both remain unverified. The flap controls are absent. The 0427 and Sweet rows select only their named option. Every other sample uses the default options.

| Local sample | Source ID | L × W × H in mm | Thickness in mm | Construction |
|---|---|---|---:|---|
| mailer-box | 150010 | 300 × 200 × 60, 27, 120 | 1.5 | corrugated |
| plain mailer | 150010 | 220 × 160 × 70 | 1.5 | corrugated |
| fefco-0427-roll-end-tray | 150011 | 315 × 202 × 62, 28, 124 | 1.5 | corrugated |
| sweet-box | 15001002 | 315 × 202 × 80, 36 | 1.5 | corrugated |
| inserts-dividers | 310260 | 52 × 52 × 150, 68, 300 | 1.5 | folding |
| self-lock-tray | 120036 | 200 × 150 × 50, 100 | 0.5 | folding |
| double-snap-lock-auto-bottom-flip-top-box | 153080 | 306 × 201 × 61, 27, 122 | 1.5 | folding |
| plain double-snap-lock and inserts-dividers | 153080, 310260 | 120 × 80 × 40 | 0.4 | folding |
| plain buttonhole-ampoule and hook-window | 10201104, 102622 | 120 × 80 × 40 | 0.4 | folding |
| plain fefco-0409, fish-hang and house-gift | 151010, 189020, 113000 | 120 × 80 × 40 | 0.4 | folding |
| plain insert-covered, insert-support and tray-handles | 310270, 310140, 120290 | 120 × 80 × 40 | 0.4 | folding |

## Checks on the 27 corrected cases

The existing [clash test](../../resources/js/lib/three/foldCollisions.test.ts) checks 101 poses with its existing tolerances. The local comparison also sampled 501 poses. Both matter because the corner jump check compares successive states. The 27 mm snap box crossed the floor at the coarser sampling interval and its final ear height is now tested directly. The local geometry comparison kept cut, crease, bleed, panel boundaries, holes, slits, hinge lines and net extents separate from motion. The design parameters remain unchanged.

- [Mailer](../../resources/js/lib/dieline/mailer.test.ts) seats each affected return at the slot centre. The wall on the 220 mm fixture drops 72.775 mm from a 5 mm rim to a 5 mm slot. Travelling 2.5 mm toward the wall calls for a final crease angle of 90° + atan(2.5 / 72.775) = 91.96747706544858°. The checked-in fixture changes only the final angle and last curve key on each side. Captured 150010 extents retain their previous path.
- [Divider](../../resources/js/lib/dieline/insertsDividers.test.ts) uses the actual corner angle to keep the strip joined to the neighbouring wall at both ends, even for unequal tabs. Reflecting the corner across the line between the anchors gives a turn of twice atan2(R sin θ, L + R cos θ) for tab lengths L and R. The return turns through −θ.
- The [custom closure regression](../../resources/js/lib/three/customReturnMotion.test.ts) checks the curved tongue joints and clearances. In the shallow ampoule, the 1.5 mm setback leaves a 1.1 mm radius and a 0.4 mm wall allowance. In the hanging box the 0.6 mm radius leaves 0.4 mm at the bottom and 0.8 mm at the top for the extra hanging ply. Both retain the original score lines.
- The 153080 dust flaps turn before the end walls. Both returns lower vertically and each lid closes after the ears have turned in. The 27 mm version alone in this set has overlength ears. Its 29.123 mm ear turns 118.884337° to end 1.5 mm above the floor. The 61 mm source keeps the original closed angles.
- Single-score 120036 returns take turns and align vertically before the tips enter their 7 mm slots. The thin 310270 end wall folds back before sliding upright into the tube. The last 30° of band travel raises its tabs through the slots. These motions retain their original final poses.
- For the short 151010 the overlap waits for the cover. The compressed 189020 back flaps wait for the walls. The 113000 base flaps and the 120290 opposing tabs take turns. The 310140 front waits until the shelf clears its path.

## Two unsupported custom dimensions

- **151011, five-panel-folder tall** at 400 × 120 × 160 mm in 3 mm corrugated board. A 163 mm corner flap extends 43 mm beyond its 120 mm span. The lid front intersects the projecting flaps at closure by 38.5 mm. The cut needs an approved shorter corner flap or a different size.
- **110810, plain tuck-tongue-inserts** at 120 × 80 × 40 mm on 0.4 mm folding stock. The 7.112 mm receiving slot cannot take the 18.598 mm tongue hinge. See [the other tuck checks](tuck-insertion-local-20261221.md).

Both inputs remain in the clash test and are unverified. Their cut paths and closed fits are unchanged.

The full local clash file had 280 passes and these two failures. That includes 274 of the 276 product and custom cases and six checker and tuck tests. All six additional tests in `customReturnMotion.test.ts` passed. Run the two files with `node_modules/.bin/vitest run --maxWorkers=1 foldCollisions.test.ts customReturnMotion.test.ts`.
