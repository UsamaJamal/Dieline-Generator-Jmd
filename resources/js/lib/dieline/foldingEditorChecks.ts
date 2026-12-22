import { expect } from 'vitest';
import type { DielineResult } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { intersect, pointInPolygon } from './geometry';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';

type EditorRow = { w: number; h: number; bleedMm: number; cut: string; openCuts?: number; scores: number[][]; faces: string[]; bleed: string };
type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };

export function layersFor(ref: string, dxf: string, w: number, h: number) {
    const result = compareDielineDxf(ref, dxf, .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
        expect(size.width).toBeCloseTo(w, 2);
        expect(size.height).toBeCloseTo(h, 2);
    }
    const layers = result.layers as Record<string, Layer>;
    return Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
        const layer = layers[name];
        expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [name, Math.ceil(max * 1e6) / 1e6];
    }));
}

// Compare each drawn face in the template's SVG order, then use the same
// panel map to check the complete motion and the DXF layers.
export function checkFoldingEditor(sheet: DielineResult, row: EditorRow, faceOrder: string[], cutCount: number) {
    const pieces = sheet.combinedSheet && sheet.parts ? sheet.parts.length : 1;
    const bleed = row.bleedMm;
    expect(sheet.overallSize.width).toBeCloseTo(row.w, 3);
    expect(sheet.overallSize.height).toBeCloseTo(row.h, 3);
    const cuts = sampleSvg(row.cut), margin = sampleSvg(row.bleed);
    expect(sheet.creasePaths).toHaveLength(row.scores.length);
    expect(sheet.panels).toHaveLength(faceOrder.length);
    expect(cuts).toHaveLength(cutCount);
    expect(cuts.filter(p => !p.closed)).toHaveLength(row.openCuts ?? 0);
    expect(margin).toHaveLength(pieces);
    expect(row.faces).toHaveLength(faceOrder.length);
    const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
    for (const [i, id] of faceOrder.entries()) {
        const face = panel(id);
        const polygon = face.holes ? intersect([face.polygon, ...face.holes], [face.polygon])[0] : face.polygon;
        const original = sampleSvg(row.faces[i])[0].points;
        expect(Math.max(maxGap(polygon, original), maxGap(original, polygon)), id).toBeLessThan(.02);
    }
    const tree = buildFoldTree(sheet.panels);
    expect(tree).toHaveLength(pieces);
    for (const progress of [0, .25, .5, .61, .75, .97, 1]) {
        const matrices = panelMatrices(tree, progress);
        expect(matrices.size).toBe(faceOrder.length);
        for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        const shape = foldShape(sheet.panels, progress, tree);
        for (const p of sheet.panels) {
            if (!p.hinge || !p.parentId) continue;
            for (const v of [p.hinge.a, p.hinge.b]) {
                const shared = shape.place(p.parentId, v).point;
                expect(shape.place(p.id, v).point.distanceTo(shared)).toBeLessThan(.001);
            }
        }
    }
    expect(summariseClashes(foldClashes(sheet.panels, .002, { planeTol: .025, insideMargin: .1 }))).toEqual([]);
    return layersFor(editorDxf(cuts, row.scores, margin, bleed), dielineToDxf(sheet), row.w, row.h);
}

export function checkRollEndLocks(sheet: DielineResult, depth: number) {
    expect(sheet.foldPlane).toBe('center');
    const panel = (id: string) => sheet.panels.find(q => q.id === id)!;
    const holes = panel('base').holes!;
    expect(holes).toHaveLength(4);
    const closed = foldShape(sheet.panels, 1);
    for (const v of panel('lid').polygon)
        expect(closed.place('lid', v).point.y).toBeCloseTo(depth, 4);
    // Each tab tip must extend below the floor inside its own slot.
    // The flat base maps (x,y) to (-x,0,y) in the folded coordinates.
    const occupied = new Set<number>();
    for (const side of ['left', 'right']) {
        const wall = panel('side-' + side + '-inner');
        const tips = wall.polygon.map(v => closed.place(wall.id, v).point).filter(v => v.y < -.1);
        expect(tips).toHaveLength(4);
        for (const v of tips) {
            const slot = holes.findIndex(h => pointInPolygon({ x: -v.x, y: v.z }, h));
            expect(slot).toBeGreaterThanOrEqual(0);
            occupied.add(slot);
        }
    }
    expect(occupied.size).toBe(4);
}

// The two roll-end drawings have different orientations and slot contours.
// Pass their independent face ordering and measured dimensions explicitly.
export function checkRollEndEditor(sheet: DielineResult, row: EditorRow, faceOrder: string[], depth: number, cutCount: number) {
    expect(row.scores).toHaveLength(22);
    checkRollEndLocks(sheet, depth);
    return checkFoldingEditor(sheet, row, faceOrder, cutCount);
}
