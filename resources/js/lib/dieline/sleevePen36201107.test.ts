import { it, expect } from 'vitest';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, validateParams } from './index';
import { thicknessRange } from '../three/materials';
import { dielineToSvg } from '../export/svg';
import { buildPrintPdf } from '../export/pdf';
import { inflateSync } from 'node:zlib';

const { params } = editorCatalogueMeasurement({ style: 'gift-sleeve', construction: 'rigid', unit: 'mm',
    length: 184.3, width: 50, depth: 30, thickness: 2 }, 'sleeve-pen-box-36201107')!;
it('36201107 opens at the recorded manufacture dimensions', () => {
    const sizes = generateDieline(params).sizes!;
    expect(isManufactureTemplate(params)).toBe(true);
    expect(sizes.inner).toEqual({ length: 180, width: 45.7, depth: 27.85 });
    expect(sizes.outer).toEqual({ length: 187.6, width: 50.8, depth: 30.8 });
});
for (const sleevePenMode of ['inside', 'outer'] as const) {
    it('36201107 reinterprets the same entries in ' + sleevePenMode, () => {
        const sizes = generateDieline({ ...params, sleevePenMode }).sizes!;
        expect(sizes[sleevePenMode === 'inside' ? 'inner' : 'outer']).toEqual({ length: 184.3, width: 50, depth: 30 });
    });
}
it('36201107 labels the entered size in each export mode', async () => {
    for (const [sleevePenMode, label] of [
        ['manufacture', 'Manufacture'], ['inside', 'Inner'], ['outer', 'Outer'],
    ] as const) {
        const entered = { ...params, sleevePenMode };
        const result = generateDieline(entered);
        expect(dielineToSvg(result, { params: entered })).toContain(`${label} L 184.3 × W 50 × H 30 mm`);
        const bytes = await buildPrintPdf([{ name: 'Outside', result, artwork: null }],
            { title: 'Sleeve Pen', params: entered, scale: 'a4' });
        const raw = Buffer.from(bytes).toString('latin1');
        const decoded = [...raw.matchAll(/\/Length\s+(\d+)\s*>>\s*stream\r?\n/g)].map(match => {
            const start = match.index! + match[0].length;
            const data = raw.slice(start, start + Number(match[1]));
            try { return inflateSync(Buffer.from(data, 'latin1')).toString('latin1'); }
            catch { return data; }
        }).join('\n').replace(/<([0-9A-Fa-f]+)> Tj/g,
            (_, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
        expect(decoded).toContain(`${label} box size`);
    }
});
it('36201107 validates endpoints without extrapolating 2 mm offsets', () => {
    expect(thicknessRange(params, 'board')).toEqual({ min: 0.5, max: 5, fixed: false });
    for (const thickness of [0.5, 5]) {
        const p = { ...params, thickness };
        expect(validateParams(p)).toEqual([]);
        expect(generateDieline(p).sizes).toBeUndefined();
    }
    for (const thickness of [0.49, 5.01]) expect(validateParams({ ...params, thickness }).length).toBeGreaterThan(0);
});
