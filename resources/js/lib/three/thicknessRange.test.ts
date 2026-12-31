import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { boxMaxThickness, boxStock } from './boxStock';
import { clampThickness, pickedThickness, thicknessRange, withMaterialBoard } from './materials';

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
        const perfume: BoxParams = { ...box('lid-base', { perfumeLid: true }), length: 240, width: 200, depth: 60 };
        expect(boxMaxThickness(perfume)).toBe(3); // 16001002 at its own size: up to B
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

    // Read on Pacdora on 2026-12-29, at the size its page opens with.
    it.each<[BoxParams['style'], string, number, number, number]>([
        ['sweet-lid-base', '16101202', 0.1, 0.5, 0.5],
        ['shopping-bag', '220012', 0.1, 0.5, 0.5],
        ['envelope', '245031', 0.1, 0.4, 0.4],
        ['platform-lid-base', '163030', 0.1, 0.8, 0.5],
        ['tray-handles', '120290', 0.1, 0.8, 0.5],
        ['four-fold-lid-base', '160170', 0.2, 0.5, 0.5],
        ['lid-base', '161015', 0.2, 0.5, 0.5],
        ['drawer', '128030', 0.2, 0.5, 0.5],
        ['pillow', '187000', 0.2, 0.5, 0.5],
        ['sleeve', '240012', 0.2, 0.5, 0.5],
        ['hook-window', '102622', 0.2, 0.8, 0.5],
        ['fish-hang', '189020', 0.2, 0.8, 0.5],
        ['double-snap-lock', '153080', 0.2, 0.8, 0.5],
        ['inserts-dividers', '310260', 0.2, 0.8, 0.5],
    ])('gives custom paper on %s (%s) the range Pacdora shows: %s to %s mm, art to %s', (style, _model, min, max, art) => {
        expect(thicknessRange(box(style), 'white-custom')).toEqual({ min, max, fixed: false });
        expect(thicknessRange(box(style), 'kraft-custom')).toEqual({ min, max, fixed: false });
        expect(thicknessRange(box(style), 'art-custom')).toEqual({ min, max: art, fixed: false });
    });

    it('narrows custom paper with the size where 400 g white goes (114070, 10001001)', () => {
        expect(thicknessRange({ ...box('triangle-twist'), length: 40 }, 'white-custom')?.max).toBe(0.5);
        expect(thicknessRange({ ...box('triangle-twist'), length: 41 }, 'white-custom')?.max).toBe(0.8);
        expect(thicknessRange({ ...box('square-box'), length: 30 }, 'white-custom')?.max).toBe(0.5);
    });

    it('brings a typed thickness inside the range', () => {
        const range = thicknessRange(box('reverse-tuck'), 'corrugated-custom');
        expect(clampThickness(100, range)).toBe(3);
        expect(clampThickness(0.5, range, 'corrugated-custom')).toBe(1.5);
        expect(clampThickness(0.5, thicknessRange(box('mailer'), 'white-custom'))).toBe(0.5);
    });

    // Read on 114090 on 2026-12-28: 0.46 mm kraft to custom kraft gives 0.5, 0.35 mm white to custom white 0.5, custom art 0.2.
    it.each(['reverse-tuck', 'mailer', 'tear-open', 'heart-lock', 'front-open', 'sweet-lid-base', 'square-box', 'gift-sleeve', 'house-gift'] as BoxParams['style'][])(
        'starts a custom board on %s at its own thickness, not at the last stock',
        (style) => {
            for (const thickness of [0.35, 0.46, 0.5, 1.2]) {
                const params = { ...box(style), thickness };
                expect(pickedThickness(params, 'white-custom')).toBe(0.5);
                expect(pickedThickness(params, 'kraft-custom')).toBe(0.5);
                expect(pickedThickness(params, 'art-custom')).toBe(0.2);
                expect(pickedThickness(params, 'corrugated-custom')).toBe(style === 'tear-open' ? 1 : 1.5);
            }
            expect(pickedThickness(box(style), 'kraft-350g', 0.46)).toBe(0.46);
        },
    );

    // Hassan, 2026-12-29: 114090 opened F-flute at 1.2 mm under a limit of 1 to 1. Pacdora draws it at 1; N alone goes 0.8 to 0.8 (15130001).
    it.each<[BoxParams['style'], string, number]>([
        ...(['tear-open', 'auto-lock-lid', 'seal-end', 'folder', 'flip-top', 'hex-lid-base', 'cake-bag', 'macaron'] as const).map((style) => [style, 'corrugated-f', 1] as [BoxParams['style'], string, number]),
        ...(['burger', 'tuck-top-display', 'hexagon-tuck-variation'] as const).map((style) => [style, 'corrugated-n', 0.8] as [BoxParams['style'], string, number]),
        ['mailer', 'corrugated-f', 1.2],
        ['mailer', 'corrugated-n', 1],
        ['front-open', 'corrugated-f', 1.2],
    ])('opens %s in %s at %s mm, inside the box\'s limit', (style, material, mm) => {
        const library = material === 'corrugated-f' ? 1.2 : 1;
        expect(pickedThickness(box(style), material, library)).toBe(mm);
        expect(withMaterialBoard(box(style), material).thickness).toBe(mm);
    });

    it('opens 10201104 in F-flute at 1 mm at its own size, where F is the last flute', () => {
        const own = { ...box('buttonhole-ampoule'), length: 45, width: 45, depth: 60 };
        expect(pickedThickness(own, 'corrugated-f', 1.2)).toBe(1);
        expect(withMaterialBoard(own, 'corrugated-f').thickness).toBe(1);
    });

    it('starts custom flute at the thickest board of a box that takes less than 1.5 mm', () => {
        expect(pickedThickness(box('seal-end'), 'corrugated-custom')).toBe(1);
        expect(pickedThickness(box('burger'), 'corrugated-custom')).toBe(0.8);
    });
});
