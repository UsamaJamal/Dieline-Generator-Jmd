import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { generateDieline, resolveFlaps } from './index';
import { pacdoraFormSize } from './size';
import { insertSupportPanels } from './styles/insert-support';

/**
 * Pacdora 310140 off the measured stock rows: no measuredPaperPreset, so
 * these are the parametric drawings a changed size or a custom thickness
 * between the named grades produces. Pacdora readings (2026-12-30) at
 * 200.6 x 100.6 x 50.3 mm: overall width stays 301.2 and overall height
 * is 351.8 - 2t, checked at custom white/kraft 0.5 (350.8), custom art
 * 0.35 (351.1) and custom corrugated 2.4 (347.0). Every measured stock
 * row in support-310140-stocks.json obeys the same height rule.
 */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({
    style: 'insert-support', length: 200.6, width: 100.6, depth: 50.3,
    thickness: 0.5, unit: 'mm', construction: 'folding',
    flapSizes: { standard: true }, ...over,
});

describe('310140 parametric overall size and bleed', () => {
    it.each([
        // Custom paper ranges: white/kraft 0.2-0.8, art 0.2-0.5.
        [0.2, 351.4, 3], [0.35, 351.1, 3], [0.5, 350.8, 3],
        // Custom corrugated 0.8-4, opening 1.5, mid 2.4.
        [0.8, 350.2, 5], [1.5, 348.8, 5], [2.4, 347.0, 5], [4, 343.8, 5],
    ])('t=%s gives 301.2 x %s with bleed %s', (t, height, bleed) => {
        const params = box({ thickness: t });
        const size = generateDieline(params).overallSize;
        expect(size.width).toBeCloseTo(301.2, 5);
        expect(size.height).toBeCloseTo(height, 5);
        expect(resolveFlaps(params).bleed).toBe(bleed);
        expect(generateDieline(params).bleed).toBe(bleed);
    });

    it('matches the read slot, thumb and support tab at the default size', () => {
        // Pacdora 310140 (2026-12-31): slot X134 Y67, thumb 7.5,
        // support tab 25 at 200.6 x 100.6 x 50.3, white 350.
        const f = resolveFlaps(box());
        expect(f.holeSize).toBe(134);
        expect(f.slotWidth).toBe(67);
        expect(f.thumbRadius).toBe(7.5);
        expect(f.tab).toBe(25);
    });

    it('keeps height = 351.8 - 2t at every 0.1 mm custom paper step', () => {
        // Custom white/kraft 0.2-0.8: read heights 351.4 down to 350.2.
        for (let i = 2; i <= 8; i++) {
            const t = i / 10;
            const size = generateDieline(box({ thickness: t })).overallSize;
            expect(size.width, `t=${t}`).toBeCloseTo(301.2, 5);
            expect(size.height, `t=${t}`).toBeCloseTo(351.8 - 2 * t, 5);
        }
    });

    it('keeps height = 351.8 - 2t at every 0.1 mm custom corrugated step', () => {
        for (let i = 8; i <= 40; i++) {
            const t = i / 10;
            const size = generateDieline(box({ thickness: t })).overallSize;
            expect(size.width, `t=${t}`).toBeCloseTo(301.2, 5);
            expect(size.height, `t=${t}`).toBeCloseTo(351.8 - 2 * t, 5);
        }
    });

    it('has no safe line and Pacdora size clamps L/W 20.6, H 30.3', () => {
        expect(generateDieline(box()).safePath).toBe('');
        expect(generateDieline(box({ thickness: 1.5 })).safePath).toBe('');
        expect(pacdoraFormSize({ style: 'insert-support', length: 10, width: 10, depth: 10, unit: 'mm' })).toEqual({ length: 20.6, width: 20.6, depth: 30.3 });
        expect(pacdoraFormSize(box())).toEqual({});
    });

    it('moves overall size with L/W/H and thickness together', () => {
        // Width L + 2H; height 2*tab + 2W + 2H - 2t, tab = floor(H/2).
        const params = box({ length: 300, width: 160, depth: 70, thickness: 2.4 });
        const size = generateDieline(params).overallSize;
        expect(size.width).toBeCloseTo(440, 5);
        expect(size.height).toBeCloseTo(525.2, 5);
        expect(resolveFlaps(params).bleed).toBe(5);
    });

    it('matches Pacdora large sheet and material menu by dimension', () => {
        // Re-inspection 2026-12-31: 400x300x150 sheet 700x1049
        // (tab 75 = H/2), art greyed large, A onward greyed below
        // Custom at default, no art 157g.
        const large = box({ length: 400, width: 300, depth: 150 });
        expect(generateDieline(large).overallSize).toEqual({ width: 700, height: 1049 });
        expect(resolveFlaps(large).tab).toBe(75);
        const items = (p: BoxParams) => pickerMaterialGroups(p).flatMap((g) => g.items);
        const atDefault = items(box());
        expect(atDefault.some((i) => i.value === 'art-157g')).toBe(false);
        const corr = pickerMaterialGroups(box()).find((g) => g.group === 'Corrugated Board')!.items;
        const customAt = corr.findIndex((i) => i.value === 'corrugated-custom');
        expect(corr.slice(customAt + 1).every((i) => i.disabled)).toBe(true);
        expect(corr.find((i) => i.value === 'corrugated-a')?.disabled).toBe(true);
        expect(items(large).filter((i) => i.value.startsWith('art-')).every((i) => i.disabled)).toBe(true);
    });
});

describe('310140 parametric corrugated return', () => {
    const hinges = (t: number) => {
        const panels = insertSupportPanels(box({ thickness: t }));
        const at = (id: string) => panels.find((p) => p.id === id)!;
        return {
            shelf: at('shelf').hinge!.a.y,
            riser: at('riser').hinge!.a.y,
            extra: at('riser').creases?.[0].a.y,
        };
    };

    it('has no return strip or second score on paper or N-flute', () => {
        // Shelf W - 2t from the leg score at tab = 25.
        expect(hinges(0.5)).toEqual({ shelf: 124.6, riser: 149.6, extra: undefined });
        expect(hinges(1)).toEqual({ shelf: 123.6, riser: 148.6, extra: undefined });
    });

    it.each([
        // [t, shelf score, riser score, second score] as measured on the
        // F/E/B/BE stock rows, and at the custom corrugated mid 2.4.
        [1.2, 120.8, 148.2, 145.8],
        [1.5, 119.6, 147.6, 144.6],
        [2.4, 117.8, 145.8, 142.8],
        [3, 116.6, 144.6, 141.6],
        [4, 114.6, 142.6, 139.6],
    ])('t=%s splits shelf/riser at %s/%s with second score %s', (t, shelf, riser, extra) => {
        const got = hinges(t);
        expect(got.shelf).toBeCloseTo(shelf, 5);
        expect(got.riser).toBeCloseTo(riser, 5);
        expect(got.extra).toBeCloseTo(extra, 5);
    });

    it('keeps full-caliper relief on thick corrugated', () => {
        expect(resolveFlaps(box({ thickness: 4 })).relief).toBeCloseTo(4, 5);
        expect(resolveFlaps(box({ thickness: 2.4 })).relief).toBeCloseTo(2.4, 5);
    });
});
