import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { boxMaxThickness, boxStock } from './boxStock';
import { clampThickness, thicknessRange } from './materials';

const box = (style: BoxParams['style'], options: BoxParams['options'] = {}) =>
    ({ style, options, construction: 'folding', unit: 'mm', length: 100, width: 60, depth: 140, thickness: 0.4 }) as BoxParams;

// Pacdora, 2026-12-18 (docs/pacdora-thickness-limits.md).
describe('thickness limits like Pacdora', () => {
    it('works out the thickest board a box takes from its flutes', () => {
        expect(boxMaxThickness(box('reverse-tuck'))).toBe(3); // 100010: up to B
        expect(boxMaxThickness(box('mailer'))).toBe(5); // 150010: up to A
        expect(boxMaxThickness(box('gift-sleeve'))).toBe(4); // up to BE, as 310140
        expect(boxMaxThickness(box('seal-end'))).toBe(1); // N and F, as 311050
        expect(boxMaxThickness(box('burger'))).toBe(0.8); // N only
        expect(boxMaxThickness(box('fefco-0409'))).toBe(8); // double wall up to AB
        expect(boxMaxThickness(box('fefco-0300'))).toBe(9);
        expect(boxMaxThickness(box('fefco-0331'))).toBe(5);
        expect(boxMaxThickness(box('tray-handles'))).toBe(2);
        expect(boxMaxThickness(box('house-gift'))).toBe(3);
        expect(boxMaxThickness(box('sleeve'))).toBeNull(); // no flute
        expect(boxMaxThickness(box('lid-base', { perfumeLid: true }))).toBe(3); // 16001002: up to B
        expect(boxMaxThickness(box('lid-base'))).toBeNull();
    });

    it('uses the observed flute cutoffs for the new box styles', () => {
        for (const [style, last, blocked, max] of [
            ['house-gift', 'b', 'c', 3],
            ['tray-handles', 'e', 'b', 2],
            ['fefco-0331', 'a', 'bb', 5],
        ] as const) {
            const params = box(style);
            expect(boxStock(params, `corrugated-${last}`)).toBe('on');
            expect(boxStock(params, `corrugated-${blocked}`)).not.toBe('on');
            const range = thicknessRange(params, 'corrugated-custom');
            expect(range?.max).toBe(max);
            expect(clampThickness(100, range)).toBe(max);
        }
    });

    it('keeps each flute in its own range, cut off at the box', () => {
        expect(thicknessRange(box('mailer'), 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
        expect(thicknessRange(box('reverse-tuck'), 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(thicknessRange(box('gift-sleeve'), 'corrugated-be')).toEqual({ min: 4, max: 4, fixed: false });
        expect(thicknessRange(box('seal-end'), 'corrugated-f')).toEqual({ min: 1, max: 1, fixed: false });
        expect(thicknessRange(box('fefco-0409'), 'corrugated-ab')).toEqual({ min: 7, max: 8, fixed: false });
        expect(thicknessRange(box('fefco-0300'), 'corrugated-aa')).toEqual({ min: 9, max: 9, fixed: false });
        expect(thicknessRange(box('fefco-0300'), 'corrugated-custom')).toEqual({ min: 0.8, max: 9, fixed: false });
        expect(thicknessRange(box('fefco-0331'), 'corrugated-custom')).toEqual({ min: 0.8, max: 5, fixed: false });
        expect(thicknessRange(box('tray-handles'), 'corrugated-custom')).toEqual({ min: 0.8, max: 2, fixed: false });
        expect(thicknessRange(box('house-gift'), 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
    });

    it('gives custom boards their range and locks fixed stock', () => {
        expect(thicknessRange(box('reverse-tuck'), 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
        expect(thicknessRange(box('mailer'), 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(box('mailer'), 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(box('mailer'), 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        expect(thicknessRange(box('mailer'), 'white-350g')?.fixed ?? true).toBe(true);
        expect(thicknessRange(box('mailer'), '#ff0000')).toBeNull();
    });

    it('locks Drawer 128020 fixed grades and caps its board at B-flute', () => {
        // Pacdora FREE 128020 live 2026-12-28: default White 210 g t0.27
        // locked, White 350 g t0.5 locked (Basic+Details NOT ENABLED),
        // corrugated on only to B-flute. Manufacture 341.6x241.6x61.
        const drawer = { ...box('drawer'), length: 341.6, width: 241.6, depth: 61, thickness: 0.27, drawer128020: true } as BoxParams;
        expect(boxMaxThickness(drawer)).toBe(3);
        expect(thicknessRange(drawer, 'white-210g')).toEqual({ min: 0.27, max: 0.27, fixed: true });
        expect(thicknessRange(drawer, 'white-350g')).toEqual({ min: 0.5, max: 0.5, fixed: true });
        expect(thicknessRange(drawer, 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(thicknessRange(drawer, 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
        expect(clampThickness(100, thicknessRange(drawer, 'corrugated-custom'))).toBe(3);
        // A custom colour keeps its stock's range (validateParams
        // range-checks the measured stock behind the colour).
        expect(thicknessRange({ ...drawer, thickness: 0.8, measuredEditorStock: 'kraft-custom' }, '#aabbcc'))
            .toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange({ ...drawer, thickness: 0.8, measuredEditorStock: 'corrugated-n' }, '#aabbcc'))
            .toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(drawer, '#aabbcc')).toEqual({ min: 0.2, max: 3, fixed: false });
        // Scope guard: the generic 128030 drawer takes no flute, so the
        // 128020 cap must not leak onto it.
        expect(boxMaxThickness(box('drawer'))).toBeNull();
    });

    it('brings a typed thickness inside the range', () => {
        const range = thicknessRange(box('reverse-tuck'), 'corrugated-custom');
        expect(clampThickness(100, range)).toBe(3);
        expect(clampThickness(0.5, range, 'corrugated-custom')).toBe(1.5);
        expect(clampThickness(0.5, thicknessRange(box('mailer'), 'white-custom'))).toBe(0.5);
    });
});
