import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import products from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareRigidSheets } from './rigidPresetOverlayChecks';
import { catalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, magneticSizes, newBoxParams, withBoard } from './index';
import measured from './reference/rigid-361011-editor.json';

const slug = 'rigid-magnetic';
const seed = products[slug] as BoxParams;
const selected = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const cores: Record<string, unknown> = {};
const input = [224, 164, 72];

it('uses the 361011 measurements only for the captured Manufacture sizes', () => {
    expect(selected.rigidCoreProfile).toBe(361011);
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
    it('361011 per-piece overlays at ' + core + ' mm', { timeout: 60000 }, () => {
        const params = { ...selected, ...withBoard(selected, Number(core), 'manufacture') };
        const size = magneticSizes(params).base;
        expect([size.length, size.width, size.height]).toEqual(input);
        cores[core] = compareRigidSheets(params, sheets);
    });
}

afterAll(() => {
    if (!process.env.CORE_REPORT || Object.keys(cores).length !== 4) return;
    const report = {
        template: '361011', slug, mode: 'Manufacture', input, bleed: 3,
        source: 'editor-svg', test: 'rigidMagnetic361011.test.ts', cores,
    };
    writeFileSync(process.env.CORE_REPORT + '/core361011.json', JSON.stringify(report, null, 2) + '\n');
});
