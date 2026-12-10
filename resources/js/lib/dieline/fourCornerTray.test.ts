import { expect, it } from 'vitest';
import { generateDieline } from './index';

it('joins every tray fold and diagonal at the four base corners', () => {
    const result = generateDieline({ style: 'four-corner-tray', length: 180, width: 120, depth: 50, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const base = panel('base');
    expect(base.polygon.length).toBeGreaterThan(4);
    for (const id of ['back', 'front', 'left', 'right']) {
        const fold = panel(id).hinge!;
        for (const endpoint of [fold.a, fold.b]) {
            expect(base.polygon.some((p) => Math.hypot(p.x - endpoint.x, p.y - endpoint.y) < 0.01)).toBe(true);
        }
    }
    for (const id of ['back', 'front']) {
        const wall = panel(id);
        for (const crease of wall.solidCreases!) {
            expect([wall.hinge!.a, wall.hinge!.b]).toContainEqual(crease.a);
        }
    }
    expect(result.solidCreasePaths).toHaveLength(4);
    expect(result.panels).toHaveLength(9);
    expect(result.overallSize).toEqual({ width: 280, height: 220 });
});

it.each([[180, 120, 50], [100, 100, 25], [300, 200, 80]])('generates a tray without stalling at %s x %s x %s', (length, width, depth) => {
    const result = generateDieline({ style: 'four-corner-tray', length, width, depth, thickness: 0.5, unit: 'mm', construction: 'folding' });
    expect(result.cutPath.length).toBeGreaterThan(0);
    expect(result.solidCreasePaths).toHaveLength(4);
});


it('opens all four corner cuts toward the outside edge', () => {
    const result = generateDieline({ style: 'four-corner-tray', length: 180, width: 120, depth: 50, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    for (const side of ['left', 'right']) {
        const wall = get(side);
        const outerX = side === 'left' ? 0 : 280;
        for (const end of ['back', 'front']) {
            const tab = get(`tab-${end}-${side}`);
            const corner = tab.hinge!.a;
            const wallEdge = wall.polygon.find((p) => p.x === outerX && Math.abs(p.y - corner.y) < 15)!;
            const tabEdge = tab.polygon.filter((p) => p.x === outerX).reduce((a, b) => Math.abs(a.y - corner.y) < Math.abs(b.y - corner.y) ? a : b);
            expect(Math.abs(wallEdge.y - tabEdge.y)).toBeGreaterThan(6);
            expect((wallEdge.y - corner.y) * (tabEdge.y - corner.y)).toBeLessThan(0);
        }
    }
});

it('rounds the inner ends of all four corner cuts', () => {
    const result = generateDieline({ style: 'four-corner-tray', length: 180, width: 120, depth: 50, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const base = result.panels.find((p) => p.id === 'base')!;
    const radius = 1.2;
    for (const [x, y, sx, sy] of [[50, 50, 1, 1], [230, 50, -1, 1], [50, 170, 1, -1], [230, 170, -1, -1]]) {
        const arc = base.polygon.filter((p) => (p.x - x) * sx > 0.01 && (p.y - y) * sy > 0.01 && Math.hypot(p.x - x, p.y - y) < radius + 0.01);
        expect(arc.length).toBeGreaterThan(2);
        for (const p of arc) expect(Math.hypot(p.x - x, p.y - y)).toBeCloseTo(radius, 2);
    }
});
