# Tree-shaped Holiday Box (Pacdora 181600)

- Local slug: `tree-shaped-holiday-box`; style: `tree-holiday`. Default 180 x 200 x 60 mm, Manufacture size, white 350 g.
- Page: Pacdora template 181600. Reference: `resources/js/lib/dieline/reference/tree-181600.json` (DXF, 2026-12-23) and
  `resources/js/fixtures/dielines/knife-181600.json` (its project/knife answers, 2026-12-30), checked by `knife-181600.test.ts`.

## Pacdora's own drawings, 91 sizes and boards (2026-12-30)

Cut and crease agree within 0.06 mm at all 91 (50 to 600 mm, 0.2 to 3 mm). The rules are in `treeHoliday181600.ts`:

- L1 is the opening of the trunk in the base line, `round(L/3)`, not the body's height as taken before; L2 `round(1.2 L1)`; W1 30 at every size.
- The lid's tree is 2 mm larger each way, its trunk 1 mm longer; its band is 30 high at every size.
- Glue flaps on slopes and legs (G1) 15 high, less where the leg is too short; round the trunk (G2) 15, at most half of L1. All are mitred by the angles.
- The base is at most 1/0.6 of the height: a lower tree is raised (`pacdoraFormSize`).
- The gap between the pieces on the sheet is 10, 15, 30 or 40 mm, by the length.

## Unverified

- Where the gap's steps lie between the lengths read (90 to 108, 198 to 210.7, 450 to 540 mm).
- The greatest G1 of a tree wider than about its height is fitted, not derived; the greatest G is read under 30 at one size only.
- Sheets with an edited Details field, inner and outer size modes (Pacdora's answers give the same size for all three), 3D against Pacdora.
