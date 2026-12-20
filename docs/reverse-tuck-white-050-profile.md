# Reverse Tuck 100010: measured white-board 2D profile

This candidate is not installed in the editor or the 3D pipeline. The dedicated
`generateMeasuredReverseTuck2D` entry point requires explicit selection of
`100010-white-paperboard-050-manufacture-v1`, `white-paperboard`, and
`manufacture`. Only seven exact millimetre manufacture tuples at 0.50 mm are
accepted. It does not accept alternate options, custom flaps, inside/outer
dimensions, or values close enough to round to a measured tuple. Normal
`generateDieline` behavior and existing saved designs are not changed.

The structural inputs are from six independent Kartox supplier drawings for
100010 (KPW101–KPW106) and one asymmetric Bol supplier drawing. The supplier
sheets are all labelled white board, not kraft. They do not establish Pacdora's
live options, general sizing rules, other stock, production tolerances or 3D.
No vendor vectors are embedded.

```sh
npx vitest run resources/js/lib/dieline/reverseTuck100010.test.ts
node scripts/compare-reverse-tuck-white-050.mjs /path/to/measured/supplier.pdf
```

The second command requires Python 3 with PyMuPDF, and accepts only the seven
known PDF hashes. The PDF cut/crease/bleed are normalized to millimetres and
compared independently against the actual DXF exporter. Across the seven,
maximum bidirectional sampled discrepancies are 0.010599 mm cut, 0.001583 mm
crease and 0.004151 mm bleed at the fixed 0.02 mm comparison threshold.

For a future UI adapter, use the active material identity and normalize the
actual manufacture selector without rounding input dimensions. Do not expose
this named profile for any size/stock absent from the evidence. If the profile
is not available, show that state clearly rather than advertising a verified
output. Keep QA results at the exact tested settings.
