import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { burgerClipOffsets } from '../three/burgerClips';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import { sampleSvg, editorDxf } from './editorSvgReference';
import { pointInPolygon } from './geometry';
import profiles from './reference/burger-158140-editor.json';

type Layer = { status: string; referenceToCandidate: { maxMm: number }; candidateToReference: { maxMm: number } };
const slug = 'burger-box';
const seed = earlier[slug] as BoxParams;
const selected = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(selected.params);
const report: Record<string, unknown> = {};
const rows: string[] = [];

for (const [stock, row] of Object.entries(profiles.stocks)) {
    it('158140 ' + stock + ' exports the Manufacture outline, scores and bleed', { timeout: 60000 }, () => {
        const material = snapshot.materials.find(m => m.slug === stock)!;
        const thickness = material.customizable ? row.t : catalogueCaliper(fresh, stock, material.thicknessMm);
        expect(thickness).toBe(row.t);
        const params = drawingForMaterial({ ...fresh, thickness: row.t, flapSizes: { ...fresh.flapSizes, bleed: row.bleedMm } }, stock);
        expect(selected.material).toBe('white-custom');
        expect(isManufactureTemplate(params, stock)).toBe(true);
        expect([params.unit, params.length, params.width, params.depth, params.measuredEditorStock]).toEqual(['mm', 115, 115, 85, stock]);
        const sheet = generateDieline(params);
        expect([params.length, params.width, params.depth]).toEqual(profiles.manufacture);
        expect(sheet.panels).toHaveLength(18);
        expect(profiles.scores).toHaveLength(17);
        expect(sheet.creasePaths).toHaveLength(profiles.scores.length);
        expect(sheet.bleed).toBe(row.bleedMm);
        expect(sheet.dxfBleed).toBe(true);
        const roots = buildFoldTree(sheet.panels);
        expect(roots.map(root => root.panel.id)).toEqual(['lid']);
        for (const fraction of [0, .5, 1]) {
            const matrices = panelMatrices(roots, fraction);
            expect(matrices.size).toBe(sheet.panels.length);
            for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
        }
        expect(burgerClipOffsets(sheet.panels, .5, row.t).size).toBe(0);
        const hooks = burgerClipOffsets(sheet.panels, 1, row.t);
        expect(hooks.size).toBeGreaterThan(2);
        const front = sheet.panels.find(p => p.id === 'front')!;
        const closed = panelMatrices(roots, 1);
        for (const side of ['left', 'right']) {
            const wall = sheet.panels.find(p => p.id === 'lid-' + side)!;
            const toWall = closed.get(wall.id)!.clone().invert().multiply(closed.get(front.id)!);
            const tips = [...hooks].filter(([i]) => (front.polygon[i].x < sheet.overallSize.width / 2) === (side === 'left'));
            expect(tips.length).toBeGreaterThan(1);
            for (const [i, shift] of tips) {
                const p = toWorld(front.polygon[i]).add(shift).applyMatrix4(toWall);
                expect(p.y).toBeGreaterThanOrEqual(row.t + .199);
                expect(pointInPolygon({ x: -p.x, y: p.z }, wall.polygon)).toBe(true);
            }
        }
        const cut = sampleSvg(profiles.cut);
        const print = sampleSvg(profiles.margins[String(row.bleedMm) as keyof typeof profiles.margins]);
        expect(cut.map(p => p.closed)).toEqual([true]);
        expect(print.map(p => p.closed)).toEqual([true]);
        const ref = editorDxf(cut, profiles.scores, print, row.bleedMm);
        const result = compareDielineDxf(ref, dielineToDxf(sheet), .02);
        const layers = result.layers as Record<string, Layer>;
        const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(name => {
            const layer = layers[name];
            expect(layer.status, name + ' ' + JSON.stringify(layer)).toBe('sampled match');
            const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
            return [name, Math.ceil(max * 1e6) / 1e6];
        }));
        const { width, height } = result.referenceOverallMm;
        expect(width).toBeCloseTo(profiles.sheetLabel[0], 2);
        expect(height).toBeCloseTo(profiles.sheetLabel[1], 2);
        for (const size of [result.candidateOverallMm, sheet.overallSize]) {
            expect(size.width).toBeCloseTo(width, 2);
            expect(size.height).toBeCloseTo(height, 2);
        }
        report['158140/' + slug + '/' + stock] = {
            input: [115, 115, 85, row.t], mode: 'Manufacture', bleed: row.bleedMm,
            source: 'editor-svg', test: 'burger158140Editor.test.ts', maxErrorMm,
        };
        rows.push([158140, slug, stock, width, height, 'editor', 115, 115, 85, row.t].join(','));
    });
}

afterAll(() => {
    if (process.env.BURGER_REPORT && rows.length === 15 && Object.keys(report).length === 15) {
        writeFileSync(process.env.BURGER_REPORT + '-proof.json', JSON.stringify(report, null, 2) + '\n');
        writeFileSync(process.env.BURGER_REPORT + '.csv', rows.sort().join('\n') + '\n');
    }
});

it('158140 preserves saved, resized, unsupported-caliper and modified flap designs', () => {
    const measured = drawingForMaterial(fresh, 'white-custom');
    for (const p of [
        seed,
        { ...measured, length: 116 },
        { ...measured, thickness: 0.43 },
        { ...measured, flapSizes: { ...measured.flapSizes, glue: 18 } },
    ]) {
        const result = generateDieline(p);
        expect(result.dxfBleed).toBeFalsy();
        expect(result.cutPath).toBe(generateDieline({ ...p, measuredEditorStock: undefined }).cutPath);
    }
});

it('158140 keeps the same knife and scores when the customer changes print bleed', () => {
    const measured = drawingForMaterial(fresh, 'white-custom');
    const sheet = generateDieline(measured);
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.bleed).toBe(3);
    for (const bleed of [0, 4]) {
        const custom = generateDieline({ ...measured, flapSizes: { standard: true, bleed } });
        expect(custom.bleed).toBe(bleed);
        expect(custom.dxfBleed).toBe(bleed > 0);
        expect(!!custom.bleedPath).toBe(bleed > 0);
        expect(custom.bleedPath).not.toBe(sheet.bleedPath);
        expect(custom.cutPath).toBe(sheet.cutPath);
        expect(custom.creasePaths).toEqual(sheet.creasePaths);
    }
});
