import type { BoxParams } from '@/types/design';

/** 310016 in Manufacture mode, X=3, Y=2, RR=18, A=18, B=15. */
export function isInsert310016(p: Partial<BoxParams>) {
    const holes = p.options?.holes;
    return p.style === 'insert' && p.measuredPaperPreset && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 180 && p.width === 120 && p.depth === 40
        && holes?.shape === 'round' && holes.rows === 2 && holes.cols === 3;
}
