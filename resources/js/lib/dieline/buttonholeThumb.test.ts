import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';

const base: BoxParams = { style: 'reverse-tuck', length: 75, width: 75, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding', options: { bottom: 'snap-lock', buttonholeFaceCream: true } };

describe('Buttonhole Face Cream thumb notch', () => {
    it('cuts a centred 18 mm wide, 9 mm deep semicircle in the front wall', () => {
        const front = generateDieline(base).panels.find((p) => p.id === 'front')!;
        const top = Math.min(...front.polygon.map((p) => p.y));
        const minX = Math.min(...front.polygon.map((p) => p.x));
        const middle = minX + 75 / 2;
        const arc = front.polygon.filter((p) => p.x >= middle - 9.001 && p.x <= middle + 9.001 && p.y < top + 10);
        expect(arc.length).toBeGreaterThan(10);
        expect(Math.min(...arc.map((p) => p.x))).toBeCloseTo(middle - 9);
        expect(Math.max(...arc.map((p) => p.x))).toBeCloseTo(middle + 9);
        expect(Math.max(...arc.map((p) => p.y)) - top).toBeCloseTo(9);
    });
    it('leaves a regular reverse tuck front edge straight', () => {
        const front = generateDieline({ ...base, options: { bottom: 'snap-lock' } }).panels.find((p) => p.id === 'front')!;
        expect(front.polygon).toHaveLength(4);
    });
    // Pacdora 10201103 (75 × 75 × 60 mm, manufacture size mode) read from its dieline SVG:
    // 0.5 mm → 315.5 × 203.75 mm, crease step 0.5; 1.5 mm → 315 × 203, step 1.5; 3 mm → 315 × 201.5, step 2.
    it.each([[0.5, 0.5, 315.5, 203.75], [1.5, 1.5, 315, 203], [3, 2, 315, 201.5]])('follows the board thickness as Pacdora does at %s mm', (thickness, step, width, height) => {
        const sized: BoxParams = { ...base, flapSizes: { standard: true } };
        const before = generateDieline(sized);
        const result = generateDieline({ ...sized, thickness });
        const crease = (id: string) => result.panels.find((p) => p.id === id)!.hinge!.a.y;
        expect(crease('top-dust-1') - crease('top-lid')).toBeCloseTo(step, 5);
        expect(result.overallSize.width - before.overallSize.width).toBeCloseTo(width - 315.5, 5);
        expect(result.overallSize.height - before.overallSize.height).toBeCloseTo(height - 203.75, 5);
        if (thickness !== 0.5) expect(result.cutPath).not.toBe(before.cutPath);
        expect(result.cutPath).not.toMatch(/NaN/);
    });
});

describe('Buttonhole Face Cream 10201103 manufacturing dimensions', () => {
    const flapSizes = { glue: 16, glueAngle: 15, tuck: 13, lock: 8, tuckRadius: 7, tuckAngle: 0, tuckGap: .5,
        lockOffset: .75, lockNotch: .5, lockRadius: .5, dust: 37, dustRadius: 11, dustAngle: 13,
        dustGap: .3, dustFoot: 6, dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidTop: 3.5,
        dustLidFoot: 4.5, dustLidGap: 3.5, dustRelief: .65, dustOffset: .5, bleed: 3 };
    it.each([
        [.2, 315.5, 204.2], [.26, 315.5, 204.1], [.27, 315.5, 204.1], [.32, 315.5, 204],
        [.33, 315.5, 204], [.35, 315.5, 204], [.42, 315.5, 203.85], [.46, 315.5, 203.8],
        [.5, 315.5, 203.75], [.55, 315.5, 203.95], [1, 315, 203.5], [1.2, 315, 203.3],
        [1.5, 315, 203], [3, 315, 201.5],
    ])('has verified absolute manufacturing extents at %s mm', (thickness, width, height) => {
        const result = generateDieline({ ...base, thickness, flapSizes });
        expect(result.overallSize.width).toBeCloseTo(width, 2);
        expect(result.overallSize.height).toBeCloseTo(height, 2);
    });
});
