import type { BoxParams, DielineResult } from '../../../types/design';
import { generateDrawer } from './drawer';

/**
 * Pacdora 128020 Drawer Gift Box: folding drawer tray plus sliding sleeve.
 * Default catalogue size 341.6 x 241.6 x 61 mm, white 210 g (0.27 mm,
 * Pacdora default stock per Abdullah screenshot 2026-12-28),
 * Manufacture dimensions. Geometry below was also calibrated at
 * white 350 g (0.5 mm), which stays selectable. Pacdora combined design area at that size is
 * 1001.2 x 767.2 mm in art custom (0.2 mm) and 1001.1 x 767.2 mm in white
 * 350 g, both at 3 mm bleed, and 1000.2 x 783.7 mm in B-flute
 * (3 mm) at 5 mm bleed. Those combined sizes are the cut bounds
 * themselves (overallSize); the bleed outline grows beyond them. Details labels read live 2026-12-25 map the flap
 * codes (below): sleeve glue GG 25, tray-to-sleeve spacing 10,
 * cushioning side wall 20 (the rim that insets the 300 x 200 cavity),
 * cushioning end flaps L5 121 and side panel glue flaps G 12; the
 * wall stack/stagger in drawer.ts reproduces the combined sizes.
 * Crease 6708.15 exact and cut 5394.6 vs Pacdora SVG 5394.82
 * (segment-diff 2026-12-28). Materials live 2026-12-28 (FREE
 * account): white 210/250/300/350/400 g (fixed grades locked,
 * 350 g at 0.5), kraft 190/250/350 g + custom, art 200/350 g +
 * custom, corrugated N/F/E/B + custom selectable; kraft 120 g
 * greyed (click-proven), C/BE/A and double/triple-wall greyed
 * locally, Pacdora click-proof for those still pending.
 */
export const DRAWER_GIFT_128020 = {
    pacdoraId: 128020,
    slug: 'drawer-gift-box',
    size: [341.6, 241.6, 61] as const,
    material: 'white-210g',
    thickness: 0.27,
    /** Bleed by stock class: paperboard 3 mm, corrugated 5 mm. */
    bleed: { paper: 3, corrugated: 5 } as const,
    /** Combined design area (cut bounds; bleed grows beyond) at the default size, by stock. */
    designArea: {
        'art-custom': [1001.2, 767.2] as const,
        // Default stock: sleeve 342.11 + spacing 10 + tray 649.06.
        'white-210g': [1001.17, 767.2] as const,
        'white-350g': [1001.1, 767.2] as const,
        'corrugated-b': [1000.2, 783.7] as const,
    },
};

/**
 * Pacdora Details values read live 2026-12-25 at the default white
 * 350 g size, with their group labels: side panel glue flaps G 12,
 * sleeve glue flap GG 25, cushioning wall end flaps L5 121 (the
 * 2026-12-24 read split this as L 5 plus an unparsed "121" token;
 * L5 is the code and 121 mm its value), cushioning side wall width
 * 20 and tray-to-sleeve spacing 10. Those five drive geometry in
 * drawer.ts. GR 9, NX 2 (two 2 mm canvas annotations) and the two
 * 15-degree annotations (GGT/T1) were seen on the canvas only, with
 * no group label read, so they do not drive geometry: the lock
 * strip geometry draws is 12 mm and the sleeve length is L plus
 * the outer-length offset (L + 0.9 at white 350 g), both from the
 * measured piece sizes in drawer.ts, not from GR/NX. See
 * docs/pacdora-reverse-engineering/drawer-gift-128020.md.
 */
export const DRAWER_GIFT_128020_PACDORA_FLAPS = {
    G: 12, GR: 9, GG: 25, GGT: 15, L5: 121, NX: 2, T1: 15, cushion: 20, spacing: 10,
} as const;
// GGT and T1 are angles in degrees (15 each); the other values are mm.

export type DrawerGift128020SizeMode = 'manufacture' | 'inside' | 'outer';

/**
 * Inner/outer size less the Manufacture size (mm, per axis), read on
 * Pacdora at Manufacture 341.6 x 241.6 x 61 per material
 * (2026-12-28, anchors below): art custom (t 0.2) inner
 * 301 x 201 x 60.6, outer 342 x 242.6 x 61.6; white 210 g (t 0.27,
 * default) inner 300.76 x 200.76 x 60.46, outer 342.11 x 242.92 x
 * 61.78; white 350 g (t 0.5) inner 300 x 200 x 60, outer
 * 342.5 x 244 x 62.4 (all axes live-read); B-flute (t 3) inner
 * 291.6 x 191.6 x 55, outer 346.6 x 255.6 x 69. Between the measured
 * calipers the offset is interpolated linearly in thickness;
 * outside them it is clamped.
 * Pacdora reinterprets the entered size per mode (live 2026-12-28,
 * see generateDrawerGift128020), so the fields keep the entered
 * numbers in every mode and geometry is built at Manufacture =
 * entered - offset. At a fixed Manufacture size, thicker board
 * shrinks the inner size and grows the outer size.
 */
// Pacdora per-material reads at Manufacture 341.6 x 241.6 x 61
// (2026-12-28, every enabled stock): [thickness, inner offset, outer
// offset]. A single thin-to-thick line missed White 210 g by 0.01 mm
// (inner 300.77 / outer 342.12 shown vs Pacdora 300.76 / 342.11), so
// offsets interpolate between the measured calipers instead.
const SIZE_OFFSET_ANCHORS: [number, [number, number, number], [number, number, number]][] = [
    [0.2, [-40.6, -40.6, -0.4], [0.4, 1, 0.6]],
    [0.26, [-40.82, -40.82, -0.52], [0.48, 1.26, 0.74]],
    [0.27, [-40.84, -40.84, -0.54], [0.51, 1.32, 0.78]],
    [0.32, [-41.04, -41.04, -0.64], [0.56, 1.52, 0.88]],
    [0.33, [-41.06, -41.06, -0.66], [0.59, 1.58, 0.92]],
    [0.35, [-41.1, -41.1, -0.7], [0.65, 1.7, 1]],
    [0.42, [-41.34, -41.34, -0.84], [0.76, 2.02, 1.18]],
    [0.46, [-41.52, -41.52, -0.92], [0.78, 2.16, 1.24]],
    [0.5, [-41.6, -41.6, -1], [0.9, 2.4, 1.4]],
    [0.55, [-41.8, -41.8, -1.1], [0.95, 2.6, 1.5]],
    [1, [-43, -43, -2], [2, 5, 3]],
    [1.2, [-43.4, -43.4, -2.4], [2.6, 6.2, 3.8]],
    [1.5, [-45, -45, -3], [2.5, 7, 4]],
    [3, [-50, -50, -6], [5, 14, 8]],
];

export function drawerGift128020SizeOffset(
    thicknessMm: number,
    mode: DrawerGift128020SizeMode,
): [number, number, number] {
    if (mode === 'manufacture') return [0, 0, 0];
    const idx = mode === 'inside' ? 1 : 2;
    const anchors = SIZE_OFFSET_ANCHORS;
    if (thicknessMm <= anchors[0][0]) return [...anchors[0][idx]] as [number, number, number];
    for (let i = 1; i < anchors.length; i++) {
        if (thicknessMm <= anchors[i][0]) {
            const [t0, t1] = [anchors[i - 1][0], anchors[i][0]];
            const f = (thicknessMm - t0) / (t1 - t0);
            return anchors[i - 1][idx].map((v, j) => v + (anchors[i][idx][j] - v) * f) as [number, number, number];
        }
    }
    return [...anchors[anchors.length - 1][idx]] as [number, number, number];
}

/**
 * Entered params at the effective Manufacture size geometry is built
 * at (entered - mode offset; mode flag retained). Single source for
 * the generator and for Flap Details display, so allowance values
 * (G/GG/spacing) are read at the same size the panels are drawn at,
 * The G15/GG35 jump follows effective size (Manufacture entered
 * 383.2 x 283.2 x 62 reads the same, live 2026-12-28); its driver
 * axis/threshold are uncaptured, so drawer.ts carries it only as
 * an exact-state anchor at that size (white 350 g).
 */
export function drawerGift128020EffectiveParams(params: BoxParams): BoxParams {
    const mode = params.drawer128020SizeMode ?? 'manufacture';
    const k = params.unit === 'in' ? 25.4 : 1;
    const offset = drawerGift128020SizeOffset(params.thickness * k, mode);
    return {
        ...params,
        style: 'drawer',
        drawer128020: true,
        length: params.length - offset[0] / k,
        width: params.width - offset[1] / k,
        depth: params.depth - offset[2] / k,
    };
}

export function generateDrawerGift128020(params: BoxParams): DielineResult {
    // Pacdora reinterprets the entered size per mode (live 2026-12-28:
    // Inner 341.6x241.6x61 draws arrows 600.2/735.4/700.2/384.1,
    // Outer same entered draws 540.6/632.6/642.1, fields unchanged),
    // so geometry is built at Manufacture = entered - mode offset.
    return generateDrawer(drawerGift128020EffectiveParams(params));
}
