# Custom Dimensions Inserts / Dividers 310370

[Pacdora template 310370](https://www.pacdora.com/dielines-detail/custom-dimensions-inserts-dividers-dieline-310370) and the local `custom-dimensions-inserts-dividers-310370` editor were compared in the browser. The reference opens in Manufacture mode at 200.6 × 200.6 × 40.6 mm on 350 g white paperboard, 0.5 mm thick. The cut sheet measures 683.2 × 501.4 mm. The old local catalogue default opened on 1.5 mm E-flute. Fresh selections now use the observed paperboard setting.

The [reference fixture](../../resources/js/fixtures/dielines/inserts-dividers-310370-200.6x200.6x40.6-reference.dxf) retains the manufacturing layers from the supplied `inserts_dividers_200.6×200.6×40.6_mm.dxf`. The supplied file declares millimetres and has SHA-256 `48803ac87084f5e57662370295b16067dc8394ccc16da38d099b111506506824`. It contains 50 straight and 20 curved cut entities, 22 straight scores and 22 bleed segments.

The comparison at the reference size and caliper found reversed 1.15 mm relief arcs at six wing junctions, two missing mitres on the left tabs, and a round opening that was faceted and 0.3 mm off centre. The cut calculation now follows those measured features while keeping the existing fold positions and 3 mm reference bleed.

Pacdora's Info cut length reads 3711.07 mm while the supplied DXF cut entities sum to 3712.69 mm, a 1.62 mm difference. The geometry is kept exactly as the DXF draws it; it is not distorted to force the cut-length label to match, so this difference is documented rather than fixed.

Material list (Pacdora, in sequence): White 210/250/300/350/400g on; Kraft 120g greyed, Kraft 190/250/350g on; Art 200/350g on, custom art on starting at 0.2 mm; corrugated N/F/E/B flutes and custom corrugated (0.8-3 mm) on; C/BE/A flutes and BB/BC/AB double-wall grades are shown greyed, not hidden, on this box only. Custom white and custom kraft were not checked. Flap Details at the reference size: W2=160, C=20, W4=40.5, r=60, offset=0.5, bleed=3 mm.

Run `npm test -- inserts310370.test.ts` to regenerate the DXF and compare cut, crease and bleed within 0.02 mm in both directions. The tolerance covers CAD export rounding and the conversion of curves to line segments. The largest sampled distances against the original DXF were 0.0091 mm on cut, 0.0004 mm on crease and 0.0005 mm on bleed. The full layer comparison covers this supplied size and caliper. Other stock and size combinations require their own geometry reference. Folding appearance was not compared.
