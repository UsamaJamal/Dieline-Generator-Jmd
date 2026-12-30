import { Path } from 'fabric';
import { describe, expect, it } from 'vitest';
import { extractPart, generateDieline, mirrorPathX } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { telescopeSlits, visibleFefco0300Path } from './telescopeSlitPreview';

const box: BoxParams = {
    style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 6,
    unit: 'mm', construction: 'corrugated', measuredPaperPreset: true,
    // The bleed tongue exists only on BB at 6 mm, not on thick board generally.
    measuredEditorStock: 'corrugated-bb',
};

describe('FEFCO 0300 telescope slit screen preview', () => {
    it.each([false, true])('keeps the cut, fold and bleed aligned through zoom (inside: %s)', inside => {
        const sheet = generateDieline(box);
        for (const part of [null, 'base', 'lid']) {
            const result = extractPart(sheet, part);
            const w = result.overallSize.width;
            const slits = telescopeSlits(result.panels, w, inside);
            expect(slits).toHaveLength(part ? 4 : 8);
            const commands = (path: string) => new Path(inside ? mirrorPathX(path, w) : path).path;
            const cut = commands(result.cutPath), bleed = commands(result.bleedPath);
            const creases = commands(result.creasePaths.join(' '));
            const original = JSON.stringify([cut, bleed, creases]);
            for (const zoom of [0.5, 0.88, 1.5, 4, 12]) {
                const blue = visibleFefco0300Path(cut, slits, zoom, true);
                const green = visibleFefco0300Path(bleed, slits, zoom, true, true);
                const red = visibleFefco0300Path(creases, slits, zoom, true);
                if (zoom >= 4) expect([blue, green, red]).toEqual([cut, bleed, creases]);
                for (const slit of slits) {
                    const centre = (slit.edge + slit.wall) / 2;
                    const back = slit.closedY > slit.top;
                    const mouth = back ? slit.top : slit.bottom;
                    const xs = (path: Path['path'], y: number) => path.flatMap(c =>
                        (c[0] === 'M' || c[0] === 'L') && c[2] === y && Math.abs(c[1] - centre) < 10 ? [c[1]] : [],
                    ).sort((a, b) => a - b);
                    const walls = xs(blue, mouth);
                    const tongue = xs(green, mouth + (back ? -5 : 5));
                    expect(walls).toHaveLength(2);
                    expect(tongue).toHaveLength(2);
                    expect(walls[0] + walls[1]).toBeCloseTo(2 * centre, 6);
                    expect(tongue[0] + tongue[1]).toBeCloseTo(2 * centre, 6);
                    expect((tongue[0] - walls[0]) * zoom).toBeGreaterThan(1);
                    expect((walls[1] - tongue[1]) * zoom).toBeGreaterThan(1);
                    expect((tongue[1] - tongue[0]) * zoom).toBeGreaterThan(1.2);
                    expect(xs(blue, slit.closedY)).toEqual([centre]);
                    expect(xs(red, slit.closedY)).toContain(centre);
                    expect(xs(red, slit.closedY + (back ? -1 : 1)).some(x => walls.includes(x))).toBe(true);
                }
            }
            expect(JSON.stringify([cut, bleed, creases])).toBe(original);
        }
    });

    it('keeps the E bleed rectangular at fit and inspection zoom', () => {
        const result = generateDieline({ ...box, thickness: 1.5 });
        const slots = telescopeSlits(result.panels, result.overallSize.width, false);
        const green = new Path(result.bleedPath).path;
        for (const zoom of [0.5, 5])
            expect(visibleFefco0300Path(green, slots, zoom, false, true)).toEqual(green);
    });
});
