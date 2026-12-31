import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { askedBoard, asDrawn } from './drawnBoard';

const box = (style: string, length: number, width: number, depth: number, thickness: number, more: Partial<BoxParams> = {}) =>
    ({ style, length, width, depth, thickness, unit: 'mm', construction: 'folding', ...more }) as BoxParams;

/** Boards Pacdora itself lowers, as its `ccalMap` answered on 30 and 31 December 2026. */
describe('a board thicker than the box takes', () => {
    it.each([
        ['buckle-lock-mailer', [60, 40, 20], 1.5, 1], ['tuck-lid-110090', [164, 164, 270], 4.5, 4], ['tuck-snap-lock', [162.5, 102, 82], 4.5, 4],
        ['christmas-heart-112060', [47.5, 116.8, 188.5], 1.5, 1], ['tuck-round-lock', [230, 20, 310], 3.5, 3], ['flower-lid-base', [69, 69, 98.4], 1.5, 0.5],
        ['magnet-flip-top-151040', [200.6, 100.9, 50.45], 2.5, 2], ['magnet-flip-top-151040', [40, 40, 20], 1, 0.5],
    ] as const)('%s %j at %d mm is drawn at %d mm', (style, [L, W, D], asked, drawn) => {
        const params = asDrawn(box(style, L, W, D, asked));
        expect(params.thickness).toBeCloseTo(drawn, 6);
        expect(askedBoard(params)).toBeCloseTo(asked, 6);
    });

    it('leaves a board that fits, and the boxes never read, alone', () => {
        const fits = box('tuck-lid-110090', 246, 164, 270, 5), other = box('reverse-tuck', 40, 30, 20, 3);
        expect(asDrawn(fits)).toBe(fits);
        expect(asDrawn(other)).toBe(other);
        expect(askedBoard(fits)).toBe(5);
    });

    it('works in inches', () => {
        const params = asDrawn(box('tuck-lid-110090', 164 / 25.4, 164 / 25.4, 270 / 25.4, 4.5 / 25.4, { unit: 'in' }));
        expect(params.thickness * 25.4).toBeCloseTo(4, 1);
        expect(askedBoard(params)).toBeCloseTo(4.5, 6);
    });
});
