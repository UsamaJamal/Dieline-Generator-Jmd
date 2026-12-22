import type { BoxParams } from '@/types/design';
import rsc from '../reference/carton-200010-stock.json';
import fol from '../reference/carton-200030-stock.json';
import hsc from '../reference/carton-201010-stock.json';
import { publicHscSize } from '../../three/boxStock';
import { publicRscSize } from './rsc200010';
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

export function isPublicRsc(p: BoxParams, stock = p.measuredEditorStock) {
    return publicRscSize(p) && stock === 'corrugated-b' && p.thickness === 3;
}

// 201010 Manufacture. C, BE and A are available on the larger drawing.
// These grades have a 3 mm crease step and one slot diameter per caliper.
const heavyHsc: Record<string, number> = { 'corrugated-c': 4, 'corrugated-be': 4, 'corrugated-a': 5 };

export function publicHscProfile(p: BoxParams, stock = p.measuredEditorStock) {
    if (!stock || !publicHscSize(p)) return;
    const heavy = heavyHsc[stock];
    const grade = styles['half-slotted']!.grades[heavy ? 'corrugated-b' : stock];
    if (!grade || (heavy ?? grade.t) !== p.thickness) return;
    // 300 × 200 and 434 × 214 use the same allowance above half the width.
    const { details, bleedMm } = grade;
    const flapMain = p.width / 2 + (details.flapMain - 100);
    const foldOffset = heavy ? 3 : details.foldOffset;
    const flapSide = flapMain + foldOffset;
    const allowance = heavy === 5 ? 2 : stock.startsWith('corrugated-') ? 1 : .5;
    return {
        allowance, bleedMm,
        details: { ...details, flapMain, flapSide, flapSideBottom: flapSide, foldOffset, slot: heavy ?? details.slot },
    };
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
    if (!p.measuredPaperPreset || !grades || !(matchesCarton(p) || publicHscSize(p))) return;
    if (publicHscSize(p) && heavyHsc[stock]) return heavyHsc[stock];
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
    return !!editorCartonGrade(p, stock) || !!publicHscProfile(p, stock);
}
