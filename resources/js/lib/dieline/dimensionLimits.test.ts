import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dimensionLimits, formDimensionMin, LIMITS, validateParams } from './index';
import { hangingFlipTopWindowBoard } from './styles/hangingFlipTopWindow102051Profile';
import { hangingFlipTopWindowRules } from './styles/hangingFlipTopWindowDrawing';
import { luxury360090TurnIns } from './styles/rigid-luxury-360090';

/**
 * The largest size Pacdora's own form keeps, read on 25 December 2026 by typing 5000 or 20000 into each field and
 * reading the size off the drawing's labels (docs/pacdora-reverse-engineering, each box's own page).
 */
const PACDORA: [BoxParams['style'], Partial<BoxParams>, [number, number, number]][] = [
    ['cake-handle', { construction: 'folding' }, [2000, 2000, 2000]],
    ['tuck-end-handle', { construction: 'folding' }, [2000.6, 2000.6, 2000.6]],
    ['rigid-flip-top-luxury', { construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, magnet: true } as BoxParams['rigid'] }, [2004, 2000, 1000]],
    ['flip-top-folio', { construction: 'folding' }, [2000, 2000, 2000]],
    ['rigid-box-with-lid', { construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20 } as BoxParams['rigid'] }, [2000, 2000, 2000]],
    ['rigid-luxury-360090', { construction: 'rigid', rigid: { turnIn: 20 } as BoxParams['rigid'] }, [2000, 2000, 2000]],
    ['fefco-0471', { construction: 'folding' }, [2000, 2000, 2000]],
    ['hanging-flip-top-window', { construction: 'folding' }, [2000, 2000, 2000]],
    ['slide-square-gift', { construction: 'folding' }, [2000, 2000, 2000.6]],
    ['rigid-luxury-360151', { construction: 'rigid', rigid: { turnIn: 20 } as BoxParams['rigid'] }, [2004, 2006, 2006]],
];
const sides = ['length', 'width', 'depth'] as const;
const sizeErrors = (p: BoxParams) => validateParams(p).filter((e) => e.includes('must be between'));

describe('the size limit follows Pacdora, box by box', () => {
    for (const [style, base, caps] of PACDORA) {
        it(`${style}: ${caps.join(' × ')} mm`, () => {
            const at = { unit: 'mm', style, thickness: base.construction === 'rigid' ? 2 : 0.5, ...base, length: caps[0], width: caps[1], depth: caps[2] } as BoxParams;
            sides.forEach((side, i) => expect(dimensionLimits(at, side)).toEqual({ min: LIMITS.dimension.min, max: caps[i] }));
            expect(sizeErrors(at)).toEqual([]);
            sides.forEach((side, i) => {
                const errors = sizeErrors({ ...at, [side]: caps[i] + 1 });
                expect(errors).toHaveLength(1);
                expect(errors[0]).toContain(`${caps[i]} mm`);
            });
        });
    }

    it('360130 and 360151: the limit moves with the board, as Pacdora keeps the inside at 2000', () => {
        const flip = (board: number) => ({ unit: 'mm', style: 'rigid-flip-top-luxury', construction: 'rigid', thickness: board, rigid: { boardThickness: board, turnIn: 20, magnet: true }, length: 300, width: 200, depth: 100 }) as BoxParams;
        expect(sides.map((side) => dimensionLimits(flip(2), side).max)).toEqual([2004, 2000, 1000]);
        expect(sides.map((side) => dimensionLimits(flip(3), side).max)).toEqual([2006, 2000, 1000]);
        expect(sizeErrors({ ...flip(3), length: 2006 })).toEqual([]);
        expect(sizeErrors({ ...flip(2), length: 2006 })).toHaveLength(1);
        const luxury = (board: number) => ({ unit: 'mm', style: 'rigid-luxury-360151', construction: 'rigid', thickness: board, rigid: { turnIn: 20 }, length: 300, width: 300, depth: 300 }) as BoxParams;
        expect(sides.map((side) => dimensionLimits(luxury(2), side).max)).toEqual([2004, 2006, 2006]);
        expect(sides.map((side) => dimensionLimits(luxury(3), side).max)).toEqual([2006, 2009, 2009]);
        expect(sizeErrors({ ...luxury(3), length: 2006, width: 2009, depth: 2009 })).toEqual([]);
        expect(sizeErrors({ ...luxury(2), width: 2009 })).toHaveLength(1);
    });

    it('112043: the limit is an inside of 2000 and the room the board takes', () => {
        const tuck = (thickness: number) => ({ unit: 'mm', style: 'tuck-end-handle', construction: 'folding', thickness, length: 300, width: 100, depth: 200 }) as BoxParams;
        expect(sides.map((side) => dimensionLimits(tuck(0.5), side).max)).toEqual([2000.6, 2000.6, 2000.6]);
        expect(sides.map((side) => dimensionLimits(tuck(1), side).max)).toEqual([2001, 2001, 2001]);
        expect(sizeErrors({ ...tuck(1), length: 2001 })).toEqual([]);
        expect(sizeErrors({ ...tuck(0.5), length: 2001 })).toHaveLength(1);
        const gift = (thickness: number) => ({ unit: 'mm', style: 'slide-square-gift', construction: 'folding', thickness, length: 125, width: 125, depth: 150 }) as BoxParams;
        expect(sides.map((side) => dimensionLimits(gift(0.5), side).max)).toEqual([2000, 2000, 2000.6]);
        expect(sides.map((side) => dimensionLimits(gift(0.2), side).max)).toEqual([2000, 2000, 2000.2]);
    });

    it('a box whose Pacdora limit was not read keeps the shared limit', () => {
        const other = { unit: 'mm', style: 'mailer', construction: 'folding', length: 300, width: 200, depth: 100, thickness: 1.5 } as BoxParams;
        sides.forEach((side) => expect(dimensionLimits(other, side)).toEqual(LIMITS.dimension));
        expect(sizeErrors({ ...other, length: LIMITS.dimension.max + 1 })).toHaveLength(1);
    });
});

describe('boxes with no largest size (Hassan, 31 December 2026)', () => {
    it.each([
        ['one-piece-folder', {}], ['polygon', { options: { sides: 8 } }], ['reverse-tuck', { options: { bottom: 'auto-lock' } }], ['folder', {}],
        ['rigid-jewelry', { construction: 'rigid' }], ['ribbon-tray', {}], ['front-open', {}],
    ] as [BoxParams['style'], Partial<BoxParams>][])('%s takes 1600 mm and more, and still not under 20', (style, rest) => {
        const box = { unit: 'mm', style, construction: 'folding', thickness: 1.5, length: 300, width: 200, depth: 100, ...rest } as BoxParams;
        for (const side of sides) {
            expect(validateParams({ ...box, [side]: 1600 }).filter((e) => / must be (at least|between) .* mm/.test(e) && /^(Length|Width|Depth)/.test(e))).toEqual([]);
            expect(validateParams({ ...box, [side]: 5 }).join()).toContain('must be at least 20 mm.');
        }
    });

    it('362010 takes a height of 20 mm: its turn-in is its own', () => {
        const box = { unit: 'mm', style: 'rigid-jewelry-drawer', construction: 'rigid', thickness: 2, length: 184, width: 104, depth: 20, rigid: { boardThickness: 2, turnIn: 20 } } as BoxParams;
        expect(validateParams(box)).toEqual([]);
    });

    it.each(['book-sleeve', 'gusset-auto-lock', 'auto-lock-lid', 'finger-lid-base', 'snap-back-open', 'four-fold-lid-base', 'triangle-twist', 'folding-display'] as const)('leaves %s, assigned to another developer, as it was', (style) => {
        expect(dimensionLimits({ style, unit: 'mm' }, 'length').max).toBe(LIMITS.dimension.max);
    });

    it('leaves another box of the same style as it was', () => {
        expect(dimensionLimits({ style: 'reverse-tuck', unit: 'mm', options: { partyFavor: true } }, 'length').max).toBe(LIMITS.dimension.max);
    });
});

describe('the smallest size the form takes follows Pacdora, box by box (read 28 and 29 December 2026)', () => {
    it.each([
        ['cake-handle', 0.5, [20.6, 20.6, 20.6]],
        ['tuck-end-handle', 0.5, [20, 20, 20]],
        ['flip-top-folio', 0.5, [20.4, 20.6, 20.6]],
        ['fefco-0471', 0.5, [20.4, 20.6, 21.1]],
        ['hanging-flip-top-window', 0.5, [20.6, 20.6, 21.6]],
        ['hanging-flip-top-window', 3, [24, 24, 30]],
        ['slide-square-gift', 0.5, [20, 20, 20]],
        ['rigid-flip-top-luxury', 2, [44, 40, 20]],
        ['rigid-box-with-lid', 2, [40, 30, 20]],
        ['rigid-luxury-360090', 2, [40, 30, 20]],
        ['rigid-luxury-360151', 2, [54, 56, 31]],
        ['mailer', 1.5, [20, 20, 20]],
    ] as [BoxParams['style'], number, number[]][])('%s on %d mm: %j', (style, thickness, least) => {
        expect(sides.map((side) => formDimensionMin({ style, thickness, unit: 'mm' }, side))).toEqual(least);
    });

    it('a saved design under it stays valid', () => {
        expect(sizeErrors({ unit: 'mm', style: 'hanging-flip-top-window', construction: 'folding', thickness: 0.5, length: 120, width: 20, depth: 160 } as BoxParams)).toEqual([]);
    });
});

describe('rules that only show on a large box (read on Pacdora, 25 December 2026)', () => {
    it('102051: the hang hole’s end rounds stop at 10 mm', () => {
        const board = hangingFlipTopWindowBoard(0.5);
        const end = (L: number, W: number) => hangingFlipTopWindowRules(L, W, 160, board).holeEnd;
        expect(end(720, 200)).toBe(9);
        expect([800, 880, 960, 1200, 1600, 2000].map((L) => end(L, 200))).toEqual([10, 10, 10, 10, 10, 10]);
        expect(end(2000, 2000)).toBe(10);
        expect(end(2000, 150)).toBe(3);
    });

    it('360090: the corner ears are 30 mm from a height of 120, the trays’ turn-ins stay 20', () => {
        expect(luxury360090TurnIns(119.5, 300, 1999)).toEqual({ ear: 20, tray: 20 });
        for (const H of [120, 121, 150, 500, 2000]) expect(luxury360090TurnIns(H, 300, 1999)).toEqual({ ear: 30, tray: 20 });
        expect(luxury360090TurnIns(150, 300, 50).ear).toBe(25);
        expect(luxury360090TurnIns(150, 300, 59).ear).toBe(29);
        expect(luxury360090TurnIns(150, 300, 61).ear).toBe(30);
        expect(luxury360090TurnIns(150, 60, 120)).toEqual({ ear: 30, tray: 15 });
        expect(luxury360090TurnIns(150, 99, 120)).toEqual({ ear: 30, tray: 15 });
        expect(luxury360090TurnIns(150, 100, 120)).toEqual({ ear: 30, tray: 20 });
    });
});
