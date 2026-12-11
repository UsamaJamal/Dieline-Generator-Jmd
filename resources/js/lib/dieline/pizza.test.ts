import { expect, it } from 'vitest';
import { pointInPolygon } from './geometry';
import { Vector3 } from 'three';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { panelLayers } from '../three/layers';
import { area, bounds, generateDieline, panelLetters, signedArea, union } from './index';

it('generates a connected pizza box with non-overlapping panels', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    // Every panel but the rim's second half has its letter, the front flap the last.
    const letters = Object.fromEntries(panelLetters(result.panels));
    expect(Object.keys(letters)).toHaveLength(result.panels.length - 1);
    expect(letters.front).toBe('o');
    expect(result.panels.map((p) => p.id)).toEqual(expect.arrayContaining(['base', 'lid', 'back', 'front', 'left', 'right', 'lid-lip']));
    expect(result.cutPath.length).toBeGreaterThan(0);
    expect(result.creasePaths.length).toBeGreaterThan(0);
    expect(Math.abs(union(result.panels.map((p) => p.polygon)).reduce((sum, p) => sum + signedArea(p), 0))).toBeCloseTo(result.panels.reduce((sum, p) => sum + area(p.polygon), 0), 0);
});


it('folds the pizza box in the seven requested stages', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const stages = [
        ['lid-left-top', 'lid-left-bottom', 'lid-right-top', 'lid-right-bottom'],
        ['lid-left', 'lid-right'], ['lid-band'], ['lid-rim', 'lid-rim-right', 'lid-lip'], ['left', 'right'], ['back'], ['base'],
    ];
    stages.forEach((ids, i) => ids.forEach((id) => {
        const panel = result.panels.find((p) => p.id === id)!;
        expect(panel.foldStage).toEqual([i / 7, (i + 1) / 7]);
        // The lip leans a little, for its tabs to go down the middle of the slots.
        if (id === 'lid-lip') expect(panel.foldAngle).toBeCloseTo(93.2, 1);
        else expect(panel.foldAngle).toBe(90);
    }));
    // The lid's front flap folds with its side flaps and settles as the lid shuts.
    expect(result.panels.find((p) => p.id === 'front')!.foldStage).toEqual([4 / 7, 1]);
});

it('makes the front wall as deep as the box and turns its lip down inside it, tabs in the base slots', () => {
    for (const depth of [25, 36, 60]) {
        const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth, thickness: 1.5, unit: 'mm', construction: 'folding' });
        const get = (id: string) => result.panels.find((p) => p.id === id)!;
        expect(get('lid-band').hinge!.a.y - get('lid-rim').hinge!.a.y).toBeCloseTo(depth, 2);
        const matrices = panelMatrices(buildFoldTree(result.panels), 1);
        const at = (id: string) => get(id).polygon.map((p) => toWorld(p).applyMatrix4(matrices.get(id)!));
        const wallZ = at('lid-band')[0].z;
        const lip = at('lid-lip');
        expect(Math.max(...lip.map((p) => p.y))).toBeCloseTo(depth, 1);
        expect(Math.min(...lip.map((p) => p.y))).toBeCloseTo(-1.5, 0);
        // 4 mm in at the rim, and the tabs' tips half way into the 4 mm slots.
        for (const p of lip) {
            if (p.y > depth - 0.1) expect(Math.abs(p.z - wallZ)).toBeCloseTo(4, 1);
            if (p.y < -1) expect(Math.abs(p.z - wallZ)).toBeCloseTo(2, 0);
        }
    }
});


it('keeps the base stationary while the lid closes above it', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const roots = buildFoldTree(result.panels);
    const centre = (id: string, progress: number) => {
        const panel = result.panels.find((p) => p.id === id)!;
        const box = bounds([panel.polygon]);
        return toWorld({ x: box.minX + box.width / 2, y: box.minY + box.height / 2 }).applyMatrix4(panelMatrices(roots, progress).get(id)!);
    };
    const base = centre('lid', 0);
    for (const progress of [0, 5 / 7, 6 / 7, 1]) {
        expect(centre('lid', progress).distanceTo(base)).toBeLessThan(1e-6);
    }
    const lid = centre('base', 1);
    expect(lid.y - base.y).toBeCloseTo(36);
    expect(lid.x).toBeCloseTo(base.x);
    // The lid ends 5 mm short of the front wall (its thumb tab and the bumps at the back aside).
    expect(Math.abs(lid.z - base.z)).toBeLessThan(3);
});

it('tucks the lid front flap inside the front wall when closed', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const matrices = panelMatrices(buildFoldTree(result.panels), 1);
    const front = result.panels.find((p) => p.id === 'front')!;
    const wall = result.panels.find((p) => p.id === 'lid-band')!;
    const wallZ = toWorld(wall.hinge!.a).applyMatrix4(matrices.get(wall.id)!).z;
    const flapTip = front.polygon.reduce((a, b) => b.y > a.y ? b : a);
    const tip = toWorld(flapTip).applyMatrix4(matrices.get(front.id)!);
    const base = result.panels.find((p) => p.id === 'lid')!;
    const baseBox = bounds([base.polygon]);
    const baseCentre = toWorld({ x: baseBox.minX + baseBox.width / 2, y: baseBox.minY + baseBox.height / 2 });
    const inward = new Vector3(0, 1, 0).transformDirection(matrices.get(front.id)!);
    const renderedHinge = toWorld(front.hinge!.a).applyMatrix4(matrices.get(front.id)!).addScaledVector(inward, panelLayers(result.panels).get(front.id)! * 0.5);
    expect(Math.abs(renderedHinge.z - baseCentre.z)).toBeLessThan(Math.abs(wallZ - baseCentre.z) - 0.5);
    expect(Math.abs(tip.z - baseCentre.z)).toBeLessThan(Math.abs(wallZ - baseCentre.z));
    expect(tip.y).toBeGreaterThanOrEqual(-1e-6);
});

it.each([25, 36, 60])('keeps the creases out of the finger hole at depth %s', (depth) => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth, thickness: 1.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    const x = (get('lid-left').hinge!.a.x + get('lid-right').hinge!.a.x) / 2;
    const top = get('lid-lip').hinge!.a.y;
    const bottom = get('lid-rim').hinge!.a.y;
    // Both creases of the rim stop on either side of the hole, in the exported paths too.
    const crossing = result.creasePaths.filter((path) => {
        const [ax, ay, bx, by] = (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        const level = Math.abs(ay - by) < 0.001 && (Math.abs(ay - top) < 0.01 || Math.abs(ay - bottom) < 0.01);
        return level && Math.min(ax, bx) < x && Math.max(ax, bx) > x;
    });
    expect(crossing).toEqual([]);
});

it('cuts the finger hole from the 3D panels on both sides of the rim', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 1.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    const x = (get('lid-left').hinge!.a.x + get('lid-right').hinge!.a.x) / 2;
    const above = get('lid-lip').hinge!.a.y - 2;
    const below = get('lid-rim').hinge!.a.y + 2;
    expect(pointInPolygon({ x, y: above }, get('lid-lip').polygon)).toBe(false);
    expect(pointInPolygon({ x, y: below }, get('lid-band').polygon)).toBe(false);
    expect(pointInPolygon({ x: x + 14, y: above }, get('lid-lip').polygon)).toBe(true);
    expect(pointInPolygon({ x: x + 14, y: below }, get('lid-band').polygon)).toBe(true);
});
