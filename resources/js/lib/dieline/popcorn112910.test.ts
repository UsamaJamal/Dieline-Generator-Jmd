import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { generateDieline } from './index';

// 2026-12-21 editor SVG, template 112910. Coordinates before aligning cut left to zero.
// Thickness, cut height (rotated 5 mm fillet maximum), tab shoulder y, side end y,
// tongue root x, tongue arc end x, front notch x, green offset.
const readings = [
    [.2, 170.916231, 125.8892, 145.67915, 264.411665, 255.680417, 114.379399, 3],
    [.26, 170.901679, 125.918976, 145.708925, 264.353457, 255.622209, 114.409399, 3],
    [.27, 170.899254, 125.923938, 145.713888, 264.343755, 255.612507, 114.414399, 3],
    [.32, 170.887127, 125.948751, 145.738701, 264.295248, 255.564, 114.439399, 3],
    [.33, 170.884702, 125.953713, 145.743663, 264.285547, 255.554299, 114.444399, 3],
    [.35, 170.879851, 125.963639, 145.753588, 264.266144, 255.534896, 114.454399, 3],
    [.42, 170.862874, 125.998376, 145.788326, 264.198234, 255.466986, 114.489399, 3],
    [.46, 170.853172, 126.018226, 145.808176, 264.159428, 255.42818, 114.509399, 3],
    [.5, 170.843471, 126.038077, 145.828026, 264.120623, 255.389374, 114.529399, 3],
    [.55, 170.776774, 126.062889, 145.852839, 263.853833, 255.122585, 114.554399, 3],
    [1, 170.722204, 126.286204, 146.076153, 263.635551, 254.904303, 114.779399, 5],
    [1.2, 170.697951, 126.385454, 145.182896, 263.538537, 254.807288, 114.879399, 5],
    [1.5, 170.661571, 126.53433, 145.331772, 263.393015, 254.661767, 115.029399, 5],
    [3, 170.358405, 127.278711, 146.076153, 262.180336, 253.449088, 115.779399, 5],
];
const scores = [
    [34.758906, 113.819653, 15.356306, 9.40802],
    [98.279399, 106, 34.758906, 113.819653],
    [98.279399, 106, 91.779399, 0],
    [168.779399, 0, 162.279399, 106],
    [162.279399, 106, 98.279399, 106],
    [245.202492, 9.40802, 225.799892, 113.819653],
    [225.799892, 113.819653, 162.279399, 106],
    [287.889049, 129.341784, 225.799892, 113.819653],
];
const params: BoxParams = { style: 'popcorn', length: 64, width: 64, depth: 106, thickness: .2, unit: 'mm', construction: 'folding', flapSizes: { standard: true } };

describe('popcorn-box 112910 Manufacture', () => {
    it.each(readings)('matches the editor stock landmarks at %s mm', (thickness, h, shoulder, side, root, arc, notch, bleed) => {
        const result = generateDieline({ ...params, thickness });
        const { panels } = result;
        expect(result.overallSize.width).toBeCloseTo(319.494632, 3);
        expect(result.overallSize.height).toBeCloseTo(h, 3);
        expect(result.bleed).toBe(bleed);
        const left = .408877;
        const poly = (id: string) => panels.find(p => p.id === id)!.polygon;
        expect(poly('bottom-left')[3].y).toBeCloseTo(shoulder, 3);
        expect(poly('bottom-left')[1].y).toBeCloseTo(side, 3);
        expect(poly('bottom-back')[2].x + left).toBeCloseTo(root, 3);
        expect(poly('bottom-back-tab').some(q => Math.abs(q.x + left - arc) < .001)).toBe(true);
        expect(poly('bottom-front')[7].x + left).toBeCloseTo(notch, 3);
        expect(poly('bottom-front')[9].y).toBeCloseTo(106 + thickness, 3);
        expect(poly('glue').some(p => Math.abs(p.x + left - 18.244937) < .001 && Math.abs(p.y - 112.527828) < .001)).toBe(true);
        const paths = result.creasePaths.map(path => path.match(/-?[\d.]+/g)!.map(Number));
        expect(paths).toHaveLength(8);
        for (const [x, y, u, v] of scores) {
            const ends = [x - left, y, u - left, v];
            const near = (ab: number[]) => ab.every((n, i) => Math.abs(n - ends[i]) < .002);
            expect(paths.some(([a,b,c,d]) => near([a,b,c,d]) || near([c,d,a,b]))).toBe(true);
        }
        // Local motion sanity only. No editor 3D reference at these calipers.
        for (const at of [0, .5, 1]) {
            const matrices = panelMatrices(buildFoldTree(panels), at);
            expect(panels.every(p => matrices.get(p.id)?.elements.every(Number.isFinite))).toBe(true);
        }
    });
    it('preserves old drawing and explicit flap settings', () => {
        const saved = generateDieline({ ...params, flapSizes: undefined });
        expect(saved.overallSize.height).toBeCloseTo(170.838, 3);
        expect(generateDieline({ ...params, flapSizes: { standard: true, glue: 16 } }).cutPath).toEqual(saved.cutPath);
        expect(generateDieline({ ...params, flapSizes: { standard: true, bleed: 7 } }).bleed).toBe(7);
    });
});
