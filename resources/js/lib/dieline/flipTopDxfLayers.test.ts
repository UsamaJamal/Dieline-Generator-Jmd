import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { catalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';

it.for([
    ['custom-dimensions-flip-top-flip-covers', 'flip-covers-151070-302x205.5x52-e-flute-1.5mm-reference.dxf'],
    ['easy-flip-top-box', 'easy-flip-top-152210-100.6x150.6x101.1-white-350g-0.5mm-reference.dxf'],
    ['lock-flip-top-152020', 'lock-flip-top-152020-151.6x100.6x60.6-white-350g-0.5mm-reference.dxf'],
] as const)('%s compares exported shapes at the catalogue stock', { timeout: 30000 }, ([slug, file]) => {
    const preset = catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!;
    const fresh = newBoxParams(preset.params);
    const sheet = generateDieline({ ...fresh, flapSizes: { ...fresh.flapSizes, bleed: 5 } });
    const report = compareDielineDxf(readFileSync('resources/js/fixtures/dielines/' + file, 'utf8'), dielineToDxf(sheet), 0.02);
    if (process.env.DIELINE_LAYER_LOG) console.log(file, JSON.stringify(report));
    expect(report.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
    const disabled = generateDieline({ ...fresh, flapSizes: { ...fresh.flapSizes, bleed: 0 } });
    expect(disabled.bleedPath).toBe('');
    expect(dielineToDxf(disabled)).not.toContain('\n8\nBLEED\n');
});
