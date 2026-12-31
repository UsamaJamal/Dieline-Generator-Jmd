import { describe, expect, it } from 'vitest';
import { pacdoraFormSize } from './size';

/**
 * Where Pacdora's own form moves one dimension with another (read on its editor pages, December 2026), the editor
 * does the same when a size is typed. The numbers below are sizes Pacdora drew, not ours.
 */
describe('a typed size as Pacdora\'s form takes it', () => {
    it('156000: the height comes down to the width or the length, whichever is smaller', () => {
        const box = (length: number, width: number, depth: number) => ({ style: 'fefco-0471' as const, length, width, depth });
        // Pacdora's default height of 83.5 was drawn 66 high at 66 x 102 and 83 high at 83 x 102 (range sweep, 24 December 2026).
        expect(pacdoraFormSize(box(66, 102, 83.5))).toEqual({ depth: 66 });
        expect(pacdoraFormSize(box(83, 102, 83.5))).toEqual({ depth: 83 });
        // A width typed under the height lowers the height to the width.
        expect(pacdoraFormSize(box(165, 80, 83.5))).toEqual({ depth: 80 });
        // Height = width is drawn; a lower height is left alone.
        expect(pacdoraFormSize(box(165, 102, 102))).toEqual({});
        expect(pacdoraFormSize(box(165, 102, 83.5))).toEqual({});
    });

    it('112043: a width above the length is drawn as the length', () => {
        const box = (length: number, width: number) => ({ style: 'tuck-end-handle' as const, length, width, depth: 150.6 });
        expect(pacdoraFormSize(box(70.6, 80.6))).toEqual({ width: 70.6 });
        expect(pacdoraFormSize(box(120.6, 60.6))).toEqual({});
    });

    it('16302001: square, its height from the length to twice the length', () => {
        const box = (length: number, width: number, depth: number) => ({ style: 'slide-square-gift' as const, length, width, depth });
        expect(pacdoraFormSize(box(69, 100, 100))).toEqual({ width: 69 });
        expect(pacdoraFormSize(box(100, 100, 250))).toEqual({ depth: 200 });
        expect(pacdoraFormSize(box(100, 100, 60))).toEqual({ depth: 100 });
        expect(pacdoraFormSize(box(100, 100, 138))).toEqual({});
    });

    it('102051: a width above the length is drawn as the length', () => {
        const box = (length: number, width: number) => ({ style: 'hanging-flip-top-window' as const, length, width, depth: 100 });
        expect(pacdoraFormSize(box(60, 80))).toEqual({ width: 60 });
        expect(pacdoraFormSize(box(120, 20))).toEqual({});
    });

    it('156260: a height above the length is drawn as the length, above the width it stays', () => {
        const box = (length: number, width: number, depth: number) => ({ style: 'flip-top-folio' as const, length, width, depth });
        expect(pacdoraFormSize(box(60, 100, 80))).toEqual({ depth: 60 });
        expect(pacdoraFormSize(box(200, 60, 80))).toEqual({});
    });

    it('10001029: length, width and height clamp at 15, 10.6 and 15.6, width at most 2.5 lengths', () => {
        const box = (length: number, width: number, depth: number) =>
            ({ style: 'reverse-tuck' as const, length, width, depth, options: { bodyLotion: true } });
        // Pacdora sweep 2026-12-31: clamps L15/W10.6/H15.6, W ~2.5L (factor fitted, threshold not probed).
        // Both bounds apply to the resulting dimensions, including the fitted 2.5L cap.
        expect(pacdoraFormSize(box(10, 45, 120))).toEqual({ length: 15, width: 37.5 });
        expect(pacdoraFormSize(box(10, 30, 120))).toEqual({ length: 15 });
        expect(pacdoraFormSize(box(60, 5, 120))).toEqual({ width: 10.6 });
        expect(pacdoraFormSize(box(60, 45, 10))).toEqual({ depth: 15.6 });
        expect(pacdoraFormSize(box(60, 200, 120))).toEqual({ width: 150 });
        expect(pacdoraFormSize(box(60, 45, 120))).toEqual({});
    });

    it('151010: length and width clamp at 22, a 20 height is accepted', () => {
        const box = (length: number, width: number, depth: number) =>
            ({ style: 'fefco-0409' as const, length, width, depth });
        // Pacdora partial inspection 2026-12-31: L20 drawn 22, W22, H20 accepted.
        // The width cannot exceed the clamped length.
        expect(pacdoraFormSize(box(20, 202, 62))).toEqual({ length: 22, width: 22 });
        expect(pacdoraFormSize(box(20, 22, 62))).toEqual({ length: 22 });
        expect(pacdoraFormSize(box(305, 20, 62))).toEqual({ width: 22 });
        expect(pacdoraFormSize(box(305, 202, 20))).toEqual({});
        expect(pacdoraFormSize(box(305, 202, 62))).toEqual({});
    });

    it('112030: width follows length, length clamps at 15, height at 20.6', () => {
        const box = (length: number, width: number, depth: number) =>
            ({ style: 'reverse-tuck' as const, length, width, depth, options: { partyFavor: true } });
        // Pacdora sweep 2026-12-31: L=W linked, L clamp 15, H clamp 20.6.
        expect(pacdoraFormSize(box(160, 100, 160))).toEqual({ width: 160 });
        expect(pacdoraFormSize(box(10, 10, 160))).toEqual({ length: 15, width: 15 });
        expect(pacdoraFormSize(box(160, 160, 10))).toEqual({ depth: 20.6 });
        expect(pacdoraFormSize(box(160, 160, 160))).toEqual({});
    });

    it('leaves every other box as typed', () => {
        expect(pacdoraFormSize({ style: 'mailer', length: 50, width: 80, depth: 200 })).toEqual({});
    });
});
