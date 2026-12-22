import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { area, extractPart, generateDieline, magneticSizes, union } from './index';

/** Same as the seeded "Rigid Magnetic Box" product. */
const params: BoxParams = {
    style: 'rigid-magnetic',
    length: 220,
    width: 160,
    depth: 70,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 18, magnet: true },
};

const result = generateDieline(params);
const sizes = magneticSizes(params);

describe('rigid magnetic box', () => {
    it('lays out the board, wrap and liner for both the base and cover', () => {
        expect(result.parts).toEqual(['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']);
        const cover = extractPart(result, 'lid');
        expect(cover.panels.map((p) => p.id)).toEqual([
            'lid-top', 'lid-flap', 'lid-back', 'lid-bottom',
            'lid-turnin-top', 'lid-turnin-bottom', 'lid-turnin-left', 'lid-turnin-right',
        ]);
    });

    it('retains legacy cover sizing calculations independently of the six-piece sheet', () => {
        expect(sizes.base).toEqual({ length: 224, width: 164, height: 72 });
        // Back board = base height + top board; top spans base + back + flap boards.
        expect(sizes.cover.back).toBeCloseTo(74, 6);
        expect(sizes.cover.top).toBeCloseTo(164 + 4 + 0.4 + 1.5, 6);
        // Front flap defaults to 60% of the base height.
        expect(sizes.cover.flap).toBeCloseTo(72 * 0.6, 6);
        expect(magneticSizes({ ...params, rigid: { ...params.rigid!, lidDepth: 30 } }).cover.flap).toBe(30);
    });

    it('lists the four cover boards at the width of the blank', () => {
        const cover = result.chipboard!.filter((c) => c.part === 'lid');
        expect(cover.map(c => c.name)).toEqual(['Cover front flap board', 'Cover top board', 'Cover back board', 'Cover bottom board']);
        expect(cover.every(c => c.width === 230 && c.quantity === 1)).toBe(true);
        expect(cover[1].height).toBe(169.5);
        expect(cover[3].height).toBe(169.5);
        expect(extractPart(result, 'lid-board').overallSize).toEqual({ width: 230, height: 491 });
    });

    it('has no overlapping panels on the printed sheets', () => {
        for (const part of result.parts!) {
            const panels = extractPart(result, part).panels;
            const total = panels.reduce((s, p) => s + area(p.polygon), 0);
            const merged = union(panels.map((p) => p.polygon)).reduce((sum, poly) => sum + area(poly), 0);
            expect(merged).toBeCloseTo(total, 0);
        }
    });

    it('folds the wrapper along the four cover sections in the assembly', () => {
        const cover = buildAssembly('rigid-magnetic', result, 1, sizes.board).find(p => p.key === 'lid')!;
        const box = foldedBounds(cover.result.panels, cover.fold);
        // Width includes the paired 2.4 mm scores. Depth follows the bottom wrap, height the spine.
        expect(box.max.x - box.min.x).toBeCloseTo(224 + 6.6 + 2 * 2.4, 3);
        expect(box.max.z - box.min.z).toBeCloseTo(164 + 5.8, 3);
        expect(box.max.y - box.min.y).toBeCloseTo(72 + 5.55, 3);
    });

    it('opens on its hinge in the 3D assembly', () => {
        const closed = buildAssembly('rigid-magnetic', result, 1, sizes.board).find((p) => p.key === 'lid');
        const open = buildAssembly('rigid-magnetic', result, 0, sizes.board).find((p) => p.key === 'lid');
        expect(closed!.position).toEqual(open!.position);
        expect(closed!.result.panels.find(p => p.id === 'lid-top')!.foldAngle).toBe(90);
        expect(open!.result.panels.find(p => p.id === 'lid-top')!.foldAngle).toBe(-15);
        expect(closed!.result.panels.find(p => p.id === 'lid-flap')!.foldAngle).toBe(90);
        expect(open!.result.panels.find(p => p.id === 'lid-flap')!.foldAngle).toBe(0);
    });
});
