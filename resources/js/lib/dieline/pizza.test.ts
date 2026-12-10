import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { panelLayers } from '../three/layers';
import { area, generateDieline, panelLetters, signedArea, union } from './index';

it('generates a connected pizza box with non-overlapping panels', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    expect(Object.fromEntries(panelLetters(result.panels))).toMatchObject({ 'lid-lip': 'b', front: 'n' });
    expect(result.panels.map((p) => p.id)).toEqual(expect.arrayContaining(['base', 'lid', 'back', 'front', 'left', 'right', 'lid-lip']));
    expect(result.cutPath.length).toBeGreaterThan(0);
    expect(result.creasePaths.length).toBeGreaterThan(0);
    expect(Math.abs(union(result.panels.map((p) => p.polygon)).reduce((sum, p) => sum + signedArea(p), 0))).toBeCloseTo(result.panels.reduce((sum, p) => sum + area(p.polygon), 0), 0);
});


it('includes the reference locking cuts, band crease and front thumb notch', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    expect(get('lid').slits).toHaveLength(6);
    expect(get('back').slits).toHaveLength(6);
    expect(get('lid-band').creases).toHaveLength(1);
    const front = get('front');
    expect(front.creases).toHaveLength(2);
    expect(front.polygon.filter((p) => p.y > front.hinge!.a.y && p.y < front.hinge!.a.y + 6).length).toBeGreaterThan(5);
});


it('extends both lid wings to the back fold and carries the crease across them', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    const back = get('back');
    for (const id of ['lid-left', 'lid-right']) {
        const wing = get(`${id}-bottom`);
        expect(Math.max(...wing.polygon.map((p) => p.y))).toBe(get('base').hinge!.a.y);
        expect(wing.hinge!.a.y).toBe(get('back').hinge!.a.y);
        expect(wing.hinge!.b.y).toBe(get('back').hinge!.a.y);
    }
    expect(back.slits!.every((line) => line.a.y >= get('base').hinge!.a.y - 2)).toBe(true);
});


it('offsets both vertical back cuts outward from the lid folds', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const get = (id: string) => result.panels.find((p) => p.id === id)!;
    const back = get('back');
    const lid = get('lid');
    expect(Math.min(...back.polygon.map((p) => p.x))).toBeLessThan(get('lid-left').hinge!.a.x);
    expect(Math.max(...back.polygon.map((p) => p.x))).toBeGreaterThan(get('lid-right').hinge!.a.x);
});


it('places the lid and base side creases just inside both hinges', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    for (const [id, direction] of [['lid-left', 1], ['lid-right', -1], ['left', 1], ['right', -1]] as const) {
        const panel = result.panels.find((p) => p.id === id)!;
        expect((panel.creases![0].a.x - panel.hinge!.a.x) * direction).toBeCloseTo(0.6, 3);
    }
});


it('continues the lid top crease across both side wings', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const lid = result.panels.find((p) => p.id === 'lid')!;
    const top = Math.min(...lid.polygon.map((p) => p.y));
    for (const id of ['lid-left', 'lid-right']) {
        const tab = result.panels.find((p) => p.id === `${id}-top`)!;
        expect(tab.hinge!.a.y).toBe(top);
        expect(tab.hinge!.b.y).toBe(top);
        expect(Math.abs(tab.hinge!.b.x - tab.hinge!.a.x)).toBe(36);
    }
});


it('folds the pizza box in the seven requested stages', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const stages = [
        ['lid-left-top', 'lid-left-bottom', 'lid-right-top', 'lid-right-bottom'],
        ['lid-left', 'lid-right'], ['lid-band'], ['lid-lip'], ['left', 'right', 'front'], ['back'], ['base'],
    ];
    stages.forEach((ids, i) => ids.forEach((id) => {
        const panel = result.panels.find((p) => p.id === id)!;
        expect(panel.foldStage).toEqual([i / 7, (i + 1) / 7]);
        expect(panel.foldAngle).toBe(id === 'lid-lip' ? 180 : 90);
    }));
});

it('makes the front band as deep as the box and folds its lip against the wall', () => {
    for (const depth of [25, 36, 60]) {
        const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth, thickness: 0.5, unit: 'mm', construction: 'folding' });
        const band = result.panels.find((p) => p.id === 'lid-band')!;
        const lip = result.panels.find((p) => p.id === 'lid-lip')!;
        expect(band.hinge!.a.y - lip.hinge!.a.y).toBeCloseTo(depth, 2);
        const matrices = panelMatrices(buildFoldTree(result.panels), 1);
        const points = lip.polygon.map((p) => toWorld(p).applyMatrix4(matrices.get(lip.id)!));
        expect(Math.max(...points.map((p) => p.z)) - Math.min(...points.map((p) => p.z))).toBeLessThan(0.01);
        expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(depth, 2);
        expect(Math.min(...points.map((p) => p.y))).toBeGreaterThanOrEqual(-0.01);
    }
});


it('keeps the base stationary while the lid closes above it', () => {
    const result = generateDieline({ style: 'hinged-lid-tray', length: 200, width: 200, depth: 36, thickness: 0.5, unit: 'mm', construction: 'folding' });
    const roots = buildFoldTree(result.panels);
    const centre = (id: string, progress: number) => {
        const panel = result.panels.find((p) => p.id === id)!;
        const point = panel.polygon.reduce((v, p) => v.add(toWorld(p)), new Vector3()).divideScalar(panel.polygon.length);
        return point.applyMatrix4(panelMatrices(roots, progress).get(id)!);
    };
    const base = centre('lid', 0);
    for (const progress of [0, 5 / 7, 6 / 7, 1]) {
        expect(centre('lid', progress).distanceTo(base)).toBeLessThan(1e-6);
    }
    const lid = centre('base', 1);
    expect(lid.y - base.y).toBeCloseTo(36);
    expect(lid.x).toBeCloseTo(base.x);
    expect(lid.z).toBeCloseTo(base.z);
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
    const baseCentre = base.polygon.reduce((v, p) => v.add(toWorld(p)), new Vector3()).divideScalar(base.polygon.length);
    const inward = new Vector3(0, 1, 0).transformDirection(matrices.get(front.id)!);
    const renderedHinge = toWorld(front.hinge!.a).applyMatrix4(matrices.get(front.id)!).addScaledVector(inward, panelLayers(result.panels).get(front.id)! * 0.5);
    expect(Math.abs(renderedHinge.z - baseCentre.z)).toBeLessThan(Math.abs(wallZ - baseCentre.z) - 0.5);
    expect(Math.abs(tip.z - baseCentre.z)).toBeLessThan(Math.abs(wallZ - baseCentre.z));
    expect(tip.y).toBeGreaterThanOrEqual(-1e-6);
});
