import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { foldShape } from './foldShape';
import { buildFoldTree, nodeFoldAngleDeg } from './foldTree';

const carton = (style: BoxParams['style']): BoxParams => ({
    style, unit: 'mm', construction: 'folding', length: 120, width: 80, depth: 40, thickness: .4,
});

describe('local custom closures', () => {
    it.each([
        ['buttonhole-ampoule', 'top', 1],
        ['hook-window', 'bottom', 1],
        ['hook-window', 'top', 2],
    ] as const)('keeps %s %s attached and leaves the board allowance at the wall', (style, end, boards) => {
        const p = carton(style);
        const { panels } = generateDieline(p);
        const tongue = panels.find(q => q.id === end + '-tuck')!;
        const score = tongue.hinge!;
        for (const progress of [0, .5, .6, .63, .91, .937, .975, 1]) {
            const shape = foldShape(panels, progress);
            for (const v of [score.a, score.b]) {
                const join = shape.place(tongue.id, v).point;
                expect(join.distanceTo(shape.place(tongue.parentId!, v).point)).toBeCloseTo(0, 6);
            }
        }
        const closed = foldShape(panels, 1);
        const wall = closed.place('back', panels.find(q => q.id === 'back')!.polygon[0]).point;
        const tip = tongue.polygon.reduce((a, b) => Math.abs(a.y - score.a.y) > Math.abs(b.y - score.a.y) ? a : b);
        expect(Math.abs(closed.place(tongue.id, tip).point.y - wall.y)).toBeCloseTo(boards * p.thickness, 5);
    });

    it('keeps the two return creases in phase while the tray tabs slide vertically', () => {
        const { panels } = generateDieline({ ...carton('self-lock-tray'), length: 200, width: 150, depth: 100, thickness: .5 });
        const root = buildFoldTree(panels)[0];
        for (const [side, progress] of [['back', .72], ['front', .82], ['left', .9], ['right', .98]] as const) {
            const rim = root.children.find(n => n.panel.id === side)!.children.find(n => n.panel.id === side + '-rim')!;
            const wall = rim.children.find(n => n.panel.id === 'inner-' + side)!;
            expect(nodeFoldAngleDeg(rim, progress) + nodeFoldAngleDeg(wall, progress)).toBeCloseTo(180, 6);
        }
    });

    it('seats all four ears above the shortened double snap floor', () => {
        const params = { ...carton('double-snap-lock'), length: 306, width: 201, depth: 27, thickness: 1.5 };
        const { panels } = generateDieline(params);
        const ears = panels.filter(p => p.id.includes('-lid-ear-'));
        const shape = foldShape(panels, 1);
        expect(ears).toHaveLength(4);
        for (const ear of ears) {
            expect(Math.min(...ear.polygon.map(v => shape.place(ear.id, v).point.y))).toBeCloseTo(params.thickness, 5);
        }
        const measured = generateDieline({ ...params, depth: 61 });
        expect(measured.panels.filter(p => p.id.includes('-lid-ear-')).map(p => p.foldAngle)).toEqual([90, 90, 90, 90]);
    });

    it('keeps the insert tip below the tube until the slot is aligned', () => {
        const { panels } = generateDieline(carton('insert-covered'));
        const wall = panels.find(q => q.id === 'end-left-wall')!;
        const top = panels.find(q => q.id === 'cover-1-left-top')!;
        const height = (t: number) => {
            const shape = foldShape(panels, t);
            return Math.max(...wall.polygon.map(p => shape.place(wall.id, p).point.y)) - shape.place(top.id, top.polygon[0]).point.y;
        };
        expect(height(.915)).toBeLessThan(0);
        expect(height(1)).toBeCloseTo(.4, 5);
    });
});
