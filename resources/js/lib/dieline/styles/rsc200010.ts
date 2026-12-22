import type { BoxParams } from '@/types/design';

// Public 200010 Manufacture preset. The 300 mm catalogue has a different
// board menu and keeps its own measured faces.
export function publicRscSize(p: Partial<BoxParams>) {
    return p.measuredPaperPreset && p.style === 'rsc' && p.construction === 'corrugated'
        && p.unit === 'mm' && p.length === 434 && p.width === 214 && p.depth === 278
        && !p.flapSizes && (!p.options || (p.options.rscReference === 'pacdora-200010-b3-manufacture-v1' && Object.keys(p.options).length === 1));
}

// Caliper, slot diameter, main flap, score step, returning wall allowance (mm).
const grades: Record<string, readonly [number, number, number, number, number]> = {
    'white-210g': [.27, 1, 107, 0, .5],
    'white-250g': [.35, 1, 107, 0, .5],
    'white-300g': [.42, 2, 107, 0, .5],
    'white-350g': [.5, 2, 107, 0, .5],
    'white-400g': [.55, 2, 107, 0, .5],
    'white-custom': [.5, 2, 107, 0, .5],
    'kraft-190g': [.26, 1, 107, 0, .5],
    'kraft-250g': [.33, 1, 107, 0, .5],
    'kraft-350g': [.46, 2, 107, 0, .5],
    'kraft-custom': [.5, 2, 107, 0, .5],
    'art-200g': [.2, 1, 107, 0, .5],
    'art-350g': [.32, 1, 107, 0, .5],
    'art-custom': [.2, 1, 107, 0, .5],
    'corrugated-n': [1, 3, 107.5, 1, 1],
    'corrugated-f': [1.2, 3, 107.5, 1, 1],
    'corrugated-e': [1.5, 3, 107.5, 1, 1],
    'corrugated-custom': [1.5, 3, 107.5, 1, 1],
    'corrugated-b': [3, 6, 108, 2, 1],
    'corrugated-c': [4, 6, 108, 3, 1],
    'corrugated-be': [4, 6, 108, 3, 1],
    'corrugated-a': [5, 6, 108, 3, 2],
    'corrugated-bb': [6, 6, 108, 4, 2],
    'corrugated-bc': [7, 6, 108, 5, 2],
    'corrugated-ab': [8, 6, 109, 5, 2],
    'corrugated-ac': [9, 6, 109.3, 6, 3],
    'corrugated-aa': [9, 6, 109.3, 6, 3],
};

export function publicRscCaliper(p: BoxParams, stock: string) {
    if (publicRscSize(p)) return grades[stock]?.[0];
}

export function publicRscProfile(p: BoxParams, stock = p.measuredEditorStock) {
    if (!stock || !publicRscSize(p) || !Object.hasOwn(grades, stock)) return;
    const [t, diameter, flapMain, foldOffset, allowance] =
        grades[stock === 'corrugated-ac' && p.thickness === 8 ? 'corrugated-ab' : stock];
    const alternate = stock === 'corrugated-b' && p.thickness === 2.5;
    if (p.thickness !== t && !alternate) return;
    const flapSide = flapMain + foldOffset;
    return { allowance, details: { slot: alternate ? 5 : diameter, flapMain, flapSide, flapSideBottom: flapSide, foldOffset }, bleedMm: 5 };
}
