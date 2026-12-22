import type { BoxParams } from '@/types/design';

// Pacdora 310260, 52 × 52 × 150 mm Manufacture. Locking leaves are equal
// on both sides of each slit. The closing wall has its own trim allowance.
const stocks: Record<string, { t: number; lock: number; trim: number }> = {
    'art-200g': { t: 0.2, lock: 25.5, trim: 0.5 },
    'art-350g': { t: 0.32, lock: 25.5, trim: 0.5 },
    'art-custom': { t: 0.2, lock: 25.5, trim: 0.5 },
    'corrugated-a': { t: 5, lock: 21, trim: 2 },
    'corrugated-b': { t: 3, lock: 23, trim: 1 },
    'corrugated-be': { t: 4, lock: 22, trim: 1 },
    'corrugated-c': { t: 4, lock: 22, trim: 1 },
    'corrugated-custom': { t: 1.5, lock: 24.5, trim: 1 },
    'corrugated-f': { t: 1.2, lock: 24.5, trim: 1 },
    'corrugated-n': { t: 1, lock: 25, trim: 1 },
    'kraft-190g': { t: 0.26, lock: 25.5, trim: 0.5 },
    'kraft-250g': { t: 0.33, lock: 25.5, trim: 0.5 },
    'kraft-350g': { t: 0.46, lock: 25.5, trim: 0.5 },
    'kraft-custom': { t: 0.5, lock: 25.5, trim: 0.5 },
    'white-210g': { t: 0.27, lock: 25.5, trim: 0.5 },
    'white-250g': { t: 0.35, lock: 25.5, trim: 0.5 },
    'white-300g': { t: 0.42, lock: 25.5, trim: 0.5 },
    'white-350g': { t: 0.5, lock: 25.5, trim: 0.5 },
    'white-400g': { t: 0.55, lock: 25, trim: 0.5 },
    'white-custom': { t: 0.5, lock: 25.5, trim: 0.5 },
};

function measuredGrade(params: BoxParams, stock?: string) {
    if (params.style !== 'inserts-dividers' || params.construction !== 'folding' || params.unit !== 'mm'
        || !params.measuredPaperPreset || params.length !== 52 || params.width !== 52 || params.depth !== 150
        || params.options || params.flapSizes || !stock || !Object.hasOwn(stocks, stock)) return;
    return stocks[stock];
}

export function divider310260Caliper(params: BoxParams, stock: string) {
    return measuredGrade(params, stock)?.t;
}

export function divider310260Stock(params: BoxParams, stock = params.measuredEditorStock) {
    const row = measuredGrade(params, stock);
    if (row && row.t === params.thickness) return row;
}
