import { inflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { dielineToAi } from './ai';
import { resolveDimensions } from './dimensions';
import { dielineToDxf } from './dxf';
import { buildPrintPdf } from './pdf';
import { dielineToSvg } from './svg';

// Drawer Gift 128020 Pacdora default: white 210 g t0.27, Manufacture
// 341.6 x 241.6 x 61, sleeve 342.11 x 639.97, tray 649.06 x 549.06,
// local generic sheet 1037.17 x 803.2 (Pacdora export sheet at 210 g
// unmeasured; dims-off here is plumbing, not a Pacdora sheet claim).
const drawer210: BoxParams = {
    style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27,
    unit: 'mm', construction: 'folding', drawer128020: true, measuredEditorStock: 'white-210g',
};
const result = generateDieline(drawer210);

function readable(bytes: Uint8Array): string {
    const raw = Buffer.from(bytes).toString('latin1');
    const streams: string[] = [];
    // A compressed stream can end in 0x0d before the separator newline.
    // Use the byte length in the pdf-lib dictionary to retain the checksum.
    for (const match of raw.matchAll(/\/Length\s+(\d+)\s*>>\s*stream\r?\n/g)) {
        const start = match.index! + match[0].length;
        const data = raw.slice(start, start + Number(match[1]));
        try { streams.push(inflateSync(Buffer.from(data, 'latin1')).toString('latin1')); }
        catch { streams.push(data); }
    }
    const content = streams.join('\n');
    const decoded = content.replace(/<([0-9A-Fa-f]+)> Tj/g, (_, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
    return `${raw}\n${content}\n${decoded}`;
}

describe('export dimensions option (Drawer 128020 default white 210 g)', () => {
    it('defaults on: undefined and true resolve true, only false hides', () => {
        expect(resolveDimensions()).toBe(true);
        expect(resolveDimensions({})).toBe(true);
        expect(resolveDimensions({ dimensions: true })).toBe(true);
        expect(resolveDimensions({ dimensions: false })).toBe(false);
    });

    it('SVG dims-off drops the Dimensions layer only; sheet and die paths unchanged', () => {
        const on = dielineToSvg(result, { params: drawer210 });
        const off = dielineToSvg(result, { params: drawer210, dimensions: false });
        expect(on).toContain('>Sleeve · 342.11 × 639.97 mm</text>');
        expect(off).not.toContain('<g id="Dimensions"');
        expect(off).not.toContain('Sleeve ·');
        expect(off).not.toContain('Manufacture L 341.6');
        // dimensions:false is absolute: layers.dimensions:true cannot
        // resurrect the Dimensions content it hides.
        const forced = dielineToSvg(result, { params: drawer210, dimensions: false, layers: { dimensions: true } });
        expect(forced).not.toContain('<g id="Dimensions"');
        expect(forced).not.toContain('Sleeve ·');
        expect(off).toContain('width="1037.17mm"');
        expect(off).toContain('height="803.2mm"');
        expect(off).toContain(`d="${result.cutPath}"`);
        for (const path of result.creasePaths) expect(off).toContain(`d="${path}"`);
    });

    it('DXF dims-off writes no DIMENSIONS/TEXT entities; CUT/FOLD counts unchanged', () => {
        const on = dielineToDxf(result, drawer210);
        const off = dielineToDxf(result, drawer210, { dimensions: false });
        const count = (dxf: string, layer: string) => (dxf.match(new RegExp(`\\n8\\n${layer}\\n`, 'g')) ?? []).length;
        expect(on).toContain('\n1\nSleeve 342.11 x 639.97 mm\n');
        expect(off).not.toContain('\n0\nTEXT\n');
        expect(count(off, 'DIMENSIONS')).toBe(0);
        // No empty DIMENSIONS layer declared in the table either.
        expect(off).not.toContain('\n2\nDIMENSIONS\n');
        expect(on).toContain('\n2\nDIMENSIONS\n');
        expect(count(off, 'CUT')).toBe(count(on, 'CUT'));
        expect(count(off, 'FOLD')).toBe(count(on, 'FOLD'));
    });

    it('AI dims-off drops piece/box labels; page boxes unchanged', async () => {
        const on = readable(await dielineToAi(result, { params: drawer210 }));
        const offBytes = await dielineToAi(result, { params: drawer210, dimensions: false });
        const off = readable(offBytes);
        expect(on).toContain('342.11');
        expect(off).not.toContain('Sleeve');
        expect(off).not.toContain('342.11');
        expect(off).not.toContain('649.06');
        // No empty Dimensions OCG declared either.
        expect(off).not.toContain('(Dimensions)');
        expect(on).toContain('(Dimensions)');
        const media = (raw: string) => /\/MediaBox \[\s*([\d. ]+)\]/.exec(raw)?.[1];
        expect(media(off)).toBe(media(on));
    });

    it('PDF dims-off keeps one page and drops the A4 sheet-dimension labels', async () => {
        const sheets = [{ name: 'Outside', result, artwork: null }];
        const on = await buildPrintPdf(sheets, { title: 'Drawer', params: drawer210, scale: 'a4' });
        const off = await buildPrintPdf(sheets, { title: 'Drawer', params: drawer210, scale: 'a4', dimensions: false });
        expect((await PDFDocument.load(on)).getPageCount()).toBe(1);
        expect((await PDFDocument.load(off)).getPageCount()).toBe(1);
        // Per-piece dimension labels go; the A4 card (flat sheet size
        // 1001.17) is specification info, not Dimensions content.
        expect(readable(on)).toContain('342.11 mm');
        expect(readable(on)).toContain('649.06 mm');
        expect(readable(off)).not.toContain('342.11 mm');
        expect(readable(off)).not.toContain('649.06 mm');
        expect(readable(off)).toContain('1001.17');
        // No empty Dimensions OCG declared either.
        expect(readable(off)).not.toContain('(Dimensions)');
        expect(readable(on)).toContain('(Dimensions)');
    });

    it('PDF 1:1 dims-on declares no empty Dimensions layer; marked content balanced', async () => {
        // Dimension arrows are drawn only on the A4 sheet; the 1:1 sheet
        // must not declare an empty Dimensions OCG, and every BDC must
        // have exactly one EMC (a stray end() used to add one per sheet).
        const sheets = [{ name: 'Outside', result, artwork: null }];
        for (const scale of ['a4', 'actual'] as const) {
            for (const dimensions of [true, false]) {
                const txt = readable(await buildPrintPdf(sheets, { title: 'Drawer', params: drawer210, scale, dimensions }));
                expect((txt.match(/\bEMC\b/g) ?? []).length, `${scale} dims=${dimensions}`)
                    .toBe((txt.match(/\/OC \/\w+ BDC/g) ?? []).length);
                if (scale === 'actual') expect(txt).not.toContain('(Dimensions)');
                if (scale === 'a4' && dimensions) expect(txt).toContain('(Dimensions)');
            }
        }
    });
});

// Teen boxes (0427 150011 default E t1.5; Square Jar 10001038 default
// White350 t0.5): same internal plumbing lock as Drawer above. Pacdora
// FREE export dialog/sheet/layers/crown remain not checked for both;
// local sheet sizes below are generic, not Pacdora claims.
const teen: [string, BoxParams, string][] = [
    ['0427', { style: 'mailer', length: 315, width: 202, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated', options: { fefco0427: true } }, '626mm'],
    ['square jar', { style: 'reverse-tuck', length: 50, width: 50, depth: 45, thickness: 0.5, construction: 'folding', unit: 'mm', options: { cosmeticsJar: true } }, '248.5mm'],
];

describe.each(teen)('export dimensions option (%s default)', (_name, params, svgWidth) => {
    const teenResult = generateDieline(params);

    it('SVG/DXF dims-off drops Dimensions content only; sheet unchanged', () => {
        const svgOff = dielineToSvg(teenResult, { params, dimensions: false });
        expect(dielineToSvg(teenResult, { params })).toContain('<g id="Dimensions"');
        expect(svgOff).not.toContain('<g id="Dimensions"');
        expect(svgOff).not.toContain('<text');
        expect(svgOff).toContain(`width="${svgWidth}"`);
        expect(svgOff).toContain(`d="${teenResult.cutPath}"`);
        const dxfOff = dielineToDxf(teenResult, params, { dimensions: false });
        expect(dxfOff).not.toContain('\n0\nTEXT\n');
        expect(dxfOff).not.toContain('\n2\nDIMENSIONS\n');
    });

    it('AI/PDF dims-off drops the Dimensions layer; page unchanged', async () => {
        const aiOn = readable(await dielineToAi(teenResult, { params }));
        const aiOff = readable(await dielineToAi(teenResult, { params, dimensions: false }));
        expect(aiOn).toContain('(Dimensions)');
        expect(aiOff).not.toContain('(Dimensions)');
        const media = (raw: string) => /\/MediaBox \[\s*([\d. ]+)\]/.exec(raw)?.[1];
        expect(media(aiOff)).toBe(media(aiOn));
        const sheets = [{ name: 'Outside', result: teenResult, artwork: null }];
        for (const scale of ['a4', 'actual'] as const) {
            const pdfOff = readable(await buildPrintPdf(sheets, { title: 'Teen', params, scale, dimensions: false }));
            expect(pdfOff, scale).not.toContain('(Dimensions)');
        }
    });
});
