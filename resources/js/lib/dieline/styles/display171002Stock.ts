import type { BoxParams } from '@/types/design';
import stocks from '../reference/display-171002-stock.json';

type DisplayStock = {
    t: number;
    bleedMm: number;
    bleed: string;
    openLocks: boolean;
    inset: number;
    sideOffset: number;
    wingInset: number;
    wingAngle: number;
    relief: number;
    band: number;
    frontH: number;
    slopeEnd: number;
    innerShort: number;
    tabH: number;
    tabW: number;
    tabChamfer: number;
    tabOffset: number;
    slotW: number;
    slotH: number;
    slotRadius: number;
    flapLen: number;
};

const grades: Record<string, DisplayStock> = stocks;

// The 312 × 202 × 101 mm archived drawing and unmarked saved designs keep
// their previous displayPanels geometry. Only the fresh 171002 preset opts in.
export function isDisplay171002Preset(p: BoxParams) {
    return p.style === 'display' && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 250 && p.width === 150 && p.depth === 120 && !p.options
        && !Object.entries(p.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined);
}

export function display171002Grade(p: BoxParams, stock?: string) {
    if (p.measuredPaperPreset && stock && Object.hasOwn(grades, stock) && isDisplay171002Preset(p)) return grades[stock];
}

export function display171002Stock(p: BoxParams, stock = p.measuredEditorStock) {
    const grade = display171002Grade(p, stock);
    return grade?.t === p.thickness ? grade : undefined;
}
