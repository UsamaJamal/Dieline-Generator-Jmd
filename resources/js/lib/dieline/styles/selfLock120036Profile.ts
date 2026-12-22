import type { BoxParams } from '@/types/design';

// Pacdora 120036, 200 × 150 × 50 mm Manufacture. Each long edge has
// two 40 mm locks. The 300 mm native proof retains its three locks.
export type SelfLockGrade = {
    t: number; rim: number; over: number; inset: number; inner: number; wingGap: number;
    wingOver: number; tab: number; tabTaper: number; flapShort: number; side: number;
    slotDepth: number; slot: 'slit' | 'round'; doubleScore: boolean;
};

function paper(t: number, rim: number, tabTaper: number): SelfLockGrade {
    return {
        t, rim, tabTaper, over: .5, inset: .5, inner: -.75, wingGap: .5, wingOver: rim - .5,
        tab: 2.25, flapShort: 3, side: 50 - t, slotDepth: rim, slot: 'slit', doubleScore: false,
    };
}

const grades: Record<string, SelfLockGrade> = {
    'art-200g': { t: 0.2, rim: 0.5, over: 0.5, inset: 0.5, inner: 0, wingGap: 0.5, wingOver: 0, tab: 1.5, tabTaper: 0.25, flapShort: 3, side: 49.8, slotDepth: 0.5, slot: 'slit', doubleScore: false },
    'art-350g': paper(0.32, 1, 0.25),
    'art-custom': { t: 0.2, rim: 0.5, over: 0.5, inset: 0.5, inner: 0, wingGap: 0.5, wingOver: 0, tab: 1.5, tabTaper: 0.25, flapShort: 3, side: 49.8, slotDepth: 0.5, slot: 'slit', doubleScore: false },
    'corrugated-b': { t: 3, rim: 9, over: 1, inset: 3, inner: 4.5, wingGap: 3, wingOver: 6, tab: 6.5, tabTaper: 3, flapShort: 0, side: 48, slotDepth: 11, slot: 'round', doubleScore: true },
    'corrugated-be': { t: 4, rim: 12, over: 1.5, inset: 4, inner: 6, wingGap: 4, wingOver: 8, tab: 8, tabTaper: 4, flapShort: 0, side: 47.5, slotDepth: 14, slot: 'round', doubleScore: true },
    'corrugated-c': { t: 4, rim: 12, over: 1.5, inset: 4, inner: 6, wingGap: 4, wingOver: 8, tab: 8, tabTaper: 4, flapShort: 0, side: 47.5, slotDepth: 14, slot: 'round', doubleScore: true },
    'corrugated-custom': { t: 1.5, rim: 5, over: 1, inset: 1.5, inner: 2.75, wingGap: 1.5, wingOver: 3.5, tab: 3.75, tabTaper: 1.5, flapShort: 0, side: 49, slotDepth: 7, slot: 'round', doubleScore: true },
    'corrugated-e': { t: 1.5, rim: 5, over: 1, inset: 1.5, inner: 2.75, wingGap: 1.5, wingOver: 3.5, tab: 3.75, tabTaper: 1.5, flapShort: 0, side: 49, slotDepth: 7, slot: 'round', doubleScore: true },
    'corrugated-f': { t: 1.2, rim: 3.5, over: 0.5, inset: 1.2, inner: 2, wingGap: 1.2, wingOver: 2.3, tab: 3, tabTaper: 1.25, flapShort: 0.2, side: 49.5, slotDepth: 5.5, slot: 'round', doubleScore: true },
    'corrugated-n': { t: 1, rim: 3, over: 0.5, inset: 1, inner: 1.5, wingGap: 1, wingOver: 2, tab: 3, tabTaper: 1, flapShort: 0, side: 49.5, slotDepth: 5, slot: 'round', doubleScore: true },
    'kraft-190g': paper(0.26, 0.5, 0.25),
    'kraft-250g': paper(0.33, 1, 0.25),
    'kraft-350g': paper(0.46, 1, 0.5),
    'kraft-custom': paper(0.5, 1.5, 0.5),
    'white-210g': paper(0.27, 0.5, 0.25),
    'white-250g': paper(0.35, 1, 0.25),
    'white-300g': paper(0.42, 1, 0.5),
    'white-350g': paper(0.5, 1.5, 0.5),
    'white-400g': { t: 0.55, rim: 1.5, over: 0.35, inset: 0.55, inner: -0.75, wingGap: 0.55, wingOver: 0.95, tab: 2.25, tabTaper: 0.5, flapShort: 3, side: 49.45, slotDepth: 1.5, slot: 'slit', doubleScore: false },
    'white-custom': paper(0.5, 1.5, 0.5),
};

export function selfLock120036Caliper(p: BoxParams, stock: string) {
    if (p.style !== 'self-lock-tray' || p.construction !== 'folding' || p.unit !== 'mm' || !p.measuredPaperPreset ||
        p.length !== 200 || p.width !== 150 || p.depth !== 50 || p.options || p.flapSizes || !Object.hasOwn(grades, stock)) return;
    return grades[stock].t;
}

export function selfLock120036Grade(p: BoxParams, stock = p.measuredEditorStock) {
    if (stock && selfLock120036Caliper(p, stock) === p.thickness) return grades[stock];
}

export function isSelfLock120036(p: BoxParams, stock = p.measuredEditorStock) {
    return !!selfLock120036Grade(p, stock);
}
