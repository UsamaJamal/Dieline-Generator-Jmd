import sweep from '@/fixtures/dielines/sweeps/flip-top-boxes-fixed-150440.json';
import { flapGroups, generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from './dielineAnnotations';
import { flapMarks } from './flapAnnotations';

/** The numbers as they are drawn: a reference number is 1.4 times its font, a character 0.58 em wide at most. */
const drawn = (m: { font?: number; text: string }) => ({ h: m.font! * 1.4 * 0.72, w: m.text.length * 0.58 * m.font! * 1.4 });
const box = (length: number, width: number, depth: number, thickness: number, over: Partial<BoxParams> = {}) =>
    ({ style: 'flip-top-fixed', length, width, depth, thickness, unit: 'mm', construction: 'folding', ...over }) as BoxParams;
const all = (p: BoxParams, side: 'outside' | 'inside' = 'outside') => flapGroups(p).flatMap((g) => flapMarks(generateDieline(p), p, side, g.key));

describe('150440: the Details numbers stand where Pacdora has them', () => {
    // Middle of each number on the page, all groups open, 30 December 2026; `height` is its text box there.
    it.each(sweep.places.map((r) => [`${r.input.join(' x ')} on ${r.stock}`, r] as const))('%s', (_name, { stock, input: [l, w, h, t], sizes, height, at }) => {
        const marks = all(box(l, w, h, t, { measuredEditorStock: stock, flapSizes: sizes }));
        for (const [key, [x, y]] of Object.entries(at)) {
            const mark = marks.find((m) => m.key === key)!;
            expect(mark.text, key).toMatch(/^[\d.]+$/);
            expect(Math.hypot(mark.at.x - x, mark.at.y - y), `${key} ${mark.at.x.toFixed(1)}, ${mark.at.y.toFixed(1)} / ${x}, ${y}`).toBeLessThanOrEqual(height * 0.15);
        }
    });

    it.each(sweep.lengthArrow.map((r) => [r.input.join(' x '), r] as const))('draws the length as far under the back as the page, %s', (_name, { input: [l, w, h, t], down }) => {
        const p = box(l, w, h, t, { measuredEditorStock: 'corrugated-e' });
        const [length, width] = pickBasicDimensions(generateDieline(p), 'outside', p);
        expect([length.orientation, width.orientation, width.y2 - width.y1]).toEqual(['horizontal', 'vertical', expect.closeTo(w, 1)]);
        expect(Math.abs(length.y1 - width.y1 - down)).toBeLessThanOrEqual(0.1);
    });

    it.each([[333, 101, 41, 1.5], [1000, 600, 41, 0.5], [1000, 600, 22, 1.5], [2000, 2000, 60, 0.5], [2000, 1000, 500, 4], [1000, 41, 41, 0.5], [600, 300, 100, 0.5]])('%d x %d x %d on %d mm: length, width and height clear of each other and of the creases beside them', (l, w, h, t) => {
        for (const side of ['outside', 'inside'] as const) {
            const p = box(l, w, h, t), result = generateDieline(p), [length, width, height] = pickBasicDimensions(result, side, p);
            const at = (s: typeof length) => ({ x: s.labelAt?.x ?? (s.x1 + s.x2) / 2, y: s.labelAt?.y ?? (s.y1 + s.y2) / 2 + (s.labelBelowLine ? s.labelOffsetMm! : 0), h: s.fontSizeMm! * 0.72, w: `${s.valueMm} mm`.length * 0.6 * s.fontSizeMm! });
            const [a, b, c] = [length, width, height].map(at);
            for (const [p, q] of [[a, b], [a, c], [b, c]]) expect(Math.abs(p.x - q.x) >= (p.w + q.w) / 2 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2).toBe(true);
            expect(a.y - a.h / 2).toBeGreaterThan(width.y1);
            if (height.labelAt) {
                // On a low wall it stands on the floor, off the length's arrow and off the width's, and can be read as well.
                expect(c.y - c.h / 2).toBeGreaterThan(length.y1);
                expect(Math.abs(c.x - width.x1)).toBeGreaterThan(c.w / 2);
                expect([c.x - c.w / 2 > length.x1, c.x + c.w / 2 < length.x2, c.y + c.h / 2 < width.y2]).toEqual([true, true, true]);
                expect(height.fontSizeMm).toBe(length.fontSizeMm);
            } else expect(c.h).toBeLessThan(height.y2 - height.y1);
            if (h <= 22) expect(height.labelAt).toBeDefined();
            // Wide and long enough to be read with the whole sheet on screen, whatever the height is.
            if (w >= 300) for (const s of [length, width]) expect(s.fontSizeMm! / Math.max(result.overallSize.width, result.overallSize.height)).toBeGreaterThan(0.013);
        }
    });

    it('writes them as the page does, to the hundredth and without a unit', () => {
        const text = Object.fromEntries(all(box(333, 101, 41, 1.5, { measuredEditorStock: 'corrugated-e' })).map((m) => [m.key, m.text]));
        expect(text).toMatchObject({ liner: '15', platform: '15', innerWall: '75.75', endFlap: '51', rootRadius: '1', cornerFlap: '39', gapWidth: '3', gapRadius: '1.5', wing: '33', wingRadius: '9' });
    });

    it.each([[333, 101, 41, 1.5], [600, 300, 100, 0.5], [100, 60, 25, 0.5], [333, 50, 41, 3], [80.6, 40.6, 20.6, 0.5], [500, 42, 125, 0.5], [1000, 500, 250, 4]])('%d x %d x %d on %d mm: none on another, all groups together', (l, w, h, t) => {
        for (const side of ['outside', 'inside'] as const) {
            const marks = all(box(l, w, h, t), side), wrong: string[] = [];
            marks.forEach((a, i) => marks.slice(i + 1).forEach((b) => {
                const [p, q] = [drawn(a), drawn(b)];
                if (Math.abs(a.at.x - b.at.x) < (p.w + q.w) / 2 && Math.abs(a.at.y - b.at.y) < (p.h + q.h) / 2) wrong.push(`${a.key} on ${b.key}`);
            }));
            expect(wrong).toEqual([]);
        }
    });
});
