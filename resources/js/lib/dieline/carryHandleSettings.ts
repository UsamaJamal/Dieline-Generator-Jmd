import type { BoxParams } from '../../types/design';
import { toMm } from './geometry';
import { clamp, dims } from './styles/parts';

export type CarryField = 'gableSD' | 'gableHT' | 'gableHR1' | 'gableBleed';

// 121082, Manufacture 203 × 150 × 52. T1 in the live editor is the roof
// leaf between the handle and the back wall. Other sizes keep their old net.
// See docs/pacdora-reverse-engineering/trays-20261221.md.
type CarryProfile = {
    inset: number;
    gap: number;
    radius: number;
    ear?: { left: number; relief: number; tip: number; notch: number; cap: number };
};

// TL/BL x at the start of the 8 mm corner and the 2 or 3 mm relief
// are independent readings. White 400 has a wider relief.
function paper(inset: number, x: number, relief = 2): CarryProfile {
    return {
        inset, gap: 0, radius: inset,
        ear: { left: x - 8 - 125, relief, tip: inset - 54 - relief, notch: 26, cap: 15 },
    };
}

const measuredBoards: Record<string, CarryProfile> = {
    'art-200g': paper(.20, 28.1),
    'art-350g': paper(.32, 28.12),
    'white-210g': paper(.27, 28.12),
    'white-250g': paper(.35, 28.15),
    'white-300g': paper(.42, 28.17),
    'white-350g': paper(.50, 28.2),
    'white-400g': paper(.55, 28.2, 3),
    'kraft-190g': paper(.26, 28.11),
    'kraft-250g': paper(.33, 28.13),
    'kraft-350g': paper(.46, 28.16),
    'corrugated-be': {
        inset: 4, gap: 3, radius: 2.5,
        ear: { left: 21.5 - 125, relief: 5, tip: 71 - 125, notch: 28, cap: 11 },
    },
};

export function carryBoard(params: BoxParams): CarryProfile {
    const { L, W, D, t } = dims(params);
    const inset = Math.min(1.5, L * .02);
    const legacy = { inset, radius: inset, gap: 1 };
    if (Math.abs(L - 203) > .002 || Math.abs(W - 150) > .002 || Math.abs(D - 52) > .002 || params.options?.window) return legacy;
    // A bare .50 mm saved design has the historical E-flute geometry.
    // Only an explicit selection on the new catalogue box selects White 350.
    const measured = params.carryStock && measuredBoards[params.carryStock];
    if (measured && Math.abs(t - measured.inset) < .002) return measured;
    if (Math.abs(t - 1.2) < .002) return { ...legacy, gap: 1.4 };
    if (Math.abs(t - 3) < .002) return { ...legacy, gap: 2 };
    if (Math.abs(t - 4) < .002) return { ...legacy, gap: 3 };
    return legacy;
}

export function carryRoofGap(params: BoxParams) {
    return carryBoard(params).gap;
}

/** One set of dimensions in millimetres for the cut, folding panels and Details controls. */
export function carryHandleSettings(params: BoxParams) {
    const { L, W } = dims(params);
    const handle = Math.max(20, W / 2);
    const wallW = L - 2 * carryBoard(params).inset;
    const ear = Math.min(15, wallW * .08, handle * .2);
    const field = (key: CarryField, fallback: number, min: number, max: number) => {
        const input = params.flapSizes?.[key];
        const raw = typeof input === 'number' && Number.isFinite(input) ? toMm(input, params.unit) : fallback;
        const limit = Math.max(min, max);
        return { min, max: limit, value: clamp(raw, min, limit) };
    };
    // Existing saved boxes used a semicircle at each end of a 69 mm straight run.
    // Keep that opening unless a control is explicitly changed.
    const defaultHeight = Math.min(handle * (33 / 75), handle - 12);
    const maxWidth = Math.max(defaultHeight + 10, wallW - 2 * ear - 20);
    const width = field('gableSD', Math.min(69 + defaultHeight, maxWidth), 4, maxWidth);
    const height = field('gableHT', defaultHeight, 2, Math.min(handle * .6, width.value - 2));
    const length = Math.max(20, W / 2 - 2);
    return {
        gableSD: width,
        gableHT: height,
        gableHR1: field('gableHR1', length, Math.max(12, length * .75), length * 1.25),
        gableBleed: field('gableBleed', 5, 0, 10),
    };
}
