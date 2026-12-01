import { describe, expect, it } from 'vitest';
import type { BoxParams, BoxStyle } from '../../types/design';
import { generateDieline } from './index';

const base: Omit<BoxParams, 'style'> = {
    length: 300,
    width: 200,
    depth: 150,
    thickness: 3,
    unit: 'mm',
    construction: 'corrugated',
};

const styles: BoxStyle[] = [
    'rsc',
    'full-overlap',
    'half-slotted',
    'five-panel-folder',
    'seal-end',
    'gable',
    'auto-bottom',
    'four-corner-tray',
];

describe('corrugated / FEFCO slotted styles', () => {
    for (const style of styles) {
        it(`${style}: produces a valid dieline`, () => {
            const result = generateDieline({ ...base, style });
            expect(result.panels.length).toBeGreaterThan(4);
            expect(result.cutPath.length).toBeGreaterThan(0);
            expect(result.creasePaths.length).toBeGreaterThan(0);
            expect(result.bleedPath.length).toBeGreaterThan(0);
            expect(result.overallSize.width).toBeGreaterThan(0);
            expect(result.overallSize.height).toBeGreaterThan(0);
            // Every panel polygon is a closed ring of finite points.
            for (const p of result.panels) {
                expect(p.polygon.length).toBeGreaterThanOrEqual(3);
                for (const q of p.polygon) {
                    expect(Number.isFinite(q.x)).toBe(true);
                    expect(Number.isFinite(q.y)).toBe(true);
                }
            }
        });
    }

    it('rsc has four walls, a glue joint and eight flaps', () => {
        const r = generateDieline({ ...base, style: 'rsc' });
        const ids = r.panels.map((p) => p.id);
        expect(ids).toEqual(expect.arrayContaining(['back', 'side-1', 'front', 'side-2', 'glue']));
        expect(ids.filter((id) => id.startsWith('top-')).length).toBe(4);
        expect(ids.filter((id) => id.startsWith('bottom-')).length).toBe(4);
    });

    it('half-slotted has no top flaps (open top)', () => {
        const r = generateDieline({ ...base, style: 'half-slotted' });
        const tops = r.panels.filter((p) => p.id.startsWith('top-'));
        expect(tops.length).toBe(0);
    });

    it('full-overlap length flaps reach the full width', () => {
        const r = generateDieline({ ...base, style: 'full-overlap' });
        const backTop = r.panels.find((p) => p.id === 'top-back')!;
        const ys = backTop.polygon.map((p) => p.y);
        const flapDepth = Math.max(...ys) - Math.min(...ys);
        // width 200 -> full-overlap flap depth ~200, RSC would be ~100.
        expect(flapDepth).toBeGreaterThan(150);
    });
});
