import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import type { BoxParams, DielineResult } from '@/types/design';
import { inTwoLines, layOutSheetNames } from './sheetNames';

const luxury = (length: number, width: number, depth: number) => {
    const { params } = JSON.parse(readFileSync('resources/js/lib/dieline/reference/range/360011.json', 'utf8'));
    return generateDieline({ ...params, length, width, depth } as BoxParams);
};

describe('names over the sheets', () => {
    it('breaks a long name where the longer line is shortest, never before a dash', () => {
        expect(inTwoLines('Hard board paper of bottom box')).toEqual(['Hard board paper', 'of bottom box']);
        expect(inTwoLines('Inside - Wrapping paper of top box')).toEqual(['Inside - Wrapping', 'paper of top box']);
        expect(inTwoLines('Drawer · liner')).toEqual(['Drawer ·', 'liner']);
        expect(inTwoLines('Tray')).toEqual(['Tray', '']);
    });

    it.each([[100, 102, 30, 10], [260, 210, 60, 14]])('are large enough to read on 360011 at %s × %s × %s mm', (length, width, depth, least) => {
        const result = luxury(length, width, depth);
        for (const inside of [false, true]) expect(layOutSheetNames(result, inside).size).toBeGreaterThan(least);
    });

    it.each([[100, 102, 30], [260, 210, 60], [60, 60, 20]])('keep clear of each other and of the sheets on 360011 at %s × %s × %s mm', (length, width, depth) => {
        const result = luxury(length, width, depth);
        const { size, names } = layOutSheetNames(result);
        const boxes = names.map((n) => ({ x: n.x, right: n.x + 0.57 * size * Math.max(...n.text.split('\n').map((t) => t.length)), y: n.y - 1.13 * size * n.lines, bottom: n.y }));
        const sheets = result.panels.map((p) => ({ x: Math.min(...p.polygon.map((q) => q.x)), right: Math.max(...p.polygon.map((q) => q.x)), y: Math.min(...p.polygon.map((q) => q.y)), bottom: Math.max(...p.polygon.map((q) => q.y)) }));
        const meet = (a: typeof boxes[number], b: typeof boxes[number]) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
        boxes.forEach((a, i) => {
            expect(boxes.some((b, j) => j !== i && meet(a, b))).toBe(false);
            expect(sheets.some((b) => meet(a, b))).toBe(false);
        });
    });

    it('starts the last name of a row left of a narrow sheet instead of making every name small', () => {
        const label = (text: string, x: number, width: number) => ({ text, x, y: 100, width });
        const result = { overallSize: { width: 700, height: 600 }, panels: [], sheetLabels: [label('Bottom hard board of exterior box', 0, 124), label('Left - Connection paper', 246, 60), label('Right - Connection paper', 640, 60)] } as unknown as DielineResult;
        const { size, names } = layOutSheetNames(result);
        expect(size).toBeGreaterThan(14);
        expect(names[2].x).toBeLessThan(640);
        expect(names[2].x).toBeGreaterThan(246 + 60);
    });

    it('gives a box of one sheet no names', () => {
        const { params, rows } = JSON.parse(readFileSync('resources/js/lib/dieline/reference/range/10001001.json', 'utf8'));
        const [length, width, depth] = rows[0].size;
        expect(layOutSheetNames(generateDieline({ ...params, length, width, depth } as BoxParams))).toEqual({ size: 0, names: [], top: 0 });
    });
});
