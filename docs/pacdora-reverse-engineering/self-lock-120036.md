# Self-Locking Tray 120036

The local `self-lock-tray` preset at commit `448676c` was checked against
[Pacdora 120036](https://www.pacdora.com/dielines-detail/fefco-0425-tray-with-double-walls-and-locks-dieline-120036)
on 22 December 2026. The signed-in editor used 200 × 150 × 50 mm Manufacture dimensions with
factory flaps. The material controls gave the stock and caliper. The drawing labels confirmed input
and net dimensions. The [normalized drawings](../../resources/js/lib/dieline/reference/self-lock-tray-120036-stocks.json)
record cuts, scores, face outlines and print contours. The SVG margin offsets give the bleed in mm.

The 200 mm wall has two locks on 80 mm centres and the 150 mm wall has two on 60 mm centres.
The [factory profiles](../../resources/js/lib/dieline/styles/selfLock120036Profile.ts) derive rim
and wing allowances from face boundaries, tab depth from the tips and score gaps from the slots.
The 13 paper grades have 24 scores with eight shallow slits. The seven corrugated grades
have 28 scores and eight rounded slots between 5 and 14 mm deep. All use a 5 mm bleed.
The new flat masks apply to the marked preset only. The preview panels and the separate
300 × 200 × 60 mm E-flute proof retain their existing geometry. A-flute was disabled at this size.

## Verified selections

The [tests](../../resources/js/lib/dieline/selfLock120036Stocks.test.ts) select material through the editor
store and compare the resulting DXF against the editor drawing. Both directions must pass
within 0.02 mm, accounting for the 0.001 mm geometry grid and curve sampling.
20 of 20 samples passed. Each custom stock covers one caliper. The last columns give
maximum sampled differences in millimetres, rounded upwards.

| Stock | Caliper (mm) | Net (mm) | Cut | Crease | Bleed |
|---|---:|---:|---:|---:|---:|
| art-200g | 0.2 | 402.6 × 353 | 0.000001 | 0.000001 | 0.000633 |
| art-350g | 0.32 | 402.36 × 353 | 0.000001 | 0.000001 | 0.001213 |
| art-custom | 0.2 | 402.6 × 353 | 0.000001 | 0.000001 | 0.000633 |
| corrugated-b | 3 | 418 × 372 | 0.003272 | 0.000001 | 0.001306 |
| corrugated-be | 4 | 423 × 378 | 0.004104 | 0.000001 | 0.001492 |
| corrugated-c | 4 | 423 × 378 | 0.004104 | 0.000001 | 0.001492 |
| corrugated-custom | 1.5 | 411 × 363 | 0.001915 | 0.000001 | 0.001078 |
| corrugated-e | 1.5 | 411 × 363 | 0.001915 | 0.000001 | 0.001078 |
| corrugated-f | 1.2 | 409 × 360 | 0.001696 | 0.000001 | 0.001228 |
| corrugated-n | 1 | 408 × 359 | 0.001315 | 0.000001 | 0.000750 |
| kraft-190g | 0.26 | 402.48 × 353 | 0.000001 | 0.000001 | 0.001214 |
| kraft-250g | 0.33 | 402.34 × 353 | 0.000001 | 0.000001 | 0.001213 |
| kraft-350g | 0.46 | 402.08 × 353 | 0.000001 | 0.000001 | 0.000139 |
| kraft-custom | 0.5 | 402 × 353 | 0.000001 | 0.000001 | 0.000137 |
| white-210g | 0.27 | 402.46 × 353 | 0.000001 | 0.000001 | 0.001213 |
| white-250g | 0.35 | 402.3 × 353 | 0.000001 | 0.000001 | 0.001213 |
| white-300g | 0.42 | 402.16 × 353 | 0.000001 | 0.000001 | 0.000147 |
| white-350g | 0.5 | 402 × 353 | 0.000001 | 0.000001 | 0.000137 |
| white-400g | 0.55 | 401.9 × 353 | 0.000001 | 0.000001 | 0.000139 |
| white-custom | 0.5 | 402 × 353 | 0.000001 | 0.000001 | 0.000137 |

Changed flap sizes, other dimensions and unmarked designs use the original geometry. The stock
checks cover 2D drawings and DXF output. Assembly and appearance remain unverified.
