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

## 150010 · Standard Mailer (December 18 baseline)

[Reference editor](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010), 315 × 202 × 62 mm in **Manufacture** mode. The local generator's entered inside dimensions were converted to achieve the same local knife dimensions. The spine is 62 mm in all three downloaded Manufacture references; it is not the source of the mismatch.

| Stock | Thickness mm | Pacdora flat W × H mm | Local flat W × H mm | Evidence |
| --- | ---: | ---: | ---: | --- |
| E-flute | 1.5 | 576 × 590 | 577.5 × 591.5 | Manufacture DXF |
| B-flute | 3 | 585 × 590 | 586 × 593 | Manufacture DXF |
| White paperboard 350 g | 0.50 | 566 × 590 | 572.3 × 590.6 | Manufacture DXF |
| Kraft paperboard 250 g | 0.33 | 566 × 589.83 | 572.8 × 590.6 | Live sheet dimensions only |

The E reference's side slots are 35 mm rather than the local 40 mm. E and B references have two side rollover creases per side; white paperboard has one. Matching only the overall dimensions and crease counts left sampled cut deviations of 4.39–4.55 mm and crease deviations of 1.00–2.02 mm in an exploratory, uncommitted correction. Fix the cutouts, tabs, corners and side rollover geometry together. Check the resulting 3D fold and keep Inner mode separate from Manufacture mode.

The B Manufacture reference has SHA-256 `aba4dd1d4b6e8f80426ae827d39df281ce9aac6e99181fd4785b4bdfca2c8288`, whereas the distinct B Inner export at the same entered numbers has SHA-256 `5264f8033910c82d30450507a7c2bed46abe9dc9fec50a1a58d031e1b0a39eb0`. Do not substitute the second export for the first. The originals are not included in this repository.

### December 22 follow-up on the library preset

The new `mailer-box` preset uses [150010](https://www.pacdora.com/dielines-detail/custom-dimensions-flip-top-boxes-mailer-dieline-150010) at **300 × 200 × 60 mm Inner**. Measurements were taken against the working tree based on `448676c2136601f48f154ec0a17b9d533dd667e1`. The Chrome editor showed the stock, thickness and mode. The drawing labels confirmed the entered dimensions after each change. The default flap dimensions were derived from face edges, scores and lock cutouts. The translation of the print outline gives the bleed in millimetres.

[Normalized readings](../resources/js/lib/dieline/reference/mailer-150010-inner.json) record each stock separately. On thin paper the four outer tab roots start 0.5 mm inside the ends indicated by the artwork masks. On E at 1.5 mm the resulting knife measures 315 × 202 × 62 mm. The editor keeps the Inner drawing when this knife size coincides with an archived Manufacture reference.

[The regression test](../resources/js/lib/dieline/mailer150010Stocks.test.ts) selects each measured stock and compares the resulting DXF against the reference drawing in both directions at 0.02 mm. This tolerance covers curve sampling and three-decimal path serialization. Saved unmarked designs, changed dimensions, altered flap geometry and other calipers retain their existing generator. Consult the [stock register](pacdora-dieline-checks-2026-12-21.json) for the individual results.

## Still open

- Mailer 150010 assembly and unmeasured size or material settings.
- Closed 3D appearance and new reference exports should be checked box by box. A valid local assembly does not certify Pacdora appearance.
