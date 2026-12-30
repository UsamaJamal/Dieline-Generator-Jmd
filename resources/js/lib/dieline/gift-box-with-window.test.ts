import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { bounds } from './geometry';
import { boxStock } from '../three/boxStock';
import { catalogueCaliper, drawingForMaterial } from './catalogueMeasurements';
import { flapFields } from './flaps';
import { giftWindowDetails } from './styles/gift-box-with-window';
import { generateDieline, validateParams } from './index';
import { svgPathToPolylines } from './svgPath';

// gift_box_with_window_180×100×210_mm.ai, SHA256 7a87cca8ae22ef343c8527bb7b96f264e168eb3a795db8a77a3abdec00d6808c.
// PDF MC1 crease endpoints in mm relative to MC2 cut bounds, Y down.
// Manufacture spans match the printed dimensions. Thickness is a local test input.
const sample: BoxParams = {
    style: 'gift-box-with-window', construction: 'folding', unit: 'mm',
    length: 180, width: 100, depth: 210, thickness: 0.5,
};
const folds = [
    [19.4, 526, 198.6, 526], [199.4072, 526, 298.6, 526],
    [299.4064, 526, 478.5936, 526], [479.4, 526, 578.5, 526],
    [19, 316.5, 19, 525.8], [199, 316, 199, 525.8], [299, 316, 299, 525.8], [479, 316, 479, 525.8],
    [19, 158, 199, 158], [19, 159, 19, 316], [199, 159, 199, 316], [299, 159, 299, 316], [479, 159, 479, 316],
    [199, 316, 249, 159], [249, 159, 299, 316], [479, 316, 529, 159], [529, 159, 578.5, 316],
];

// Rebuilding the sampled curves for every resize can exceed Vitest's 5 s
// default on bind-mounted Docker workspaces.
describe('Gift box with window 112046', { timeout: 120_000 }, () => {
    // Pacdora 112046 Basic, Details and Info at the same manufacture size.
    it.each([
        ['n', 1, 22.5, 15, 0.5, 0.3],
        ['f', 1.2, 22.5, 15, 0.5, 0.3],
        ['e', 1.5, 22, 15, 1, 0.7],
        ['b', 3, 21.5, 0, 2, 1.3],
        ['c', 4, 21, 0, 2.5, 1.7],
        ['be', 4, 21, 0, 2.5, 1.7],
    ] as const)('applies %s-flute measurements and restores paper', (name, thickness, k3, mt, br, ry) => {
        const stock = 'corrugated-' + name;
        expect(boxStock(sample, stock)).toBe('on');
        expect(catalogueCaliper(sample, stock)).toBe(thickness);
        const drawing = drawingForMaterial({ ...sample, thickness }, stock);
        expect(giftWindowDetails(drawing)).toMatchObject({ glue: 19, lock: 22, lid: 158, bleed: 5, k3, mt, br, ry });
        const sheet = generateDieline(drawing);
        expect(sheet.overallSize).toEqual({ width: 578, height: 598 });
        expect(sheet.bleed).toBe(5);
        expect(sheet.cutPath).not.toMatch(/NaN|Infinity/);
        expect(sheet.cutPath).not.toEqual(generateDieline(sample).cutPath);
        const paper = drawingForMaterial({ ...drawing, thickness: 0.5 }, 'white-350g');
        expect(generateDieline(paper).cutPath).toEqual(generateDieline(sample).cutPath);
        expect(generateDieline(paper).bleed).toBe(3);
    });

    it('has Pacdora\'s flap sizes, which follow the board and change the cut', () => {
        const values = (thickness: number) => {
            const stock = { 0.5: 'white-350g', 1: 'corrugated-n', 1.2: 'corrugated-f', 1.5: 'corrugated-e', 3: 'corrugated-b', 4: 'corrugated-c' }[thickness]!;
            const f = flapFields(drawingForMaterial({ ...sample, thickness }, stock));
            return [f.glue.value, f.lock.value, f.notchDepth.value, f.flapSide?.value];
        };
        expect(values(0.5).slice(0, 3)).toEqual([19, 22, 1]);
        expect([1, 1.2, 1.5, 3, 4].map((t) => values(t)[2])).toEqual([2, 2.4, 3, 6, 8]);
        expect([1.5, 3, 4].map((t) => values(t)[3])).toEqual([50, 50.5, 51]);
        for (const key of ['glue', 'lock', 'gableHeight'] as const) {
            const own = flapFields(sample)[key].value;
            expect(generateDieline({ ...sample, flapSizes: { [key]: own - 2 } }).cutPath, key).not.toEqual(generateDieline(sample).cutPath);
        }
    });

    it('measures the body without the gable on both artwork sides', () => {
        const result = generateDieline(sample);
        for (const side of ['outside', 'inside'] as const) {
            const [length, width, depth] = pickBasicDimensions(result, side, sample);
            expect([length.valueMm, width.valueMm, depth.valueMm]).toEqual([180, 100, 210]);
            expect(Math.abs(length.x2 - length.x1)).toBeCloseTo(180, 3);
            expect(Math.abs(width.x2 - width.x1)).toBeCloseTo(100, 3);
            expect(depth.y1).toBeCloseTo(316, 3);
            expect(depth.y2).toBeCloseTo(526, 3);
        }
    });

    it('retains both cuts, the glue tab, locking flaps and round window', () => {
        const result = generateDieline(sample);
        expect(result.overallSize.width).toBeCloseTo(578.5, 3);
        expect(result.overallSize.height).toBeCloseTo(598, 3);
        const cuts = svgPathToPolylines(result.cutPath).sort((a, b) => bounds([b.pts]).width - bounds([a.pts]).width);
        expect(cuts).toHaveLength(2);
        const [outline, hole] = cuts;
        const box = bounds([outline.pts]);
        expect(box.minX).toBeCloseTo(0, 3);
        expect(box.minY).toBeCloseTo(0, 3);
        expect(box.width).toBeCloseTo(578.5, 3);
        expect(box.height).toBeCloseTo(598, 3);
        for (const [x, y] of [[0, 159], [0, 256.34], [0, 321.591], [0, 520.709], [109, 0],
            [68.5, 576], [149.5, 576], [249, 575.5], [348.75, 576], [429.25, 576], [529, 575.5]]) {
            expect(Math.min(...outline.pts.map(p => Math.hypot(p.x - x, p.y - y)))).toBeLessThan(0.01);
        }
        // A cubic quarter circle in the AI can deviate radially by 0.015 mm at this radius.
        expect(bounds([hole.pts]).width).toBeCloseTo(106, 2);
        expect(bounds([hole.pts]).height).toBeCloseTo(106, 2);
        for (const p of hole.pts) expect(Math.abs(Math.hypot(p.x - 389, p.y - 421) - 53)).toBeLessThan(0.02);
    });

    it('keeps gable diagonals, relief gaps and the bleed exclusion on the glue tab', () => {
        const result = generateDieline(sample);
        const lines = [...result.creasePaths, ...(result.solidCreasePaths ?? [])].flatMap(d => svgPathToPolylines(d));
        expect(lines).toHaveLength(folds.length);
        for (const [x, y, u, v] of folds) {
            const distance = Math.min(...lines.map(({ pts: [a, b] }) => Math.min(
                Math.hypot(a.x - x, a.y - y, b.x - u, b.y - v),
                Math.hypot(b.x - x, b.y - y, a.x - u, a.y - v),
            )));
            expect(distance, [x, y, u, v].join(',')).toBeLessThan(0.01);
        }
        const bleed = bounds(svgPathToPolylines(result.bleedPath).map(p => p.pts));
        expect(bleed.minX).toBeCloseTo(16, 2);
        expect(bleed.maxX).toBeCloseTo(581.5, 2);
        expect(bleed.maxY).toBeCloseTo(601, 2);
        // The AI's bleed cubic apex is slightly inside a nominal 3 mm offset.
        expect(bleed.minY).toBeCloseTo(-2.9614, 2);
    });

    it('exports separate production layers and a true-size PDF trim box', async () => {
        const result = generateDieline(sample);
        const svg = dielineToSvg(result, { params: sample });
        expect(svg).toContain(result.cutPath);
        expect(svg).toContain('Manufacture L 180 × W 100 × H 210 mm');
        expect(svg).toContain(result.bleedPath);
        for (const path of result.creasePaths) expect(svg).toContain(path);
        const dxf = dielineToDxf(result);
        for (const name of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain('\n8\n' + name + '\n');
        const bytes = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: '112046', params: sample });
        const pdf = await PDFDocument.load(bytes);
        expect(pdf.getPageCount()).toBe(1);
        const trim = pdf.getPage(0).getTrimBox();
        expect(trim.width * 25.4 / 72).toBeCloseTo(578.5, 3);
        expect(trim.height * 25.4 / 72).toBeCloseTo(598, 3);
    });

    it('regenerates edited dimensions and restores serialized inputs (local only)', () => {
        const original = generateDieline(sample);
        for (const change of [{ length: 195.5 }, { width: 110 }, { depth: 225.25 }]) {
            const edited = { ...sample, ...change };
            const result = generateDieline(edited);
            expect(result.cutPath).not.toEqual(original.cutPath);
            expect(result.cutPath).not.toMatch(/NaN|Infinity/);
            expect(result.panels.map(p => p.id)).toEqual(original.panels.map(p => p.id));
            expect(generateDieline(JSON.parse(JSON.stringify(edited))).cutPath).toEqual(result.cutPath);
        }
        expect(validateParams({ ...sample, length: 0 })).not.toHaveLength(0);
        expect(generateDieline({ ...sample, thickness: 0.7 }).cutPath).not.toMatch(/NaN|Infinity/);
        expect(generateDieline({ ...sample }).cutPath).toEqual(original.cutPath);
    });
});
