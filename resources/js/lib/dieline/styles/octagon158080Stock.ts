import type { BoxParams } from '@/types/design';
import { toMm } from '../geometry';
import profiles from '../reference/octagon-158080-editor.json';

type Drawing = {
    t: number;
    w: number;
    h: number;
    bleedMm: number;
    cut: string;
    scores: number[][];
    bleed: string;
    faces: string[];
};
const stocks: Record<string, Drawing> = profiles;

/** 158080 has a separate archived drawing for E-flute and legacy designs. */
export function octagon158080Drawing(p: BoxParams, stock = p.measuredEditorStock) {
    if (!stock || !p.measuredPaperPreset || p.style !== 'octagon-flip-top' || p.construction !== 'corrugated') return;
    if (Object.values(p.options ?? {}).some(Boolean)) return;
    if (Object.entries(p.flapSizes ?? {}).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const tolerance = p.unit === 'in' ? .00127 : .000001;
    if ([p.length, p.width, p.depth].some((v, i) => Math.abs(toMm(v, p.unit) - [250, 250, 50][i]) > tolerance)) return;
    return stocks[stock];
}

/** Select the next sample by stock before applying its new caliper. */
export function octagon158080Caliper(p: BoxParams, stock: string) {
    if (p.style !== 'octagon-flip-top') return;
    if (stock === 'corrugated-e') return 1.5;
    return octagon158080Drawing(p, stock)?.t;
}
