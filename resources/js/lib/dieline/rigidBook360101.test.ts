import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import products from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareRigidSheets } from './rigidPresetOverlayChecks';
import { catalogueMeasurement } from './catalogueMeasurements';
import { area, extractPart, generateDieline, newBoxParams, rigidSizes, union, withBoard } from './index';
import measured from './reference/rigid-360101-editor.json';

const slug = 'rigid-book';
const seed = products[slug] as BoxParams;
const selected = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const cores: Record<string, unknown> = {};
const input = [214, 154, 57];

it('uses the 360101 measurements only for the captured Manufacture sizes', () => {
    expect(selected.rigidCoreProfile).toBe(360101);
    expect(generateDieline(seed).parts).toEqual(['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']);
    expect(generateDieline(selected).parts).toContain('back-strip');
    expect(generateDieline(seed).partPaths).toBeUndefined();
    for (const patch of [
        { length: selected.length + 1 }, { width: selected.width + 1 }, { depth: selected.depth + 1 },
        { flapSizes: { bleed: 4 } }, { rigid: { ...selected.rigid!, turnIn: selected.rigid!.turnIn + 1 } },
        withBoard(selected, 3, 'inside'), withBoard(selected, 1.75, 'manufacture'),
    ]) {
        const params = { ...selected, ...patch };
        const result = generateDieline(params);
        expect(result.partPaths).toBeUndefined();
        expect(result.cutPath).toBe(generateDieline({ ...params, rigidCoreProfile: undefined }).cutPath);
    }
});

for (const [core, sheets] of Object.entries(measured)) {
    it('360101 per-piece overlays at ' + core + ' mm', { timeout: 60000 }, () => {
        const params = { ...selected, ...withBoard(selected, Number(core), 'manufacture') };
        const size = rigidSizes(params).base;
        expect([size.length, size.width, size.height]).toEqual(input);
        const box = generateDieline(params);
        for (const part of box.parts!) {
            const shapes = extractPart(box, part).panels.map(panel => panel.polygon);
            const sum = shapes.reduce((total, polygon) => total + area(polygon), 0);
            const merged = union(shapes).reduce((total, polygon) => total + area(polygon), 0);
            expect(Math.abs(merged - sum), part + ' overlap in square mm').toBeLessThan(.01);
        }
        cores[core] = compareRigidSheets(params, sheets);
    });
}

afterAll(() => {
    if (!process.env.CORE_REPORT || Object.keys(cores).length !== 4) return;
    const report = {
        template: '360101', slug, mode: 'Manufacture', input, bleed: 3,
        source: 'editor-svg', test: 'rigidBook360101.test.ts', cores,
    };
    writeFileSync(process.env.CORE_REPORT + '/core360101.json', JSON.stringify(report, null, 2) + '\n');
});
