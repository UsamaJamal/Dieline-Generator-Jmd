import { generateDieline } from '@/lib/dieline';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { LABEL_CHAR_EM, LABEL_LINE_EM, sheetLabelLayout, sheetLabelSize } from './sheetLabelText';

describe('names over the pieces of a combined sheet', () => {
    it('are at most a size that reads with the whole sheet on screen', () => {
        expect(sheetLabelSize({ width: 1148.5, height: 1791.5 })).toBe(32);
        expect(sheetLabelSize({ width: 400, height: 300 })).toBe(12);
        expect(sheetLabelSize({ width: 900, height: 700 })).toBeCloseTo(19.8, 6);
    });

    it('keeps a short name on one line at the full size and breaks a long one between words', () => {
        const overall = { width: 1000, height: 1500 };
        expect(sheetLabelLayout([{ text: 'Lid', x: 0, y: 0, width: 97 }], overall)).toEqual({ size: 32, texts: ['Lid'] });
        const { size, texts } = sheetLabelLayout(
            [
                { text: 'Hard board paper of cover box', x: 0, y: 0, width: 280 },
                { text: 'Lid', x: 300, y: 0, width: 97 },
            ],
            overall,
        );
        expect(size).toBe(32);
        expect(texts).toEqual(['Hard board\npaper of cover\nbox', 'Lid']);
    });

    it('writes every name of the flip top luxury rigid box (360130) whole, clear of the next name and of the piece above', () => {
        const params = { style: 'rigid-flip-top-luxury', length: 254, width: 200, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, magnet: true } } as unknown as BoxParams;
        const result = generateDieline(params);
        const names = result.sheetLabels!;
        const cuts = svgPathToPolylines(result.cutPath).flatMap(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((b, i) => ({ a: pts[i], b })));
        const { size, texts } = sheetLabelLayout(names, result.overallSize, cuts);
        expect(names).toHaveLength(11);
        // Readable with the whole 1148.5 x 1791.5 mm sheet on screen (it was 4 mm when a name had to fit on one line).
        expect(size).toBeGreaterThanOrEqual(24);
        names.forEach((name, i) => {
            const lines = texts[i].split('\n');
            expect(lines.join(' '), name.text).toBe(name.text);
            expect(lines.length).toBeLessThanOrEqual(3);
            const right = name.x + Math.max(...lines.map((line) => line.length)) * LABEL_CHAR_EM * size;
            const top = name.y - lines.length * LABEL_LINE_EM * size;
            for (const other of names) if (other !== name && Math.abs(other.y - name.y) < size && other.x > name.x) expect(right, texts[i]).toBeLessThan(other.x);
            for (const { a, b } of cuts) {
                if (Math.min(a.y, b.y) >= name.y - 1 || Math.max(a.x, b.x) <= name.x || Math.min(a.x, b.x) >= right) continue;
                expect(Math.max(a.y, b.y), `${texts[i]} over the piece above`).toBeLessThan(top);
            }
        });
    });
});
