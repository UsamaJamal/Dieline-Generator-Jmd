import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { extractPart, generateDieline } from '../dieline';
import { artworkMargin, buildPrintPdf } from './pdf';

const mailer: BoxParams = { style: 'mailer', length: 220, width: 160, depth: 70, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
const PT = 72 / 25.4;

const text = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

// Content streams are compressed and pdf-lib writes text as hex strings;
// inflate and decode so card wording can be asserted.
async function pdfText(bytes: Uint8Array): Promise<string> {
    const { inflateSync } = await import('node:zlib');
    const raw = text(bytes);
    const streams: string[] = [];
    for (let at = raw.indexOf('stream\n'); at !== -1; at = raw.indexOf('stream\n', at + 7)) {
        const end = raw.indexOf('endstream', at);
        if (end === -1) break;
        try { streams.push(inflateSync(bytes.subarray(at + 7, end - 1)).toString('latin1')); } catch { /* not a content stream */ }
    }
    return (raw + streams.join('\n')).replace(/<([0-9A-Fa-f]+)> Tj/g,
        (_m, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
}

describe('print PDF', () => {
    it('makes a true-size page with trim and bleed boxes', async () => {
        const result = generateDieline(mailer);
        const bytes = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Test box', params: mailer });
        expect(text(bytes.slice(0, 5))).toBe('%PDF-');

        const doc = await PDFDocument.load(bytes);
        expect(doc.getPageCount()).toBe(1);
        const page = doc.getPage(0);
        const { width: W, height: H } = result.overallSize;
        expect(page.getWidth()).toBeCloseTo((W + 30) * PT, 3);
        // 30mm = two 15mm page margins; the 1:1 sheet also adds a 55mm header band above the die.
        expect(page.getHeight()).toBeCloseTo((H + 30 + 55) * PT, 3);
        expect(page.getTrimBox()).toMatchObject({ x: 15 * PT, width: W * PT, height: H * PT });
        expect(artworkMargin(result)).toBe(5);
        expect(page.getBleedBox().width).toBeCloseTo((W + 10) * PT, 3);
        expect(doc.getTitle()).toBe('Test box');
    });

    it('carries the artwork out to the sheet’s own bleed (self-locking tray: 5 mm)', async () => {
        const result = generateDieline({ style: 'self-lock-tray', length: 300, width: 200, depth: 60, thickness: 0.27, unit: 'mm', construction: 'folding' });
        const doc = await PDFDocument.load(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Tray' }));
        expect(artworkMargin(result)).toBe(5);
        expect(doc.getPage(0).getBleedBox().width).toBeCloseTo((result.overallSize.width + 10) * PT, 3);
    });

    it('draws cut and crease lines in named spot colours on their own layers', async () => {
        const result = generateDieline(mailer);
        const raw = text(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Spots' }));
        expect(raw).toContain('/Separation /CutContour /DeviceCMYK');
        expect(raw).toContain('/Separation /Crease /DeviceCMYK');
        expect(raw).toContain('/Separation /All /DeviceCMYK');
        expect(raw).toContain('/OCProperties');
        for (const layer of ['Artwork', 'CutContour', 'Crease', 'Marks']) expect(raw).toContain(`(${layer})`);
    });

    it('labels Flip Top Magnetic 361011 by its Manufacture size, not the stored inside size', async () => {
        // Stored inside 180 x 100 x 40.15 at 2 mm board; Pacdora Manufacture
        // is 184 x 104 x 42.15 (inner depth 40, stored depth is inner + 0.15).
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const result = generateDieline(flip);
        const raw = await pdfText(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Flip', params: flip, scale: 'a4' }));
        expect(raw).toContain('42.15');
        expect(raw).toContain('Manufacture box size');
        expect(raw).not.toContain('40.15');
        expect(raw).not.toContain('Inside box size');
    });

    it('hides invented combined-sheet dimensions for Flip 361011 even with no params', async () => {
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const result = generateDieline(flip);
        expect(result.overallSize).toEqual({ width: 983.6, height: 716.2 });
        const raw = await pdfText(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Flip', params: null, scale: 'a4' }));
        expect(raw).not.toContain('983.6');
        expect(raw).not.toContain('716.2');
        // Same with params: the FLAT SHEET SIZE card must not print the
        // invented combined layout size either.
        const withParams = await pdfText(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Flip', params: flip, scale: 'a4' }));
        expect(withParams).not.toContain('983.6');
        expect(withParams).not.toContain('716.2');
        // Per-part sheet keeps its true piece bound on the card.
        const part = extractPart(result, 'lid');
        const partRaw = await pdfText(await buildPrintPdf([{ name: 'Lid outside', result: part, artwork: null }], { title: 'Flip', params: flip, scale: 'a4' }));
        expect(partRaw).toContain(`${part.overallSize.width} × ${part.overallSize.height} mm`);
        // Control: a plain sheet with no params still shows its dimensions.
        const mailerResult = generateDieline(mailer);
        const mailerRaw = await pdfText(await buildPrintPdf([{ name: 'Outside', result: mailerResult, artwork: null }], { title: 'Mailer', params: null, scale: 'a4' }));
        expect(mailerRaw).toContain(`${mailerResult.overallSize.width} mm`);
    });

    it('labels Drawer 128020 by its entered mode size (Manufacture/Inner/Outer)', async () => {
        // Pacdora default white 210 g (t 0.27), Manufacture 341.6 x 241.6 x 61.
        // Modes reinterpret the entered size (proven live 2026-12-28), so the
        // card sub-label must follow the mode, not always say Manufacture.
        const drawer: BoxParams = {
            style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.27,
            unit: 'mm', construction: 'folding', drawer128020: true, measuredEditorStock: 'white-210g',
        };
        const manufacture = await pdfText(await buildPrintPdf(
            [{ name: 'Outside', result: generateDieline(drawer), artwork: null }],
            { title: 'Drawer', params: drawer, scale: 'a4' }));
        expect(manufacture).toContain('Manufacture box size');
        expect(manufacture).toContain('341.6');
        const inner: BoxParams = { ...drawer, drawer128020SizeMode: 'inside' };
        const innerText = await pdfText(await buildPrintPdf(
            [{ name: 'Outside', result: generateDieline(inner), artwork: null }],
            { title: 'Drawer', params: inner, scale: 'a4' }));
        expect(innerText).toContain('Inside box size');
        expect(innerText).not.toContain('Manufacture box size');
        const outer: BoxParams = { ...drawer, drawer128020SizeMode: 'outer' };
        const outerText = await pdfText(await buildPrintPdf(
            [{ name: 'Outside', result: generateDieline(outer), artwork: null }],
            { title: 'Drawer', params: outer, scale: 'a4' }));
        expect(outerText).toContain('Outer box size');
        expect(outerText).not.toContain('Manufacture box size');
        // The 1:1 sheet carries the same mode label in its spec table and
        // slug (it previously printed the entered size unqualified).
        for (const [params, mode] of [[drawer, 'Manufacture'], [inner, 'Inside'], [outer, 'Outer']] as const) {
            const actual = await pdfText(await buildPrintPdf(
                [{ name: 'Outside', result: generateDieline(params), artwork: null }],
                { title: 'Drawer', params, scale: 'actual' }));
            expect(actual).toContain(`a : length (${mode})`);
            // Width/height are reinterpreted by the mode too; the spec
            // table must qualify all three entered values, not just a.
            expect(actual).toContain(`b : width (${mode})`);
            expect(actual).toContain(`c : height (${mode})`);
            expect(actual).toContain(`${mode} box size 341.6`);
        }
        // Real ExportMenu/printPdf path splits Drawer into sleeve + drawer
        // per-part sheets: two pages at both scales, dims toggle only
        // adds/removes the A4 Dimensions layer (1:1 draws no arrows).
        const result = generateDieline(drawer);
        const sheets = result.parts!.map((part) => ({ name: part, result: extractPart(result, part), artwork: null }));
        expect(sheets.map((s) => s.result.overallSize)).toEqual([
            { width: 342.11, height: 639.97 },
            { width: 649.06, height: 549.06 },
        ]);
        for (const scale of ['a4', 'actual'] as const) {
            for (const dimensions of [true, false]) {
                const bytes = await buildPrintPdf(sheets, { title: 'Drawer', params: drawer, scale, dimensions });
                expect((await PDFDocument.load(bytes)).getPageCount(), `${scale} dims=${dimensions}`).toBe(2);
                const text = await pdfText(bytes);
                expect(text).toContain('Manufacture box size');
                if (scale === 'a4' && dimensions) expect(text).toContain('(Dimensions)');
                else expect(text).not.toContain('(Dimensions)');
            }
        }
    });

    it('keeps the Drawer 128020 sleeve glue-flap bleed on the per-part PDF sheet', () => {
        // Combined sheet wraps the bleed round the sleeve glue flap
        // (bleedGlue); extractPart used to drop that flag, so the sleeve
        // page's bleed outline started below the 25 mm glue flap
        // (top y 22 at 3 mm bleed, 20 at 5 mm) while its BleedBox
        // claimed the full piece + 2 x bleed.
        const bleedTop = (d: string) => Math.min(...[...d.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2])));
        for (const [thickness, stock, bleed] of [[0.27, 'white-210g', 3], [0.5, 'white-350g', 3], [3, 'corrugated-b', 5]] as const) {
            const drawer: BoxParams = {
                style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness,
                unit: 'mm', construction: 'folding', drawer128020: true, measuredEditorStock: stock,
            };
            const sleeve = extractPart(generateDieline(drawer), 'sleeve');
            expect(sleeve.bleed, stock).toBe(bleed);
            expect(bleedTop(sleeve.bleedPath), stock).toBeCloseTo(-bleed, 6);
        }
    });

    it('does not claim 1:1 on the scaled A4 sheet; the actual-size sheet is true size', async () => {
        const result = generateDieline(mailer);
        const a4 = await pdfText(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'A4', params: mailer, scale: 'a4' }));
        expect(a4).toContain('Scaled to fit A4 (not 1:1)');
        expect(a4).not.toContain('1:1 actual size');
        const a4Doc = await PDFDocument.load(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'A4', params: mailer, scale: 'a4' }));
        expect([297, 210]).toContain(Math.round(a4Doc.getPage(0).getWidth() / PT));
        // The 'actual' route the menu now offers: page carries the die at 1:1.
        const actualDoc = await PDFDocument.load(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Actual', params: mailer, scale: 'actual' }));
        expect(actualDoc.getPage(0).getTrimBox().width).toBeCloseTo(result.overallSize.width * PT, 3);
    });

    it('gives every rigid part its own page', async () => {
        const rigid: BoxParams = {
            ...mailer,
            style: 'rigid-lid-base',
            thickness: 2,
            construction: 'rigid',
            rigid: { boardThickness: 2, turnIn: 18 },
        };
        const result = generateDieline(rigid);
        const sheets = result.parts!.map((part) => ({ name: part, result: extractPart(result, part), artwork: null }));
        const doc = await PDFDocument.load(await buildPrintPdf(sheets, { title: 'Rigid', params: rigid }));
        expect(doc.getPageCount()).toBe(result.parts!.length);
    });
});
