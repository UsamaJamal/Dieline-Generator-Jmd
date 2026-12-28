# Drawer Gift Box — Pacdora 128020

- URL: https://www.pacdora.com/dielines-detail/custom-dimensions-tray-boxes-dieline-128020
- Local slug/style: `drawer-gift-box` / `drawer` with `drawer128020` flag
- Generator: `styles/drawerGift128020.ts` over `styles/drawer.ts`
- Pacdora account is **FREE** (not premium). Fixed-grade thickness is
  locked; Details advanced parameters are locked. Flap basic only.
- Updated 2026-12-28 from live Pacdora reads (wait >=5s after every
  material click, >=7s after mode clicks; delayed selection). This
  supersedes the 2026-12-24/25 readings below where they conflict:
  the default stock, the material list, the size-mode semantics and
  the die totals all changed on re-read. Never guess a number; what
  was not read is under "Not checked".

## Default (proven 2026-12-28)

Manufacture 341.6 x 241.6 x 61 mm, **White 210 g, t0.27 locked**
(local preset/materialFor/seeder fixed from the old White 350 g
default; migration `2026_12_28_161500` run and Abdullah hard-refresh
fresh-open verify still pending). Bleed paper 3 mm, corrugated 5 mm.
Pacdora display truncates to 2 decimal places (local display scoped
to match; geometry untouched).

| State | Sleeve | Tray/drawer | Inner | Outer |
| --- | --- | --- | --- | --- |
| White 210 g t0.27 (default) | 342.11 x 639.97 | 649.06 x 549.06 | 300.76 x 200.76 x 60.46 | 342.11 x 242.92 x 61.78 |
| White 350 g t0.5 (selected) | 342.5 x 640.2 | 648.6 x 548.6 | 300 x 200 x 60 | 342.5 x 244 x 62.4 |
| Art 200 g t0.2 (local) | 342 x 639.9 | 649.2 x 549.2 | — | — |
| B-flute t3 (local) | 346.6 x 662.2 | 643.6 x 543.6 | 291.6 x 191.6 x 55 | 346.6 x 255.6 x 69 |

Combined design area: White 210 g 1001.17 x 767.2, White 350 g
1001.1 x 767.2, B-flute 1000.2 x 783.7. Sleeve length follows
L + outer-length offset(t) at the proven anchors.

## Materials

Enabled (17): White 210/250/300/350/400 g, Kraft 190/250/350 g +
custom, Art 200/350 g + custom, corrugated N/F/E/B + custom.
Greyed locally (15, census ON17/GREY15): Kraft 120 g, White custom,
and corrugated C/BE/A/BB/BC/AB/AC/AA/BCB/BAC/BAA/ACA/AAA.
White 120/190/230 g are absent/none, not in the greyed census.
Pacdora greyed click-proof is only **1/15** (Kraft 120 g, click +
>=5s wait, unchanged); the remaining 14 (13 corrugated rows plus
White custom) still need click-proof, wait >=5-8s each
(absent vs below-fold unresolved).
Fixed grades are thickness-locked on the FREE account (White 210 g
t0.27, White 350 g t0.5 NOT ENABLED); custom/flute ranges are
separate and the per-material same-state sweep is pending.

## Size modes: reinterpret (proven)

Inner/Outer do **not** convert: entered fields stay
341.6 x 241.6 x 61 and the geometry changes (delay >6s).
Outer (White 350 g): arrows 540.6/632.6/642.1, L5 120 — local exact.
Inner (White 350 g): arrows 600.2/735.4/700.2/384.1, G15 GG35
L5 142. Manufacture White 350 g entered directly at the Inner
effective size 383.2 x 283.2 x 62 also reads G15 GG35 (live
2026-12-28), with baseline 341.6 x 241.6 x 61 at G12 GG25 — so
the allowance jump follows effective size, not mode. Which axis
drives it, where the threshold sits, and whether thickness moves
it are unproven. Local geometry therefore carries G15/GG35 only
as an exact-state anchor at 383.2 x 283.2 x 62 / t0.5 (sleeve
735.4, tray 700.2 x 600.2 exact there; every other size keeps
12/25). Cushion/spacing/lock/combined at the large state are
uncaptured — the anchor's internal allocation follows the
existing stack/sleeveTop model. Next capture: single-axis L/W/D
isolation + just-below/above threshold, flap-basic all five +
combined arrow at the large state, baseline restore each time.
A White 210 g Inner read only decides L5 141-vs-142.
Manufacture restore is exact (White 350 g arrows
548.6/640.2/648.6/342.5, G12 GG25 L5 121 cushion 20 spacing 10).

## Flap basic and die

G12 side panel glue, GG25 sleeve glue (top), L5 121 cushioning wall
end flaps (= round(W/2) at the proven 121/120/142 points),
cushion 20, tray-to-sleeve spacing 10, bleed 3/5. Deep flap
groups, codes beyond basic, editable fields and min/max are not
checked (FREE locked).
Die at White 350 g, SVG segment-diff: straight lines segment-exact,
crease 6708.15 exact, local cut 5394.6 vs Pacdora SVG geometry
5394.82 (stat 5393.69; arc approximation). Die totals at t0.27 are
not checked. The floor arrow label is the Manufacture length
341.6 while the floor geometry span is 340.6 — do not widen
geometry to match the label.

## Exports (mismatch proven, not fixed)

Local sheet White 210 g 1037.17 x 803.2 / White 350 g
1037.1 x 803.2 vs Pacdora White 350 g 1193.1 x 1050.73; Pacdora
White 210 g sheet unmeasured. Measure 8 files FREE
(SVG/DXF/AI/PDF x dims on/off) before any presentation patch; do
not copy sheet constants from another box. Export size-kind labels
follow the entered mode (Manufacture/Inside/Outer).

## Not checked

G15/GG35 band driver axis/threshold/thickness dependence and
large-state cushion/spacing/lock/combined (capture above); Pacdora
greyed clicks remaining 14/15; per-material sweep of the enabled
17 and custom/flute thickness ranges; custom sizes 20+ sweep,
second board, thickness steps; size limits and side-to-side limits
on two boards; exports presentation measure (local dims toggle is
wired, default on; Pacdora FREE dialog/crown unmeasured); safe
area; Flap
Details deep groups/min/max; 3D (no 3D focus); PC vitest/tsc/
phpunit; migration run; Abdullah hard-refresh fresh White 210 g
verify. Catalogue picture status also to confirm.

**Not clear/complete.** Do not mark this box fully Pacdora-matched
until the list above is read and verified same-state in Chrome.
No commit/push without Abdullah's word.
