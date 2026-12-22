import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import products from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { catalogueMeasurement } from './catalogueMeasurements';
import { extractPart, generateDieline, newBoxParams, withBoard } from './index';
import { inspect } from './localRigidDxfChecks';

// Local checks of the combined drawing and assembly. The independent per-sheet
// comparisons for the 360180 shoulder are in rigidCoreSvgOverlay.test.ts.
const report: Record<string, unknown> = {};
for (const style of ['rigid-shoulder', 'rigid-drawer'] as const) {
    const seed = products[style] as BoxParams;
    const selected = catalogueMeasurement(seed, style)!;
    // Retain coverage of saved drawer previews if a measured catalogue
    // profile supersedes the original 180 × 120 × 45 local drawing.
    const local = style === 'rigid-drawer' && selected.params.rigidCoreProfile
        ? { ...seed, rigidLocalPreview: true as const }
        : selected.params;
    const fresh = newBoxParams(local);
    for (const t of [1.5, 2, 2.5, 3]) {
        it(style + ' local DXF and assembly at ' + t + ' mm', { timeout: 120000 }, () => {
            const params = { ...fresh, ...withBoard(fresh, t) };
            expect(selected.material).toBe('wrap-paper');
            expect(params.rigidLocalPreview).toBe(style === 'rigid-shoulder' ? undefined : true);
            expect(params.rigidCoreProfile).toBe(style === 'rigid-shoulder' ? 360180 : undefined);
            expect(params.rigid?.boardThickness).toBe(t);
            expect(params.thickness).toBe(t);
            const sheet = generateDieline(params);
            const legacy = generateDieline({ ...seed, ...withBoard(seed, t) });
            expect(legacy.dxfBleed).toBeFalsy();
            if (style === 'rigid-drawer') {
                expect(sheet.cutPath).toBe(legacy.cutPath);
                expect(sheet.creasePaths).toEqual(legacy.creasePaths);
                expect(sheet.bleedPath).toBe(legacy.bleedPath);
            } else {
                expect(legacy.partPaths).toBeUndefined();
                expect(params.rigid).toMatchObject({ turnIn: 20, shoulderHeight: 10, lidDepth: 30 });
                expect([params.length, params.width, params.depth]).toEqual([184 - 2 * t, 134 - 2 * t, 77 - t]);
            }
            expect(sheet.bleed).toBe(3);
            expect(sheet.parts).toHaveLength(style === 'rigid-shoulder' ? 8 : 5);
            const combined = inspect(sheet, 'combined');
            const parts = Object.fromEntries(sheet.parts!.map(id => [id, inspect(extractPart(sheet, id), id)]));
            // Offsetting several outlines at once can preserve an extra collinear vertex.
            for (const length of ['cutLength', 'creaseLength', 'bleedLength'] as const) {
                const total = Object.values(parts).reduce((n, item) => n + item[length], 0);
                expect(combined[length], length).toBeCloseTo(total, 2);
            }

            const poses = [0, .5, 1].map(fold => {
                const pieces = buildAssembly(style, sheet, fold, t);
                const boxes = Object.fromEntries(pieces.map(piece => [piece.key, pieceWorldBounds(piece)]));
                expect(pieces.every(({ fold }) => fold === 1)).toBe(true);
                expect(Object.values(boxes).every(b => !b.isEmpty() && [...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite))).toBe(true);
                return boxes;
            });
            const [open, half, closed] = poses;
            if (style === 'rigid-shoulder') {
                // The 184 × 134 × 77 Manufacture dimensions stay fixed as the core changes.
                expect(parts['base-board'].width).toBeCloseTo(338, 3);
                expect(parts['base-board'].height).toBeCloseTo(288, 3);
                expect(parts['sleeve-a-board'].height).toBeCloseTo(117 - 2 * t, 3);
                expect(parts['sleeve-b-board'].width).toBeCloseTo(315.8 - 4 * t, 3);
                for (const key of ['sleeve-a', 'sleeve-b']) {
                    expect(closed[key].min.y).toBeCloseTo(t, 3);
                    expect(closed[key].max.y).toBeGreaterThan(closed.lid.min.y);
                    expect(closed[key].max.y).toBeLessThan(closed.lid.max.y);
                    for (const axis of ['x', 'z'] as const) {
                        expect(closed[key].min[axis]).toBeGreaterThan(closed.base.min[axis] + t);
                        expect(closed[key].max[axis]).toBeLessThan(closed.base.max[axis] - t);
                    }
                    const panel = sheet.panels.find(p => p.id === key + '-board-long')!;
                    const left = Math.min(...panel.polygon.map(q => q.x));
                    const x = panel.polygon.map(q => q.x - left).filter(v => v <= t + .001);
                    expect(x).toEqual(key === 'sleeve-a' ? [0, 0, t, t, 0, 0, t, t] : [t, t, 0, 0, t, t, 0, 0]);
                }
                expect(closed.lid.min.y - closed.base.max.y).toBeCloseTo(10, 3);
                expect(half.lid.min.y).toBeCloseTo((open.lid.min.y + closed.lid.min.y) / 2, 5);
                expect(open.lid.min.y).toBeGreaterThan(closed['sleeve-a'].max.y);
                for (const key of ['base', 'sleeve-a', 'sleeve-b']) {
                    expect(open[key].equals(closed[key])).toBe(true);
                    expect(half[key].equals(closed[key])).toBe(true);
                }
            } else {
                // The drawer's board fold lines are fixed. The liner clears two walls.
                expect(parts['drawer-board'].width).toBeCloseTo(seed.length + 2 * seed.depth, 3);
                expect(parts['drawer-board'].height).toBeCloseTo(seed.width + 2 * seed.depth, 3);
                expect(parts.liner.width).toBeCloseTo(seed.length - 2 * t - 1, 3);
                expect(parts.liner.height).toBeCloseTo(seed.width - 2 * t - 1, 3);
                expect(closed.drawer.min.x - closed.sleeve.min.x).toBeCloseTo(t, 3);
                for (const axis of ['x', 'y', 'z'] as const) {
                    expect(closed.drawer.min[axis]).toBeGreaterThan(closed.sleeve.min[axis]);
                    expect(closed.drawer.max[axis]).toBeLessThan(closed.sleeve.max[axis]);
                }
                expect(open.sleeve.equals(closed.sleeve)).toBe(true);
                expect(half.sleeve.equals(closed.sleeve)).toBe(true);
                const travel = open.drawer.min.x - closed.drawer.min.x;
                expect(open.drawer.max.x).toBeLessThan(open.sleeve.min.x);
                expect(travel).toBeLessThan(0);
                expect(half.drawer.min.x - closed.drawer.min.x).toBeCloseTo(travel / 2, 5);
                for (const pose of poses) {
                    expect(pose.liner.min.x - pose.drawer.min.x).toBeCloseTo(closed.liner.min.x - closed.drawer.min.x, 5);
                }
            }
            report[style + '/' + t] = { source: 'local-only', combined, parts, poses };
        });
    }
}

it('360180 keeps custom, unmarked and unsupported setups on the original generator', () => {
    const seed = products['rigid-shoulder'] as BoxParams;
    const p = catalogueMeasurement(seed, 'rigid-shoulder')!.params;
    for (const edited of [
        { ...p, rigidCoreProfile: undefined },
        { ...p, ...withBoard(p, 2.25) },
        { ...p, ...withBoard(p, 3, 'inside') },
        { ...p, rigid: { ...p.rigid!, shoulderHeight: 11 } },
        { ...p, rigid: { ...p.rigid!, turnIn: 18 } },
        { ...p, rigid: { ...p.rigid!, lidDepth: 35 } },
    ]) {
        expect(generateDieline(edited).partPaths).toBeUndefined();
    }
});

afterAll(() => {
    if (process.env.LOCAL_RIGID_REPORT && Object.keys(report).length === 8)
        writeFileSync(process.env.LOCAL_RIGID_REPORT, JSON.stringify(report, null, 2) + '\n');
});
