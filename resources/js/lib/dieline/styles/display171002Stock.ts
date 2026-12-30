import type { BoxParams } from '@/types/design';
import publicSize from '../reference/display-171002-312.json';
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

// Only catalogue-backed designs opt in. Preserve unmarked archive drawings.
export function isDisplay171002PublicSize(p: BoxParams) {
    return p.style === 'display' && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 312 && p.width === 202 && p.depth === 101 && !p.options
        && !Object.entries(p.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined);
}

function publicGrade(stock: 'corrugated-a' | 'corrugated-e', thin = false): DisplayStock {
    const sample = publicSize[thin ? 'corrugated-a-45' : stock];
    const a = stock === 'corrugated-a';
    return {
        ...grades[stock], t: sample.t, bleed: sample.bleed,
        frontH: 51, slopeEnd: a && !thin ? 156 : 155.5, flapLen: a ? (thin ? 76.5 : 76) : 79.5,
        tabOffset: 40, slotW: 40, tabW: 39 - 2 * sample.t, tabChamfer: sample.t,
        sideOffset: sample.t, innerShort: 1.5 * sample.t, tabH: a ? 2 + 1.5 * sample.t : 3.75,
    };
}

export function isDisplay171002Preset(p: BoxParams) {
    return p.style === 'display' && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 250 && p.width === 150 && p.depth === 120 && !p.options
        && !Object.entries(p.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined);
}

export function display171002Grade(p: BoxParams, stock?: string) {
    if (p.measuredPaperPreset && isDisplay171002PublicSize(p) && (stock === 'corrugated-a' || stock === 'corrugated-e'))
        return publicGrade(stock);
    if (!p.measuredPaperPreset || !stock || !Object.hasOwn(grades, stock)) return;
    const grade = grades[stock];
    if (isDisplay171002Preset(p)) return grade;
    if (isDisplay171002PublicSize(p)) {
        // The 312 mm tray has a 51 mm front and 40 mm locks. Retain the
        // selected stock's corner relief and locking clearance at this size.
        return {
            ...grade, frontH: 51, slopeEnd: 155.5 + grade.slopeEnd - 124.5,
            flapLen: grade.flapLen + 21, tabOffset: 40, slotW: 40,
            tabW: grade.tabW + 10, bleed: '',
        };
    }
}

export function display171002Stock(p: BoxParams, stock = p.measuredEditorStock) {
    if (p.measuredPaperPreset && isDisplay171002PublicSize(p) && stock === 'corrugated-a' && p.thickness === 4.5)
        return publicGrade(stock, true);
    const grade = display171002Grade(p, stock);
    return grade?.t === p.thickness ? grade : undefined;
}
