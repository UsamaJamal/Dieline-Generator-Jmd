import { generateDieline, panelLetters } from '@/lib/dieline';
import { bounds, centroid } from '@/lib/dieline/geometry';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams, Pt } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { blockedBox, clearLetter, clearLetterSpot, type LetterLine } from './panelLetterPlace';

const square: Pt[] = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
const outline = (p: Pt[]): LetterLine[] => p.map((a, i) => ({ a, b: p[(i + 1) % p.length] }));
/** Whether the letter's own box (no margin) round `c` touches the line. */
const touches = (c: Pt, size: number, { a, b }: LetterLine) => {
    const [hw, hh] = [0.42 * size, 0.46 * size];
    for (let i = 0; i <= 200; i++) {
        const [x, y] = [a.x + ((b.x - a.x) * i) / 200, a.y + ((b.y - a.y) * i) / 200];
        if (Math.abs(x - c.x) <= hw && Math.abs(y - c.y) <= hh) return true;
    }
    return false;
};

describe('a panel letter keeps off the lines', () => {
    it('stays in the middle of a plain panel', () => {
        expect(clearLetterSpot({ x: 50, y: 50 }, 10, square, outline(square))).toEqual({ x: 50, y: 50 });
    });

    it('moves off a cut that runs through the middle, to the nearest clear place', () => {
        const slot: LetterLine[] = outline([{ x: 20, y: 40 }, { x: 80, y: 40 }, { x: 80, y: 52 }, { x: 20, y: 52 }]);
        const lines = [...outline(square), ...slot];
        const spot = clearLetterSpot({ x: 50, y: 50 }, 10, square, lines);
        expect(spot).not.toEqual({ x: 50, y: 50 });
        expect(lines.some((line) => touches(spot, 10, line))).toBe(false);
        expect(Math.hypot(spot.x - 50, spot.y - 50)).toBeLessThan(20);
    });

    it('keeps its place in a sliver with no room', () => {
        const sliver: Pt[] = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 3 }, { x: 0, y: 3 }];
        expect(clearLetterSpot({ x: 50, y: 1.5 }, 10, sliver, outline(sliver))).toEqual({ x: 50, y: 1.5 });
    });

    it('lays no letter of the tuck end box with handle (112043) on a cut or crease', () => {
        const params = { style: 'tuck-end-handle', length: 120.6, width: 60.6, depth: 200.6, thickness: 0.5, unit: 'mm', material: 'white-350g', construction: 'folding', sizeMode: 'manufacture' } as unknown as BoxParams;
        const result = generateDieline(params);
        const lines = [result.cutPath, ...result.creasePaths].flatMap((d) =>
            svgPathToPolylines(d).flatMap(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((b, i) => ({ a: pts[i], b }))),
        );
        const letters = panelLetters(result.panels);
        let onLine = 0;
        for (const panel of result.panels.filter((q) => letters.has(q.id))) {
            const at = bounds([panel.polygon]);
            const size = Math.max(4, Math.min(11, Math.min(at.width, at.height) * 0.16));
            const middle = centroid(panel.polygon);
            const spot = clearLetterSpot(middle, size, panel.polygon, lines);
            const hit = lines.some((line) => touches(spot, size, line));
            // The roof panels and the tuck have a handle slot through their middle: there the letter moves.
            if (['roof-1', 'roof-3', 'tuck'].includes(panel.id)) {
                expect(lines.some((line) => touches(middle, size, line)), panel.id).toBe(true);
                expect(hit, panel.id).toBe(false);
            }
            if (hit) onLine++;
        }
        expect(onLine).toBe(0);
    });

    it('writes a smaller letter where a number leaves too little room for the usual one', () => {
        const wall = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 20.6 }, { x: 0, y: 20.6 }];
        const number = blockedBox({ x: 25.5, y: 10.3 }, 23.5, 6);
        const { spot, size } = clearLetter({ x: 9, y: 4 }, 4, wall, number);
        expect(size).toBeLessThan(4);
        expect(size).toBeGreaterThan(2);
        expect(spot.y + 0.46 * size <= 4.3 || spot.y - 0.46 * size >= 16.3).toBe(true);
        expect(clearLetter({ x: 25, y: 10 }, 4, wall, [])).toEqual({ spot: { x: 25, y: 10 }, size: 4 });
    });
});
