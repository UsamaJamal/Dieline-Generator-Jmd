import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from '../dieline';
import { dielineToAi } from './ai';
import { dielineToDxf } from './dxf';
import { buildPrintPdf } from './pdf';
import { infoGeometry0300, isPresentation0300, presentation0300, presentation0300Svg } from './presentation0300';
import { dielineToSvg } from './svg';

const preset = (thickness: number, stock: string): BoxParams => ({
    style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness,
    unit: 'mm', construction: 'corrugated', measuredPaperPreset: true, measuredEditorStock: stock,
});
const eFlute = preset(1.5, 'corrugated-e');
const bbFlute = preset(6, 'corrugated-bb');
const white210 = preset(0.27, 'white-210g');

function readable(bytes: Uint8Array): string {
    const raw = Buffer.from(bytes).toString('latin1');
    const streams: string[] = [];
    for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
        try {
            streams.push(inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1'));
        } catch {
            streams.push(match[1]);
        }
    }
    const decoded = streams.join('\n').replace(/<([0-9A-Fa-f]+)> Tj/g,
        (_, hex: string) => Buffer.from(hex, 'hex').toString('latin1'));
    return `${raw}\n${streams.join('\n')}\n${decoded}`;
}

const count = (text: string, needle: string) => text.split(needle).length - 1;

describe('FEFCO 0300 export presentation', () => {
    it('gates to the measured preset only', () => {
        expect(isPresentation0300(generateDieline(eFlute), eFlute)).toBe(true);
        const generic: BoxParams = { style: 'fefco-0300', length: 300, width: 200, depth: 60, thickness: 1.5, unit: 'mm', construction: 'folding' };
        expect(isPresentation0300(generateDieline(generic), generic)).toBe(false);
        const mailer: BoxParams = { style: 'mailer', length: 220, width: 160, depth: 70, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
        expect(isPresentation0300(generateDieline(mailer), mailer)).toBe(false);
        // Generic exports keep their old sheet, layers and DXF version.
        expect(dielineToSvg(generateDieline(mailer), { params: mailer })).toContain('id="Safe"');
        expect(dielineToDxf(generateDieline(mailer), mailer)).toContain('AC1009');
    });

    it('draws the E-flute combined sheet at design + 200 x + 271.375, origin (100, 161.375)', () => {
        const result = generateDieline(eFlute);
        const p = presentation0300(result, eFlute);
        expect(p.design).toEqual({ width: 872, height: 336.5 });
        expect(p.sheet).toEqual({ width: 1072, height: 607.875 });
        expect(p.origin).toEqual({ x: 100, y: 161.375 });
        expect(p.arrows.map((a) => a.label)).toEqual(
            ['326 mm', '336.5 mm', '424 mm', '433 mm', '61 mm', '204 mm', '302 mm']);
        const svg = dielineToSvg(result, { params: eFlute });
        expect(svg).toContain('width="1072mm" height="607.875mm" viewBox="0 0 1072 607.875"');
        expect(svg).toContain('<g id="Dieline"');
        expect(svg).toContain('data-group-name="Dieline 1"');
        expect(svg).toContain('data-group-name="Dieline 2"');
        expect(svg).toContain('id="Dimensions"');
        expect(svg).toContain('id="info"');
        expect(svg).not.toContain('Safe');
        expect(svg).not.toContain('stroke-dasharray');
        // Solid 0.5 mm Pacdora colours, cut/crease/bleed per piece.
        expect(count(svg, 'stroke="#2028b0"')).toBe(3); // 2 cuts + legend
        expect(count(svg, 'stroke="#46ba00"')).toBe(3);
        expect(count(svg, 'stroke="#fa0000"')).toBe(17); // 16 creases + legend
        expect(svg).toContain('stroke-width="0.5"');
        // Info block, measured values.
        for (const text of [
            'Dieline information', 'Inside dimensions', '300(L) × 200(W) × 60(H) mm',
            'Outside dimensions', '309(L) × 213.5(W) × 63(H) mm',
            'Manufacture dimensions', '302(L) × 204(W) × 61(H) mm',
            'Material', 'E-flute', 'Thickness', '1.5 mm',
            'Design area', '872 × 336.5 mm', 'Model ID', '160010',
        ]) expect(svg).toContain(`>${text}</text>`);
        for (const label of ['326 mm', '336.5 mm', '424 mm', '433 mm', '61 mm', '204 mm', '302 mm']) {
            expect(svg).toContain(`>${label}</text>`);
        }
    });

    it('keeps BB and White 210g design sizes, arrows and info on the same presentation', () => {
        const bb = presentation0300(generateDieline(bbFlute), bbFlute);
        expect(bb.design).toEqual({ width: 899, height: 368 });
        // Pacdora BB sheet 1099 x 643.171875, origin (100, 165.171875):
        // origin y = 38.75 + 0.140625 x design width, bottom margin 110.
        expect(bb.sheet.width).toBe(1099);
        expect(bb.sheet.height).toBeCloseTo(643.171875, 9);
        expect(bb.origin.x).toBe(100);
        expect(bb.origin.y).toBeCloseTo(165.171875, 9);
        expect(bb.arrows.map((a) => a.label)).toEqual(
            ['326 mm', '368 mm', '424 mm', '460 mm', '61 mm', '204 mm', '302 mm']);
        expect(bb.info.left.map((row) => row.value)).toEqual([
            '294(L) × 188(W) × 57(H) mm', '330(L) × 242(W) × 69(H) mm',
            '302(L) × 204(W) × 61(H) mm', 'BB-flute', '6 mm',
        ]);
        expect(bb.info.middle[0].value).toBe('899 × 368 mm');

        const white = presentation0300(generateDieline(white210), white210);
        expect(white.design.width).toBeCloseTo(864.53, 6);
        expect(white.design.height).toBeCloseTo(328.26, 6);
        expect(white.arrows.map((a) => a.label)).toEqual(
            ['326 mm', '328.26 mm', '424 mm', '425.53 mm', '61 mm', '204 mm', '302 mm']);
        expect(white.info.left[3].value).toBe('210g white paperboard(0.27mm)');
        expect(white.info.left[4].value).toBe('0.27 mm');
        expect(white.info.middle[0].value).toBe('864.5 × 328.3 mm');
        // With dimensions (the earlier White Pacdora set) the same
        // formula gives origin (100, 160.324531), sheet +200 wide.
        expect(white.origin.x).toBe(100);
        expect(white.origin.y).toBeCloseTo(160.32453125, 9);
        expect(white.sheet.width).toBeCloseTo(1064.53, 6);
        expect(white.sheet.height).toBeCloseTo(598.58453125, 6);
        expect(white.arrows).toHaveLength(7);

        // The later White download with the Dimensions annotation off:
        // sheet 934.53 x 533.584531, origin (35, 160.324531), no arrows.
        const whiteNoDim = presentation0300(generateDieline(white210), white210, { dimensions: false });
        expect(whiteNoDim.origin.x).toBe(35);
        expect(whiteNoDim.origin.y).toBeCloseTo(160.32453125, 9);
        expect(whiteNoDim.sheet.width).toBeCloseTo(934.53, 6);
        expect(whiteNoDim.sheet.height).toBeCloseTo(533.58453125, 6);
        expect(whiteNoDim.arrows).toEqual([]);
        const noDimSvg = presentation0300Svg(generateDieline(white210), white210, { dimensions: false });
        expect(noDimSvg).toContain('width="934.53mm" height="533.5845mm"');
        expect(noDimSvg).not.toContain('id="Dimensions"');
        expect(noDimSvg).toContain('id="info"');
    });

    it('scales the info box with design width + 240, exact on E, BB and White', () => {
        // Box top / height / row step in mm, from the Pacdora SVGs.
        const e = infoGeometry0300(872);
        expect(e.rectY).toBeCloseTo(37.583, 3);
        expect(e.rectHeight).toBeCloseTo(87.346, 3);
        expect(e.rowStep).toBeCloseTo(13.791, 3);
        const bb = infoGeometry0300(899);
        expect(bb.rectY).toBeCloseTo(38.253, 3);
        expect(bb.rectHeight).toBeCloseTo(89.466, 3);
        expect(bb.rowStep).toBeCloseTo(14.126, 3);
        const white = infoGeometry0300(864.53);
        expect(white.rectY).toBeCloseTo(37.398, 3);
        expect(white.rectHeight).toBeCloseTo(86.759, 3);
        expect(white.rowStep).toBeCloseTo(13.699, 3);
    });

    it('records structured quadratics without moving the generator points', () => {
        const result = generateDieline(eFlute);
        const pieces = result.exportSegments!;
        expect(pieces.map((piece) => piece.part)).toEqual(['base', 'lid']);
        for (const piece of pieces) {
            // 4 slots x 3 quadratics (inset 1 < radius 1.5, split at the crease join).
            expect(piece.cut.filter((seg) => seg.kind === 'quad')).toHaveLength(12);
            expect(piece.cut.filter((seg) => seg.kind === 'line')).toHaveLength(16);
            expect(piece.crease).toHaveLength(8);
            expect(piece.bleed.every((seg) => seg.kind === 'line')).toBe(true);
            // Chain is continuous and closed.
            for (let i = 0; i < piece.cut.length; i++) {
                const seg = piece.cut[i];
                const next = piece.cut[(i + 1) % piece.cut.length];
                expect(seg.b.x).toBeCloseTo(next.a.x, 9);
                expect(seg.b.y).toBeCloseTo(next.a.y, 9);
            }
        }
        // Every quad endpoint is a point the polygonised cut path already had.
        const pathPoints = new Set([...result.cutPath.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)]
            .map((match) => `${match[1]},${match[2]}`));
        for (const piece of pieces) {
            for (const seg of piece.cut) {
                if (seg.kind !== 'quad') continue;
                for (const pt of [seg.a, seg.b]) {
                    const key = [...pathPoints].find((candidate) => {
                        const [x, y] = candidate.split(',').map(Number);
                        return Math.abs(x - pt.x) < 0.011 && Math.abs(y - pt.y) < 0.011;
                    });
                    expect(key, `${pt.x},${pt.y}`).toBeDefined();
                }
            }
        }
        // BB bleed tongue: four quadratics per slot (the wall-side
        // quad split in two, as drawn), 16 lines + 16 quads a piece.
        const bb = generateDieline(bbFlute);
        for (const piece of bb.exportSegments!) {
            expect(piece.bleed.filter((seg) => seg.kind === 'quad')).toHaveLength(16);
            expect(piece.bleed.filter((seg) => seg.kind === 'line')).toHaveLength(16);
        }
        // Plain bleed keeps the collapsed-slot split vertex on the
        // top edge: five lines a piece at E-flute. White 210g base
        // five, lid twelve with the 0.23 mm stepped top/bottom edges.
        const ePieces = generateDieline(eFlute).exportSegments!;
        expect(ePieces.map((piece) => piece.bleed.length)).toEqual([5, 5]);
        const whitePieces = generateDieline(white210).exportSegments!;
        expect(whitePieces.map((piece) => piece.bleed.length)).toEqual([5, 12]);
        expect(whitePieces.every((piece) => piece.bleed.every((seg) => seg.kind === 'line'))).toBe(true);
        const lidBleedYs = whitePieces[1].bleed.flatMap((seg) => [seg.a.y, seg.b.y]);
        expect(Math.min(...lidBleedYs)).toBeCloseTo(-5, 9);
        expect(lidBleedYs.some((y) => Math.abs(y - -4.77) < 1e-9)).toBe(true);
    });

    it('writes AC1024 DXF cuts/bleeds/folds with degree-2 SPLINE quadratics at (30, 65)', () => {
        const dxf = dielineToDxf(generateDieline(eFlute), eFlute);
        expect(dxf).toContain('$ACADVER\n1\nAC1024');
        expect(dxf).toContain('$INSUNITS\n70\n4');
        expect(dxf).toContain('$MEASUREMENT\n70\n1');
        for (const layer of ['cuts', 'bleeds', 'folds']) expect(dxf).toContain(`LAYER\n2\n${layer}`);
        expect(dxf).not.toContain('DIMENSIONS');
        expect(count(dxf, '\n8\ncuts\n')).toBe(56); // 32 lines + 24 splines
        expect(count(dxf, '\n8\nbleeds\n')).toBe(10); // plain bleed, 5 lines a piece (top-edge split vertex)
        expect(count(dxf, '\n8\nfolds\n')).toBe(16);
        expect(count(dxf, '\n0\nSPLINE\n')).toBe(24);
        expect(dxf).toContain('\n71\n2\n'); // degree 2
        // Design bottom-left at (30, 65): lid top-left cut corner is (469, 401.5).
        expect(dxf).toContain('\n10\n30\n20\n');
        expect(dxf.endsWith('0\nEOF\n')).toBe(true);

        const bbDxf = dielineToDxf(generateDieline(bbFlute), bbFlute);
        expect(count(bbDxf, '\n8\ncuts\n')).toBe(56); // 32 lines + 24 splines, as Pacdora
        expect(count(bbDxf, '\n8\nbleeds\n')).toBe(64); // 32 lines + 32 tongue splines, as Pacdora (per copy)
        expect(count(bbDxf, '\n8\nfolds\n')).toBe(16);

        const whiteDxf = dielineToDxf(generateDieline(white210), white210);
        expect(count(whiteDxf, '\n8\ncuts\n')).toBe(56); // 32 lines + 24 splines, as Pacdora
        expect(count(whiteDxf, '\n8\nbleeds\n')).toBe(17); // base 5 + stepped lid 12, as Pacdora (per copy)
    });

    it('makes PDF and AI the same combined page with nested layers and spot colours', async () => {
        const result = generateDieline(eFlute);
        const ai = await dielineToAi(result, { params: eFlute });
        const pdf = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'FEFCO 0300', params: eFlute });
        for (const bytes of [ai, pdf]) {
            const raw = Buffer.from(bytes).toString('latin1');
            expect(raw.startsWith('%PDF-')).toBe(true);
            const media = /\/MediaBox \[([\d. ]+)\]/.exec(raw)![1].trim().split(/\s+/).map(Number);
            expect(media[2]).toBeCloseTo(1072 * 72 / 25.4, 1);
            expect(media[3]).toBeCloseTo(607.875 * 72 / 25.4, 1);
            const names = [...raw.matchAll(/\/Type \/OCG\s*\/Name \(([^)]+)\)/g)].map((m) => m[1]);
            expect(names).toEqual(['info', 'Dimensions', 'Dieline', 'Bleed', 'Crease', 'Cut']);
            expect(raw).toContain('/Separation /Bleed /DeviceCMYK');
            expect(raw).toContain('/Separation /Creasing /DeviceCMYK');
            expect(raw).toContain('/Separation /Cutting /DeviceCMYK');
            const text = readable(bytes);
            for (const label of ['Dieline information', 'E-flute', '160010', '424 mm', '433 mm', '302 mm']) {
                expect(text).toContain(label);
            }
            expect(text).not.toContain('/Safe');
        }
    });
});
