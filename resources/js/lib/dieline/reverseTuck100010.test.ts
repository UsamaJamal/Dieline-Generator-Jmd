import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { bounds, generateDieline } from './index';
import { generateMeasuredReverseTuck2D, REVERSE_TUCK_WHITE_050_PROFILE } from './styles/reverseTuck100010';

const params: BoxParams = { style: 'reverse-tuck', length: 70.6, width: 70.6, depth: 71.1, unit: 'mm', thickness: 0.5, construction: 'folding' };
const selection = { profile: REVERSE_TUCK_WHITE_050_PROFILE, material: 'white-paperboard', sizeMode: 'manufacture' };

describe('bounded Reverse Tuck white-board 2D proof', () => {
    it.each([
        [40.6, 40.6, 81.1, 174.9, 183.3],
        [60.6, 60.6, 101.1, 254.9, 247.3],
        [80.6, 80.6, 121.1, 337.9, 307.3],
        [50.6, 50.6, 51.1, 214.9, 173.3],
        [70.6, 70.6, 71.1, 297.9, 237.3],
        [90.6, 90.6, 91.1, 377.9, 297.3],
        [350, 103, 125, 950.5, 380],
    ])('matches the measured sheet extent at %s × %s × %s mm', (length, width, depth, flatWidth, flatHeight) => {
        const candidate = generateMeasuredReverseTuck2D({ ...params, length, width, depth }, selection)!;
        expect(candidate.overallSize.width).toBeCloseTo(flatWidth, 5);
        expect(candidate.overallSize.height).toBeCloseTo(flatHeight, 5);
        expect(candidate.creasePaths).toHaveLength(12);
        expect(dielineToDxf(candidate)).toContain('8\nBLEED\n');
    });

    it('requires the exact profile, mode and stock; does not round inputs into a match', () => {
        for (const rejected of [
            {},
            { ...selection, profile: '100010' },
            { ...selection, sizeMode: 'inside' },
            { ...selection, material: 'kraft-paperboard' },
            { ...selection, material: 'corrugated-board' },
        ])
            expect(generateMeasuredReverseTuck2D(params, rejected)).toBeUndefined();

        const rejectedParams: Array<Partial<BoxParams>> = [
            { length: 70.60000001 },
            { depth: 70 },
            { thickness: 0.4 },
            { unit: 'in' },
            { construction: 'corrugated' },
            { style: 'straight-tuck' },
            { options: { hangTab: true } },
            { flapSizes: { glue: 17, standard: true } },
            { flapSizes: { standard: false } },
        ];
        for (const input of rejectedParams) expect(generateMeasuredReverseTuck2D({ ...params, ...input }, selection)).toBeUndefined();
    });

    it('leaves the shared editor/assembly/export generator unchanged', () => {
        const standard = { ...params, flapSizes: { standard: true } };
        const before = generateDieline(standard);
        expect(before.overallSize.width).toBeCloseTo(298.4, 5);
        expect(before.overallSize.height).toBeCloseTo(241.8, 5);
        expect(generateMeasuredReverseTuck2D(standard, selection)?.overallSize).not.toEqual(before.overallSize);
        expect(dielineToDxf(generateDieline({ ...standard }))).toBe(dielineToDxf(before));
    });
});

/**
 * Pacdora 100010 redrawn at each caliper (manufacture size mode, 120 × 60 × 160 mm), read from its
 * dieline SVG: the lid crease's step above the side walls' creases, and the cut outline's extent.
 * See docs/pacdora-reverse-engineering/reverse-tuck-100010.md.
 */
const PACDORA_100010 = [
    // caliper, crease step, sheet width, sheet height
    [0.27, 0, 375.5, 309.2],
    [0.35, 0.35, 375.5, 309.35],
    [0.42, 0.42, 375.5, 309.12],
    [0.5, 0.5, 375.5, 309],
    [0.55, 0.55, 375.5, 309.45],
    [0.8, 0.8, 375, 309.2],
    [1, 1, 375, 309],
    [1.2, 1.2, 375, 308.8],
    [1.5, 1.5, 375, 308.5],
    [1.6, 1, 375, 307.8],
    [1.7, 1, 375, 307.6],
    [2, 1, 375, 307],
    [2.5, 1.5, 375, 306.5],
    [3, 2, 375, 306],
] as const;

describe('Reverse Tuck 100010 follows the board thickness as Pacdora does', () => {
    const sheet: BoxParams = { style: 'reverse-tuck', length: 120, width: 60, depth: 160, unit: 'mm', thickness: 0.5, construction: 'folding', flapSizes: { standard: true } };
    const at = (thickness: number) => generateDieline({ ...sheet, thickness });
    const box = (result: ReturnType<typeof at>, id: string) => bounds([result.panels.find((panel) => panel.id === id)!.polygon]);
    const base = at(0.5);

    it('keeps the shared generator 0.5 mm wider and taller than Pacdora at the default 0.5 mm board', () => {
        // Known baseline offset (last wall not trimmed, long walls 0.5 mm tall): left as it was.
        expect(base.overallSize.width - 375.5).toBeCloseTo(0.5, 5);
        expect(base.overallSize.height - 309).toBeCloseTo(0.5, 5);
    });

    it.each(PACDORA_100010)('at %s mm: crease step %s, sheet %s × %s mm', (thickness, step, width, height) => {
        const result = at(thickness);
        expect(box(result, 'side-1').minY - box(result, 'back').minY).toBeCloseTo(step, 5);
        expect(result.overallSize.width - base.overallSize.width).toBeCloseTo(width - 375.5, 5);
        expect(result.overallSize.height - base.overallSize.height).toBeCloseTo(height - 309, 5);
        // Length, width and the long walls do not move; only the last side wall is trimmed.
        expect(box(result, 'back').maxX - box(result, 'back').minX).toBeCloseTo(120, 5);
        expect(box(result, 'side-1').maxX - box(result, 'side-1').minX).toBeCloseTo(60, 5);
        expect(box(result, 'back').maxY - box(result, 'back').minY).toBeCloseTo(160.5, 5);
        expect(box(result, 'side-2').maxX - box(result, 'side-2').minX).toBeCloseTo(60 + (width - 375.5), 5);
        expect(result.cutPath + result.creasePaths.join('')).not.toMatch(/NaN/);
        if (thickness !== 0.5) expect(result.cutPath).not.toBe(base.cutPath);
    });

    it('now follows the board even without flap sizes, but keeps paper calipers as they were', () => {
        // Plain reverse/straight tucks used to be static; they now follow the board like Pacdora
        // (see tuckBoardReactivity.test.ts and docs/pacdora-reverse-engineering/tuck-window-100242.md):
        // the sheet height shrinks 1 mm per mm of board above the 0.5 mm reference sheet.
        const legacy = { ...sheet, flapSizes: undefined };
        const paper = generateDieline(legacy); // 0.5 mm
        expect(generateDieline({ ...legacy, thickness: 0.3 }).cutPath).toBe(paper.cutPath);
        const thick = generateDieline({ ...legacy, thickness: 3 });
        expect(thick.cutPath).not.toBe(paper.cutPath);
        expect(thick.overallSize.height).toBeCloseTo(paper.overallSize.height - 2.5, 5);
        expect(thick.overallSize.width).toBeCloseTo(paper.overallSize.width, 5);
    });
});

/**
 * Plain reverse tuck (no flapSizes) overall sheet matches Pacdora 100010.
 * live-measured on Pacdora 100010 via Chrome extension (2026-12-20): 120×60×160 t0.5 = 375.5×309
 * (last wall W−0.5, closure W+14.5); 120×100×160 = 455.5×389.
 * x-creases 16 | 120 | 60 | 120 | 59.5; each end closure = (309−160)/2 = 74.5 = W + 14.5 (and
 * (389−160)/2 = 114.5 = W + 14.5 at W = 100): the tuck is a constant 14.5 mm, not proportional to W.
 */
describe('plain reverse tuck overall sheet matches Pacdora 100010 (live-measured 2026-12-20)', () => {
    const reverseTuck = (over: Partial<BoxParams> = {}): BoxParams => ({
        style: 'reverse-tuck', length: 120, width: 60, depth: 160, unit: 'mm', thickness: 0.5,
        construction: 'folding', ...over,
    });
    it('120 x 60 x 160 mm, t 0.5 -> 375.5 x 309 mm (closure W + 14.5)', () => {
        const { overallSize } = generateDieline(reverseTuck());
        expect(overallSize.width).toBeCloseTo(375.5, 2);
        expect(overallSize.height).toBeCloseTo(309, 2);
    });
    it('120 x 100 x 160 mm, t 0.5 -> 455.5 x 389 mm (tuck stays 14.5, not W-proportional)', () => {
        const { overallSize } = generateDieline(reverseTuck({ width: 100 }));
        expect(overallSize.width).toBeCloseTo(455.5, 2);
        expect(overallSize.height).toBeCloseTo(389, 2);
    });
    it('trims the last side wall to W - 0.5 (= 59.5 at W = 60); no dust flap reaches past it', () => {
        const panels = generateDieline(reverseTuck()).panels;
        const span = (id: string) => {
            const xs = panels.find((p) => p.id === id)!.polygon.map((q) => q.x);
            return Math.max(...xs) - Math.min(...xs);
        };
        const maxX = (id: string) => Math.max(...panels.find((p) => p.id === id)!.polygon.map((q) => q.x));
        expect(span('side-1')).toBeCloseTo(60, 3); // first side wall keeps full W
        expect(span('side-2')).toBeCloseTo(59.5, 3); // last side wall trimmed by 0.5
        const wallRight = maxX('side-2');
        expect(maxX('top-dust-2')).toBeLessThanOrEqual(wallRight + 1e-6);
        expect(maxX('bottom-dust-2')).toBeLessThanOrEqual(wallRight + 1e-6);
    });
    it('is the bare plain reverse tuck only: window / doubleTray / snap-lock keep full width', () => {
        const span2 = (p: BoxParams) => {
            const xs = generateDieline(p).panels.find((q) => q.id === 'side-2')!.polygon.map((q) => q.x);
            return Math.max(...xs) - Math.min(...xs);
        };
        expect(span2(reverseTuck({ options: { window: true } }))).toBeCloseTo(60, 3);
        expect(span2(reverseTuck({ options: { bottom: 'snap-lock' } }))).toBeCloseTo(60, 3);
    });
});
