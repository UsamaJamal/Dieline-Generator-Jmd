import type { BoxParams, DielineResult } from '../../../types/design';
import { generateDrawer } from './drawer';
import { drawerGift128020SizeOffset, type DrawerGift128020SizeMode } from './drawer128020Sizes';
import { isDrawer350Reference, withDrawer350Contours } from './drawer128020Contours';
import { bounds, round } from '../geometry';
import { measuredPath } from '../measuredNet';
import white210 from '../reference/drawer-128020-white210.json';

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
 * At White 350 g the SVG dimensions round to 6708.15 mm of crease
 * and 5394.82 mm of cut. Pacdora Info reports 5393.69 mm of cut.
 * Materials live 2026-12-28 (FREE
 * account): white 210/250/300/350/400 g + custom (fixed grades locked,
 * 350 g at 0.5), kraft 190/250/350 g + custom, art 200/350 g +
 * custom, corrugated N/F/E/B + custom selectable; kraft 120 g
 * greyed, C/BE/A and double/triple-wall greyed. All 14 disabled
 * selections were click-tested on Pacdora at the catalogue size.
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

export { drawerGift128020SizeOffset, type DrawerGift128020SizeMode } from './drawer128020Sizes';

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

/** All three Info readouts refer to the same physical box in every input mode. */
export function drawer128020Dimensions(params: BoxParams) {
    const effective = drawerGift128020EffectiveParams(params);
    const k = params.unit === 'in' ? 25.4 : 1;
    const visible = (mode: DrawerGift128020SizeMode) => {
        const offset = drawerGift128020SizeOffset(params.thickness * k, mode);
        return [effective.length, effective.width, effective.depth].map((n, i) => Number((n * k + offset[i]).toFixed(2)));
    };
    return { manufacture: visible('manufacture'), inside: visible('inside'), outer: visible('outer') };
}

// The reference has two independent dies. Omit the 0.000001 mm H_F
// assembly link and keep the knife and fold origins identical in exports.
function white210Tools(result: DielineResult): DielineResult {
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = { cutPath: [] as string[], bleedPath: [] as string[], creasePaths: [] as string[] };
    for (const [i, part] of ['sleeve', 'drawer'].entries()) {
        const { minX, minY, maxX } = bounds(result.panels.filter(p => p.part === part).map(p => p.polygon));
        const scores = white210.folds.filter(([, x]) => +x >= minX && +x <= maxX);
        const paths = (dx: number, dy: number) => ({
            cutPath: measuredPath(white210.cut[i], -dx, -dy),
            bleedPath: measuredPath(white210.bleed[i], -dx - 3, -dy - 3),
            creasePaths: scores.map(([, x, y, u, v]) =>
                `M${round(+x - dx, 8)} ${round(+y - dy, 8)} L${round(+u - dx, 8)} ${round(+v - dy, 8)}`),
        });
        const global = paths(0, 0);
        combined.cutPath.push(global.cutPath);
        combined.bleedPath.push(global.bleedPath);
        combined.creasePaths.push(...global.creasePaths);
        partPaths[part] = paths(minX, minY);
    }
    return { ...result, partPaths, creasePaths: combined.creasePaths,
        cutPath: combined.cutPath.join(' '), bleedPath: combined.bleedPath.join(' ') };
}

export function generateDrawerGift128020(params: BoxParams): DielineResult {
    // Pacdora reinterprets the entered size per mode (live 2026-12-28:
    // Inner 341.6x241.6x61 draws arrows 600.2/735.4/700.2/384.1,
    // Outer same entered draws 540.6/632.6/642.1, fields unchanged),
    // so geometry is built at Manufacture = entered - mode offset.
    const result = generateDrawer(drawerGift128020EffectiveParams(params));
    if (params.unit === 'mm' && params.construction === 'folding' && params.length === 341.6 &&
        params.width === 241.6 && params.depth === 61 && params.thickness === 0.27 &&
        (params.drawer128020SizeMode ?? 'manufacture') === 'manufacture' && !params.options?.window &&
        !params.flapSizes && !params.drawer128020RetainedBleed && result.bleed === 3 &&
        (!params.measuredEditorStock || params.measuredEditorStock === 'white-210g')) return white210Tools(result);
    return isDrawer350Reference(params, result) ? withDrawer350Contours(result) : result;
}
