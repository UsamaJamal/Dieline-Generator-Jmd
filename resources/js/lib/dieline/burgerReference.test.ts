import { expect, it } from 'vitest';
import { area, generateDieline, signedArea, union } from './index';
import { Vector3 } from 'three';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { burgerClipOffsets } from '../three/burgerClips';
import { pointInPolygon } from './geometry';

it.each([[115, 115, 85], [103, 107, 73], [180, 140, 100]])('settles Q clip tips behind D/F without changing the dieline at %s × %s × %s', (length, width, depth) => {
    const result = generateDieline({ style: 'burger', length, width, depth, thickness: 0.4, unit: 'mm', construction: 'folding' });
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const front = panel('front');
    const matrices = panelMatrices(buildFoldTree(result.panels), 1);
    const offsets = burgerClipOffsets(result.panels, 1, 0.4);
    expect([...offsets.keys()].sort((a, b) => a - b)).toEqual([4, 5, 8, 9]);
    expect(burgerClipOffsets(result.panels, 0.5, 0.4).size).toBe(0);
    for (const [side, indices] of [['left', [8, 9]], ['right', [4, 5]]] as const) {
        const wall = panel(`lid-${side}`);
        const toWall = matrices.get(wall.id)!.clone().invert().multiply(matrices.get(front.id)!);
        for (const index of indices) {
            const point = toWorld(front.polygon[index]).add(offsets.get(index)!).applyMatrix4(toWall);
            expect(point.y).toBeGreaterThanOrEqual(0.599);
            expect(pointInPolygon({ x: -point.x, y: point.z }, wall.polygon)).toBe(true);
        }
    }
});

it('generates the inch dimensions entered in the editor', () => {
    const result = generateDieline({ style: 'burger', length: 4.528, width: 4.2126, depth: 2.874, thickness: 0.016, unit: 'in', construction: 'folding' });
    expect(result.cutPath.length).toBeGreaterThan(0);
});

it('sizes the D and F side walls to half the depth for the reference dimensions', () => {
    const depth = 2.874;
    const result = generateDieline({ style: 'burger', length: 4.0551, width: 4.2126, depth, thickness: 0.016, unit: 'in', construction: 'folding' });
    for (const id of ['lid-left', 'lid-right']) {
        const wall = result.panels.find((p) => p.id === id)!;
        const reach = Math.max(...wall.polygon.map((p) => Math.abs(p.x - wall.hinge!.a.x)));
        expect(reach).toBeCloseTo(depth * 25.4 / 2, 2);
    }
});

it('closes the lid over a stationary base', () => {
    const result = generateDieline({ style: 'burger', length: 115, width: 115, depth: 85, thickness: 0.4, unit: 'mm', construction: 'folding' });
    const roots = buildFoldTree(result.panels);
    const centre = (id: string, progress: number) => {
        const panel = result.panels.find((p) => p.id === id)!;
        const p = panel.polygon.reduce((v, point) => v.add(toWorld(point)), new Vector3()).divideScalar(panel.polygon.length);
        return p.applyMatrix4(panelMatrices(roots, progress).get(id)!);
    };
    const base = centre('lid', 0);
    for (const progress of [0.25, 0.5, 0.75, 0.9, 1]) {
        expect(centre('lid', progress).distanceTo(base)).toBeLessThan(1e-6);
        expect(centre('base', progress).y).toBeGreaterThanOrEqual(-1e-6);
    }
    expect(centre('base', 1).y).toBeGreaterThan(base.y + 1);
});

it.each([[115, 115, 85], [100, 80, 50], [180, 140, 100]])('aligns the back crease with both side-wall edges at %s × %s × %s', (length, width, depth) => {
    const result = generateDieline({ style: 'burger', length, width, depth, thickness: 0.4, unit: 'mm', construction: 'folding' });
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const matrices = panelMatrices(buildFoldTree(result.panels), 1);
    const midpoint = (id: string) => {
        const hinge = panel(id).hinge!;
        return toWorld({ x: (hinge.a.x + hinge.b.x) / 2, y: (hinge.a.y + hinge.b.y) / 2 }).applyMatrix4(matrices.get(id)!);
    };
    const fixed = panel('lid').polygon.reduce((v, p) => v.add(toWorld(p)), new Vector3()).divideScalar(panel('lid').polygon.length);
    const edge = midpoint('back-upper');
    const middle = midpoint('back');
    expect(midpoint('base').z).toBeCloseTo(edge.z, 1);
    const bulge = Math.abs(middle.z - fixed.z) - Math.abs(edge.z - fixed.z);
    expect(bulge).toBeGreaterThan(0);
    for (const id of ['left', 'right']) {
        const pts = panel(id).polygon.map((p) => toWorld(p).applyMatrix4(matrices.get(id)!));
        const intersections: number[] = [];
        pts.forEach((a, i) => {
            const b = pts[(i + 1) % pts.length];
            if (Math.abs(b.y - a.y) < 1e-8 || middle.y < Math.min(a.y, b.y) || middle.y > Math.max(a.y, b.y)) return;
            intersections.push(a.z + (b.z - a.z) * (middle.y - a.y) / (b.y - a.y));
        });
        expect(intersections.length).toBeGreaterThan(0);
        expect(Math.max(...intersections)).toBeCloseTo(middle.z, 1);
    }
    expect(Math.abs(new Vector3(0, 1, 0).transformDirection(matrices.get('base')!).y)).toBeCloseTo(1, 5);
});

it('keeps the lid corner flaps close to the side clips and uses straight front locks', () => {
    const result = generateDieline({ style: 'burger', length: 115, width: 115, depth: 85, thickness: 0.4, unit: 'mm', construction: 'folding' });
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    for (const side of ['left', 'right']) {
        const clip = panel(`lid-${side}`);
        const flap = panel(`lid-corner-${side}`);
        const top = Math.min(...clip.polygon.map((p) => p.y));
        const closest = Math.min(...flap.polygon.flatMap((a) => clip.polygon.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
        expect(closest).toBeLessThan(8);
        expect(Math.min(...flap.polygon.map((p) => p.y))).toBeLessThan(top);
    }
    const front = panel('front');
    expect(front.polygon).toHaveLength(12);
    expect(Math.abs(union(result.panels.map((p) => p.polygon)).reduce((sum, p) => sum + signedArea(p), 0))).toBeCloseTo(result.panels.reduce((sum, p) => sum + area(p.polygon), 0), 0);
});

it.each([[115, 115, 85], [100, 80, 50], [180, 140, 100]])('keeps both corner cuts clear of the sloping side walls at %s × %s × %s', (length, width, depth) => {
    const result = generateDieline({ style: 'burger', length, width, depth, thickness: 0.4, unit: 'mm', construction: 'folding' });
    for (const side of ['left', 'right'] as const) {
        const wall = result.panels.find((p) => p.id === `lid-${side}`)!;
        const flap = result.panels.find((p) => p.id === `lid-corner-${side}`)!;
        const wallEdge = side === 'left' ? [wall.polygon[4], wall.polygon[5]] : [wall.polygon[0], wall.polygon[1]];
        const flapEdge = side === 'left' ? [flap.polygon[0], flap.polygon[1]] : [flap.polygon[0], flap.polygon[flap.polygon.length - 1]];
        const [a, b] = wallEdge;
        for (const point of flapEdge) {
            const wallY = a.y + (b.y - a.y) * (point.x - a.x) / (b.x - a.x);
            expect(wallY - point.y).toBeGreaterThan(1);
            expect(wallY - point.y).toBeLessThan(2.2);
        }
    }
});
