import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { acceptsReverseTuck100010Reference, generateDieline, newBoxParams, REVERSE_TUCK_100010_REFERENCE } from './index';

const params = { style: 'reverse-tuck', construction: 'folding', ...REVERSE_TUCK_100010_REFERENCE.params } satisfies BoxParams;

describe('Reverse Tuck 100010 recorded manufacture settings', () => {
    it('opens the saved settings without a hidden raise and retains reference extents', () => {
        const fresh = newBoxParams(params);
        expect(acceptsReverseTuck100010Reference(fresh)).toBe(true);
        const result = generateDieline(fresh);
        expect(result.overallSize).toEqual({ width: 375.5, height: 309 });
        const wall = result.panels.find((p) => p.id === 'back')!;
        expect(Math.max(...wall.polygon.map((q) => q.y)) - Math.min(...wall.polygon.map((q) => q.y))).toBe(160);
        const edited = { ...fresh, length: 120.1, width: 60.1, depth: 160.1 };
        const editedWall = generateDieline(edited).panels.find((p) => p.id === 'back')!;
        expect(Math.max(...editedWall.polygon.map((q) => q.x)) - Math.min(...editedWall.polygon.map((q) => q.x))).toBeCloseTo(120.1, 3);
        expect([edited.length, edited.width, edited.depth]).toEqual([120.1, 60.1, 160.1]);
    });

    it('does not offer the preset for other variants or manual flaps', () => {
        for (const options of [{ buttonholeFaceCream: true }, { partyFavor: true }, { bodyLotion: true }, { window: true }, { bottom: 'snap-lock' } ] as const) {
            expect(acceptsReverseTuck100010Reference({ ...params, options })).toBe(false);
        }
        expect(acceptsReverseTuck100010Reference({ ...params, flapSizes: { standard: true, glue: 17 } })).toBe(false);
    });
});
