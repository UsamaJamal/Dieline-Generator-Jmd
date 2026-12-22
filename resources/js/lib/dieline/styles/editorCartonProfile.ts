import type { BoxParams } from '@/types/design';
import rsc from '../reference/carton-200010-stock.json';
import fol from '../reference/carton-200030-stock.json';
import hsc from '../reference/carton-201010-stock.json';
import { dims } from './parts';

type CartonGrade = {
    t: number;
    bleedMm: number;
    bleed: string;
    details: {
        glue: number;
        glueAngle: number;
        flapMain: number;
        flapSide: number;
        flapSideBottom: number;
        slot: number;
        foldOffset: number;
    };
    faces: Record<string, string>;
    hinges: Record<string, number[]>;
};

const styles: Partial<Record<BoxParams['style'], { slug: string; grades: Record<string, CartonGrade> }>> = {
    rsc: { slug: 'shipping-box', grades: rsc },
    'full-overlap': { slug: 'full-overlap', grades: fol },
    'half-slotted': { slug: 'half-slotted', grades: hsc },
};

function matchesCarton(p: BoxParams) {
    if (p.construction !== 'corrugated' || p.options || p.flapSizes) return false;
    const { L, W, D } = dims(p);
    return Math.max(Math.abs(L - 300), Math.abs(W - 200), Math.abs(D - 150)) < (p.unit === 'in' ? .0013 : 1e-6);
}

export function freshCarton(p: BoxParams, slug: string) {
    if (p.unit !== 'mm' || p.thickness !== 3 || styles[p.style]?.slug !== slug || !matchesCarton(p)) return;
    return { params: {
        ...p, measuredPaperPreset: true as const,
        ...(p.style === 'half-slotted' ? { halfSlotted201010: false } : {}),
    }, material: 'corrugated-b' };
}

// Look up a new stock before the store applies its caliper. At rendering
// time, require both the measured stock and the measured caliper.
export function cartonCaliper(p: BoxParams, stock: string) {
    const grades = styles[p.style]?.grades;
    if (!p.measuredPaperPreset || !grades || !matchesCarton(p)) return;
    if (p.style === 'rsc' && stock === 'corrugated-e') return 1.5;
    return grades[stock]?.t;
}

export function editorCartonGrade(p: BoxParams, stock = p.measuredEditorStock) {
    if (!stock || !p.measuredPaperPreset) return;
    const grade = styles[p.style]?.grades[stock];
    if (!grade || !matchesCarton(p)) return;
    if (Math.abs(dims(p).t - grade.t) < (p.unit === 'in' ? .0013 : 1e-6)) return grade;
}

export function isEditorCarton(p: BoxParams, stock = p.measuredEditorStock) {
    return !!editorCartonGrade(p, stock);
}
