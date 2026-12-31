import { Group, Path, Polygon, Rect } from 'fabric';
import { describe, expect, it } from 'vitest';
import { placeBefore, sheetMorph } from './sheetMorph';

const box = (id: string, x: number, w: number, h: number) => ({ id, polygon: [{ x, y: 0 }, { x: x + w, y: 0 }, { x: x + w, y: h }, { x, y: h }] });
const old = [box('a', 0, 100, 50), box('b', 100, 40, 50)];
const now = [box('a', 0, 200, 50), box('b', 200, 40, 50)];

describe('the drawing moves to a new size', () => {
    it('knows where each place was, by the panels around it', () => {
        const place = placeBefore(old, now);
        expect(place({ x: 200, y: 50 })).toEqual({ x: 100, y: 50 });
        expect(place({ x: 100, y: 25 })).toEqual({ x: 50, y: 25 });
        expect(place({ x: 220, y: 0 })).toEqual({ x: 120, y: 0 });
        expect(place({ x: 243, y: -3 })).toEqual({ x: 143, y: -3 });
    });

    it('starts as the old drawing and ends as the new one exactly, labels last', () => {
        const cut = new Path('M 0 0 L 240 0 L 240 50 L 0 50 Z');
        const other = new Path('M 0 0 L 100 0 L 200 0');
        const panel = new Polygon(now[0].polygon);
        const label = new Rect({ width: 20, height: 5, opacity: 0.8 });
        const lines = new Group([cut, other, label]);
        const end = [cut.path, other.path, panel.points];
        const before = new Map<unknown, never>([
            [cut, new Path('M 0 0 L 140 0 L 140 50 L 0 50 Z').path as never],
            [other, [] as never], // made of other pieces than before
            [panel, old[0].polygon as never],
        ]);
        const step = sheetMorph([panel, lines], placeBefore(old, now), (o) => before.get(o));
        step(0);
        expect(cut.path[1]).toEqual(['L', 140, 0]);
        expect(other.path.map((c) => c[1])).toEqual([0, 50, 100]);
        expect(panel.points[1]).toEqual({ x: 100, y: 0 });
        expect(label.opacity).toBe(0);
        step(0.5);
        expect(cut.path[1]).toEqual(['L', 190, 0]);
        step(1);
        expect([cut.path, other.path, panel.points]).toEqual(end);
        expect(cut.path).toBe(end[0]);
        expect(label.opacity).toBe(0.8);
    });
});
