import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, formatDimension, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline } from './index';

/** Pacdora's seal end carton as the user sent it (a screenshot, measured to about 0.2 mm). */
const PARAMS: BoxParams = { style: 'seal-end', length: 4.748, width: 2.3858, depth: 6.3228, thickness: 0.0197, unit: 'in', construction: 'folding' };

/** Every straight line of a path, as [x1, y1, x2, y2]. */
function lines(paths: string[]): number[][] {
    return paths.flatMap((path) => {
        const points = [...path.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        return points.slice(1).map((p, i) => [...points[i], ...p]);
    });
}

describe('seal end carton like Pacdora', () => {
    const result = generateDieline(PARAMS);

    it('is 14.878 × 12.0551 in overall', () => {
        expect(buildOverallDimensionSpecs(result).map((d) => formatDimension(d.valueMm, 'in'))).toEqual(['14.878 in', '12.0551 in']);
    });

    it('labels the sizes that were typed', () => {
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, PARAMS).map((d) => formatDimension(d.valueMm, 'in'))).toEqual(['4.748 in', '2.3858 in', '6.3228 in']);
        }
    });

    it('creases the ridge line right across, the glue piece included, with no cut there', () => {
        const y = 85.5 - 42;
        const level = (l: number[]) => Math.abs(l[1] - y) < 0.05 && Math.abs(l[3] - y) < 0.05;
        const creases = lines(result.creasePaths).filter(level);
        expect(Math.min(...creases.flatMap((l) => [l[0], l[2]]))).toBeCloseTo(0, 1);
        expect(Math.max(...creases.flatMap((l) => [l[0], l[2]]))).toBeCloseTo(377.9, 1);
        expect(lines([result.cutPath]).filter(level)).toEqual([]);
    });

    it('has its flaps and creases where Pacdora has them', () => {
        const bottom = (id: string) => Math.max(...result.panels.find((p) => p.id === id)!.polygon.map((p) => p.y));
        const crease = (id: string) => result.panels.find((p) => p.id === id)!.hinge!.a.y;
        // Down from the top crease, as measured.
        const top = crease('top-front');
        expect(top).toBeCloseTo(85.5, 1);
        for (const [id, at] of [['bottom-back', 160.1], ['bottom-dust-side-1', 159.6], ['bottom-front', 160.6], ['bottom-dust-side-2', 159.6]] as const) {
            expect(crease(id) - top, id).toBeCloseTo(at, 1);
        }
        for (const [id, at] of [['bottom-back', 219.7], ['bottom-dust-side-1', 199.7], ['bottom-front', 220.7]] as const) {
            expect(bottom(id) - top, id).toBeCloseTo(at, 1);
        }
        expect(top - crease('top-front-fold')).toBeCloseTo(62.5, 1);
        expect(top - crease('top-front-tab')).toBeCloseTo(65.5, 1);
    });

    it.each([[120.6, 60.6, 160.6], [120, 80, 150], [120, 80, 40], [40, 30, 60], [80, 80, 120]])(
        'closes at %s × %s × %s with no panel through another',
        (length, width, depth) => {
            const { panels } = generateDieline({ ...PARAMS, length, width, depth, thickness: 0.5, unit: 'mm' });
            expect(summariseClashes(foldClashes(panels, 0.01))).toEqual([]);
        },
    );
});
