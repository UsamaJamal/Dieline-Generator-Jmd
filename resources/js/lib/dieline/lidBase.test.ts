import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { panelLayers } from '../three/layers';
import { extractPart, generateDieline } from './index';
import { telescopicTrayPanels } from './styles/rigid';
import { bounds } from './geometry';

const box = (thickness: number, extra: Partial<BoxParams> = {}): BoxParams => ({
    style: 'lid-base',
    length: 200,
    width: 150,
    depth: 80,
    thickness,
    unit: 'mm',
    construction: 'folding',
    ...extra,
});

describe('folding lid & base, in the shape of the rigid one', () => {
    // Its trays are Pacdora's paperboard telescope box (161015), which the rigid lid & base once borrowed.
    it('has the two trays of the paperboard telescope box, lid first', () => {
        const folding = generateDieline(box(0.5));
        expect(folding.parts).toEqual(['lid', 'base']);
        for (const part of ['lid', 'base'] as const) {
            expect(extractPart(folding, part).panels).toHaveLength(telescopicTrayPanels(part, 200, 150, 80).length);
        }
        // It is all paperboard: no greyboard to cut, no turn-ins.
        expect(folding.chipboard).toBeUndefined();
        expect(folding.panels.some((p) => p.id.includes('turnin'))).toBe(false);
    });

    it.each([0.3, 0.5, 1, 1.5])('has a base of the size asked for and a lid that clears it in %s mm board', (t) => {
        const result = generateDieline(box(t));
        const size = (id: string) => {
            const b = bounds([result.panels.find((p) => p.id === id)!.polygon]);
            return [b.width, b.height];
        };
        expect(size('base')[0]).toBeCloseTo(200, 6);
        expect(size('base')[1]).toBeCloseTo(150, 6);
        expect(size('back')[1]).toBeCloseTo(80, 6);
        expect(size('lid-back')[1]).toBeCloseTo(80, 6);
        // Between the lid's outer wall and the base's outside: a corner flap, an inner wall, the base's wall, free space.
        expect((size('lid-base')[0] - 200) / 2).toBeCloseTo(3 * t + 0.5, 6);
        expect((size('lid-base')[1] - 150) / 2).toBeCloseTo(3 * t + 0.5, 6);
        const layers = panelLayers(extractPart(result, 'lid').panels);
        expect(layers.get('lid-ear-back-left')).toBe(1);
        expect(layers.get('lid-inner-left')).toBe(-1);
    });

    it('closes with the lid down over the whole base', () => {
        const pieces = buildAssembly('lid-base', generateDieline(box(0.5)), 1, 0.5);
        const span = (key: string) => {
            const piece = pieces.find((p) => p.key === key)!;
            const b = foldedBounds(piece.result.panels, 1, piece.orientation);
            return [b.min.y + piece.position[1], b.max.y + piece.position[1]];
        };
        const [baseMin, baseMax] = span('base');
        const [lidMin, lidMax] = span('lid');
        expect(lidMax).toBeGreaterThan(baseMax);
        expect(lidMax - baseMax).toBeLessThan(0.5);
        expect(lidMin).toBeGreaterThanOrEqual(baseMin - 0.5);
        expect(lidMin - baseMin).toBeLessThan(0.5);
    });
});
