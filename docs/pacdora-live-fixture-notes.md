# Pacdora live fixture notes

Checked on December 18, 2026 in the desktop Chrome editor. These observations supplement the template map, not a catalogue-wide sign-off.

## 151010 · FEFCO 0409

[Reference editor](https://www.pacdora.com/dielines-detail/custom-dimensions-hexagonal-flip-top-boxes-flip-top-dieline-151010), Manufacture dimensions, 305 × 202 × 62 mm. All titles include a generic site shell; exact template is identified by URL ID and the drawn net. Entered dimensions were unchanged for every material. The crease-to-crease spine remained 62 mm; the cuts, layer offsets and flat size changed.

| Selected stock | Board mm | Overall width × height mm | Fold-line offset mm | Second layer mm |
| --- | ---: | --- | ---: | ---: |
| E-flute | 1.5 | 590.5 × 433.5 | 1.5 | 3.75 |
| B-flute | 3 | 591 × 438 | 3 | 7.5 |
| C-flute | 4 | 591.5 × 441 | 4 | 10 |
| White paperboard 350 g | 0.50 | 590.2 × 430.5 | 0.5 | 1.25 |
| Kraft paperboard 350 g | 0.46 | 590.16 × 430.38 | 0.46 | 1.15 |

Layer paths are compared after aligning the original DXF CUT bounds to the local cut origin and sampling curves in millimetres. E uses the checked-in reference; B, C, white and kraft use fresh same-settings DXF exports. Across these five references, maximum bidirectional path error was 0.000679 mm for cut, 0 mm for crease and 0.003646 mm for bleed. The regression tests assert measured dimensions and keep manual flap overrides. Do not extrapolate exact path fidelity to different template dimensions, size modes, or unmeasured flutes.

## 151011 · FEFCO 0410 Five Panel Folder

[Reference editor](https://www.pacdora.com/dielines-detail/fefco-0410-five-panel-folder-boxes-5pf-dieline-151011), Manufacture dimensions, 300 × 200 × 50 mm. At E 1.5, B 3, white 0.50 and kraft 0.46 mm, the displayed sheets were respectively 400 × 527.25, 400 × 529.5, 400 × 525.75 and 400 × 525.69 mm. Fold offset followed the board and the template showed 5 mm default bleed in every measured case. The correction is specific to this style. The overall cut size and explicit bleed overrides are preserved. The retrieved E-flute drawing also matches all 12 crease and bleed segments; its cut comparison differs by at most 0.012843 mm at sampled slot arcs. Both 0409 and 0410 DXF exports include a separate BLEED layer when bleed is nonzero.

## 200010 · Standard RSC shipping carton

[Reference editor](https://www.pacdora.com/dielines-detail/custom-dimensions-cartons-0201-dieline-200010), Manufacture dimensions, 300 × 200 × 150 mm. At E-flute 1.5 mm the original local cut was 1044.5 × 351 mm, not just a rounded label. The verified profile matches the 1044 × 351 mm reference, including the rounded slot ends, full short-side folds, and 5 mm stepped bleed. Export comparison maxima: cut 0.007289 mm, crease 0.000214 mm, bleed 0.000080 mm. The B-flute 3 mm comparison remains 1044 × 352 mm on both previews. Open, half and closed previews were inspected at B-flute; this is not raw B-flute DXF or other thickness verification.

## Still open

- Mailer 150010: at matching 315 × 202 × 62 mm Manufacture dimensions, local and Pacdora overall sheets differ for E, B, white and kraft. Local default inputs for Standard Mailer are inside dimensions, so measuring at equal text input alone does not compare the same mode.
- Closed 3D appearance and new reference exports should be checked box by box. A valid local assembly does not certify Pacdora appearance.
