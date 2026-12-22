import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import products from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, DielineResult } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldShape } from '../three/foldShape';
import { greyboards, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline, newBoxParams, withBoard } from './index';
import { inspect } from './localRigidDxfChecks';
import { svgPathToPolylines } from './svgPath';

function checkMagnetCuts(sheet: DielineResult, thickness: number) {
    const offsets = (part: string, width: number, height: number) => {
        const board = extractPart(sheet, part);
        return svgPathToPolylines(board.cutPath)
            .map(({ pts }) => bounds([pts]))
            .filter(b => Math.abs(b.width - width) < .001 && Math.abs(b.height - height) < .001)
            .map(b => (b.minX + b.maxX - board.overallSize.width) / 2)
            .sort((a, b) => a - b);
    };
    // Both boards have 27.5 mm end insets. The cover is 6 mm wider.
    expect(offsets('base-board', 15, 15)).toEqual([-84.5, 0, 84.5]);
    expect(offsets('lid-board', 0, thickness === 1.5 ? 3 : 4)).toEqual([-87.5, 0, 87.5]);
}

// Combined DXF and assembly regressions. For independent per-piece comparisons
// see rigidBook360101.test.ts and rigidMagnetic361011.test.ts.
const report: Record<string, unknown> = {};
for (const style of ['rigid-book', 'rigid-magnetic'] as const) {
    const seed = products[style] as BoxParams;
    const selected = catalogueMeasurement(seed, style)!;
    const fresh = newBoxParams(selected.params);
    const book = style === 'rigid-book';
    const movingPanel = book ? 'lid-front' : 'lid-top';

    it(style + ' switches cores and retains the selected board across local wrap finishes', { timeout: 60000 }, () => {
        registerMaterials(snapshot.materials.map(m => ({
            ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
        })) as RegisteredMaterial[]);
        const store = useEditorStore.getState();
        const current = () => {
            const { material, source } = useEditorStore.getState().design;
            if (source.kind !== 'parametric') throw new Error('Expected a rigid preset');
            return drawingForMaterial(source.params, material);
        };
        try {
            store.setSource({ kind: 'parametric', params: fresh });
            store.setMaterial(selected.material);
            const cores = greyboards();
            expect(cores.map(c => c.value)).toEqual(['greyboard-1-5', 'greyboard-2', 'greyboard-2-5', 'greyboard-3']);
            const wraps = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(m => !m.disabled).map(m => m.value).sort();
            expect(wraps).toEqual(['art-157g', 'art-200g', 'art-custom', 'kraft-120g', 'kraft-custom', 'leatherette', 'linen', 'wrap-paper']);
            const layouts = new Set<string>();
            for (const core of cores) {
                store.updateParams(withBoard(current(), core.thicknessMm!));
                const updated = current();
                expect(updated.thickness).toBe(core.thicknessMm);
                expect(updated.rigid?.boardThickness).toBe(core.thicknessMm);
                const sheet = generateDieline(updated);
                expect(sheet.dxfBleed).toBe(true);
                layouts.add(sheet.cutPath);
                for (const finish of wraps) {
                    store.setMaterial(finish);
                    expect(useEditorStore.getState().design.material).toBe(finish);
                    expect(current()).toEqual(updated);
                }
            }
            expect(layouts.size).toBe(4);
            store.loadDesign({ ...store.design, source: { kind: 'parametric', params: seed } });
            expect(current().rigidLocalPreview).toBeUndefined();
            expect(generateDieline(current()).dxfBleed).toBeFalsy();
        } finally {
            store.loadDesign(store.design, store.designMeta);
        }
    });

    for (const t of [1.5, 2, 2.5, 3]) {
        it(style + ' local DXF and cover motion at ' + t + ' mm', { timeout: 60000 }, () => {
            const params = { ...fresh, ...withBoard(fresh, t) };
            expect(selected.material).toBe('wrap-paper');
            expect(params.rigidLocalPreview).toBe(true);
            expect(params.rigidCoreProfile).toBe(book ? 360101 : 361011);
            expect(params.thickness).toBe(t);
            expect(params.rigid?.boardThickness).toBe(t);
            const sheet = generateDieline(params);
            const legacy = generateDieline({ ...seed, ...withBoard(seed, t) });
            expect(legacy.dxfBleed).toBeFalsy();
            expect(legacy.partPaths).toBeUndefined();
            if (book) {
                expect([params.length, params.width, params.depth]).toEqual([214 - 2 * t, 154 - 2 * t, 57 - t]);
                expect(params.rigid).toMatchObject({ turnIn: 18 });
                expect(legacy.parts).not.toContain('back-strip');
            } else {
                expect([params.length, params.width, params.depth]).toEqual([224 - 2 * t, 164 - 2 * t, 72 - t]);
                expect(params.rigid).toMatchObject({ magnet: true, turnIn: 30 });
                expect(sheet.chipboard).toEqual([
                    expect.objectContaining({ part: 'base-board', width: 368, height: 308, quantity: 1 }),
                    expect.objectContaining({ part: 'lid-board', width: 230, height: 477 + 7 * t, quantity: 1 }),
                ]);
            }
            expect(sheet.bleed).toBe(3);
            expect(sheet.parts).toEqual(['base-board', 'base', 'liner', ...(book ? ['back-strip'] : []), 'lid-board', 'lid', 'lid-liner']);
            const combined = inspect(sheet, 'combined');
            const parts = Object.fromEntries(sheet.parts!.map(id => {
                // 360101's bleed runs around the printed U-wrap above its underside glue tabs.
                const glue = book && id === 'base' ? (t === 3 ? 21 : 20.5) : 0;
                return [id, inspect(extractPart(sheet, id), id, glue)];
            }));
            // A combined offset may merge collinear lines. The layer lengths must survive extraction.
            for (const layer of ['cutLength', 'creaseLength', 'bleedLength'] as const) {
                const total = Object.values(parts).reduce((sum, part) => sum + part[layer], 0);
                expect(combined[layer], layer).toBeCloseTo(total, 2);
            }
            const sideAllowance = params.depth + 2 * t;
            expect(parts['base-board'].width).toBeCloseTo(params.length + 2 * sideAllowance, 3);
            expect(parts['base-board'].height).toBeCloseTo(params.width + 2 * sideAllowance, 3);
            if (!book) checkMagnetCuts(sheet, t);

            const poses = [0, .5, 1].map(progress => {
                const pieces = buildAssembly(style, sheet, progress, t);
                const lid = pieces.find(piece => piece.key === 'lid')!;
                const front = lid.result.panels.find(panel => panel.id === movingPanel)!;
                expect(front.foldAngle).toBeCloseTo(90 * progress, 5);
                if (book) {
                    const rear = pieces.find(piece => piece.key === 'back-strip')!;
                    const strip = sheet.panels.find(p => p.id === 'back-strip')!;
                    expect(rear.result.panels[0].textureBounds).toEqual(bounds([strip.polygon]));
                    expect(lid.result.panels.map(p => p.id)).toEqual(['lid-back', 'lid-spine', 'lid-front']);
                    const shape = foldShape(lid.result.panels, lid.fold);
                    const edge = shape.place(front.id, front.polygon[0]).point;
                    const pivot = shape.place(front.id, front.hinge!.a).point;
                    const theta = progress * Math.PI / 2;
                    expect(edge.y - pivot.y).toBeCloseTo(157 * Math.cos(theta), 5);
                    expect(edge.z - pivot.z).toBeCloseTo(157 * Math.sin(theta), 5);
                } else {
                    const panels = lid.result.panels;
                    const folded = foldShape(panels, lid.fold);
                    const corner = (id: string, index: number) => {
                        const polygon = panels.find(p => p.id === id)!.polygon;
                        return folded.place(id, polygon[index]).point;
                    };
                    const edge = corner('lid-flap', 0);
                    const hinge = corner('lid-flap', 3);
                    expect(edge.z).toBeCloseTo(hinge.z, 5);
                    if (progress === 0) {
                        expect(edge.y).toBeGreaterThan(hinge.y);
                        expect(hinge.z).toBeCloseTo(corner('lid-bottom', 0).z, 5);
                    } else {
                        expect(edge.y).toBeLessThan(hinge.y);
                        if (progress === 1) {
                            const rim = corner('lid-bottom', 3);
                            expect(edge.x).toBeCloseTo(rim.x, 5);
                            expect(edge.z).toBeCloseTo(rim.z, 5);
                            expect(edge.y - rim.y).toBeCloseTo(t, 5);
                        }
                    }
                }
                expect(pieces.every(piece => piece.surface === 'main' && piece.fold === 1)).toBe(true);
                const boxes = Object.fromEntries(pieces.map(piece => [piece.key, pieceWorldBounds(piece)]));
                expect(Object.keys(boxes)).toEqual(book
                    ? ['base', 'back-strip', 'liner', 'lid', 'lid-liner-front', 'lid-liner-spine']
                    : ['base', 'liner', 'lid', 'li-top', 'li-front', 'li-back']);
                expect(Object.values(boxes).every(b => !b.isEmpty() && [...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite))).toBe(true);
                return boxes;
            });
            const [open, half, closed] = poses;
            for (const key of ['base', 'liner']) {
                expect(open[key].equals(closed[key])).toBe(true);
                expect(half[key].equals(closed[key])).toBe(true);
            }
            expect(closed.lid.max.y).toBeGreaterThan(closed.base.max.y);
            expect(half.lid.max.y).toBeGreaterThan(closed.lid.max.y);
            expect(open.lid.max.y).toBeGreaterThan(closed.lid.max.y + seed.width / 2);
            if (book) {
                for (const key of ['back-strip', 'lid-liner-spine']) {
                    expect(open[key].equals(closed[key])).toBe(true);
                    expect(half[key].equals(closed[key])).toBe(true);
                }
                expect(closed['back-strip'].max.y).toBeCloseTo(closed.base.max.y, 5);
                expect(closed['back-strip'].max.z).toBeCloseTo(-77 + t, 5);
                expect(closed['back-strip'].min.z).toBeCloseTo(-77, 5);
                expect(closed.base.min.y).toBeCloseTo(t, 5);
                expect(closed.base.max.y).toBeCloseTo(57 + t, 5);
                expect(closed.lid.max.y - closed.base.max.y).toBeCloseTo(.5, 5);
                expect(open['lid-liner-front'].max.y).toBeGreaterThan(closed['lid-liner-front'].max.y + seed.width / 2);
            } else {
                expect(open['li-back'].equals(closed['li-back'])).toBe(true);
                expect(open['li-top'].max.y).toBeGreaterThan(closed['li-top'].max.y + seed.width / 2);
            }
            report[style + '/' + t] = { source: 'local-only', combined, parts, poses };
        });
    }
}

afterAll(() => {
    if (process.env.LOCAL_RIGID_COVER_REPORT && Object.keys(report).length === 8)
        writeFileSync(process.env.LOCAL_RIGID_COVER_REPORT, JSON.stringify(report, null, 2) + '\n');
});
