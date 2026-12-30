import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import wide from '@/fixtures/dielines/cake-handle-11208301-size-sweep.json';
import sweep from '@/fixtures/dielines/cake-handle-11208301-sizes.json';
import range from '@/fixtures/dielines/sweeps/cake-box-with-handle-11208301.json';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { maxGap, sampleSvg, type Path } from './editorSvgReference';
import reference from './reference/cake-handle-11208301-editor.json';
import { cakeHandle11208301Board } from './styles/cakeHandle11208301Profile';
import { cakeHandleBoard, cakeHandleDrawing, cakeHandleRules } from './styles/cakeHandleDrawing';
import { svgPathToPolylines } from './svgPath';

// Pacdora 11208301 on 350 g white board at other Manufacture sizes (public editor, 23 December 2026).
// These drawings check the size rules of cakeHandleDrawing. They are not stock references.
const gap = (a: Path, b: Path) => Math.max(maxGap(a.points, b.points), maxGap(b.points, a.points));
const report: Record<string, unknown> = {};

for (const [key, drawing] of Object.entries(sweep.sizes)) {
    it('11208301 size rules at ' + key + ' mm on 350 g white', { timeout: 120_000 }, () => {
        const [L, W, H] = key.split('x').map(Number);
        const local = cakeHandleDrawing(L, W, H, cakeHandleBoard(sweep.t, false));
        const cuts = drawing.cut.map(cut => sampleSvg(cut)[0]);
        const cutGaps = local.cut.map((cut, i) => gap(sampleSvg(cut)[0], cuts[i]));
        const faceGaps = local.faces.map((face, i) => gap(sampleSvg(face)[0], sampleSvg(drawing.faces[i])[0]));
        const scoreGaps = local.scores.map((score, i) => Math.max(...score.map((v, n) => Math.abs(v - drawing.scores[i][n]))));
        const worst = (list: number[]) => Math.ceil(Math.max(...list) * 1e4) / 1e4;
        report[key] = { cut: cutGaps.map(v => Math.ceil(v * 1e4) / 1e4), face: worst(faceGaps), score: worst(scoreGaps),
            faces: faceGaps.map(v => Math.ceil(v * 1e3) / 1e3), scores: scoreGaps.map(v => Math.ceil(v * 1e3) / 1e3) };
        if (process.env.CAKE_HANDLE_SIZES_REPORT) writeFileSync(process.env.CAKE_HANDLE_SIZES_REPORT, JSON.stringify(report) + '\n');
        const limit = Number(process.env.CAKE_HANDLE_SIZES_LIMIT ?? .02);
        expect(worst(cutGaps), key + ' cut ' + JSON.stringify(report[key])).toBeLessThan(limit);
        expect(worst(faceGaps), key + ' faces').toBeLessThan(limit);
        expect(worst(scoreGaps), key + ' scores').toBeLessThan(limit);
        // The editor path draws the same construction for a size without a stock record.
        if (key !== '150x150x151') {
            const sheet = generateDieline({ style: 'cake-handle', length: L, width: W, depth: H, thickness: sweep.t, unit: 'mm', construction: 'folding' } as BoxParams);
            const paths = sampleSvg(sheet.cutPath);
            expect(paths).toHaveLength(5);
            for (const [i, path] of paths.entries()) expect(gap(path, cuts[i]), key + ' sheet cut ' + i).toBeLessThan(limit);
            expect(sheet.panels).toHaveLength(17);
            expect(sheet.creasePaths).toHaveLength(18);
            expect(sheet.bleed).toBe(3);
            expect(sheet.bleedPath).toBeTruthy();
        }
    });
}

// The same construction, given a stock's own allowances, must land on that stock's recorded drawing.
for (const [stock, row] of Object.entries(reference.stocks)) {
    it('11208301 size rules reproduce the recorded ' + stock + ' drawing', { timeout: 120_000 }, () => {
        const [L, W, H] = reference.input;
        const params = { style: 'cake-handle', length: L, width: W, depth: H, thickness: row.t, unit: 'mm', construction: 'folding', measuredEditorStock: stock } as BoxParams;
        const drawing = reference.drawings[row.drawing];
        const local = cakeHandleDrawing(L, W, H, cakeHandle11208301Board(params));
        const cutGaps = local.cut.map((cut, i) => gap(sampleSvg(cut)[0], sampleSvg(drawing.cut[i])[0]));
        const faceGaps = local.faces.map((face, i) => gap(sampleSvg(face)[0], sampleSvg(drawing.faces[i])[0]));
        const scoreGaps = local.scores.map((score, i) => Math.max(...score.map((v, n) => Math.abs(v - drawing.scores[i][n]))));
        const up = (v: number) => Math.ceil(v * 1e3) / 1e3;
        report['stock ' + stock] = { cut: cutGaps.map(up), faces: faceGaps.map(up), scores: scoreGaps.map(up) };
        if (process.env.CAKE_HANDLE_SIZES_REPORT) writeFileSync(process.env.CAKE_HANDLE_SIZES_REPORT, JSON.stringify(report) + '\n');
        const limit = Number(process.env.CAKE_HANDLE_SIZES_LIMIT ?? .02);
        expect(Math.max(...cutGaps), stock + ' cut ' + JSON.stringify(report['stock ' + stock])).toBeLessThan(limit);
        expect(Math.max(...faceGaps), stock + ' faces').toBeLessThan(limit);
        expect(Math.max(...scoreGaps), stock + ' scores').toBeLessThan(limit);
        expect(local.bleedMm).toBe(drawing.bleedMm);
    });
}

// A wider sweep of the same editor on 350 g white: cut and score layers only, each drawing keyed by
// the size its own wall creases show. It pins the stepped parts: glue flap, tab crease, handle radii.
for (const [key, drawing] of Object.entries(wide.sizes)) {
    it('11208301 stepped parts at ' + key + ' mm on 350 g white', { timeout: 120_000 }, () => {
        const [L, W, H] = key.split('x').map(Number);
        const local = cakeHandleDrawing(L, W, H, cakeHandleBoard(wide.t, false));
        const cutGaps = local.cut.map((cut, i) => gap(sampleSvg(cut)[0], sampleSvg(drawing.cut[i])[0]));
        const scoreGaps = local.scores.map((score, i) => Math.max(...score.map((v, n) => Math.abs(v - drawing.scores[i][n]))));
        report['wide ' + key] = { cut: cutGaps.map(v => Math.ceil(v * 1e3) / 1e3), scores: Math.ceil(Math.max(...scoreGaps) * 1e3) / 1e3 };
        if (process.env.CAKE_HANDLE_SIZES_REPORT) writeFileSync(process.env.CAKE_HANDLE_SIZES_REPORT, JSON.stringify(report) + '\n');
        const limit = Number(process.env.CAKE_HANDLE_SIZES_LIMIT ?? .02);
        expect(Math.max(...cutGaps), key + ' cut ' + JSON.stringify(report['wide ' + key])).toBeLessThan(limit);
        expect(Math.max(...scoreGaps), key + ' scores').toBeLessThan(limit);
    });
}

// Range sweep of 24 December 2026 (fixtures/dielines/sweeps): the construction's own sheet, cut and crease totals
// against the page's at every size read, on each stock read. The shared sweep test allows the cut one distance for
// all sizes; here it may differ only by what the browser's own measuring adds: Chrome reads an arc up to 0.014 %
// long (measured on the page with bare half circles), and the handles and hand holes are the drawing's long arcs.
// The rest is 0.08: N-flute 2000 x 2000 x 151 reads 1.428 from ours, its arcs' share being 1.357 (25 December 2026).
for (const set of range.sets as { stock?: string; rows: { input: number[]; pieces: number[][] }[] }[]) {
    it('11208301 range sweep on ' + (set.stock ?? 'white-350g') + ': ' + set.rows.length + ' sizes within the browser\'s arc error', () => {
        for (const row of set.rows) {
            const [L, W, H, t] = row.input, [w, h, cut, crease] = row.pieces[0], size = row.input.join(' x ');
            const params = { style: 'cake-handle', length: L, width: W, depth: H, thickness: t, unit: 'mm', construction: 'folding',
                ...(set.stock ? { measuredEditorStock: set.stock } : {}) } as BoxParams;
            const local = cakeHandleDrawing(L, W, H, cakeHandle11208301Board(params));
            const lines = local.cut.flatMap(path => svgPathToPolylines(path, { precise: true, arcSegments: 384 }));
            const points = lines.flatMap(line => line.pts);
            const span = (pick: (p: { x: number; y: number }) => number) => Math.max(...points.map(pick)) - Math.min(...points.map(pick));
            const cutLength = lines.reduce((sum, { pts }) => sum + pts.reduce((part, p, i) => part + Math.hypot(p.x - pts[(i + 1) % pts.length].x, p.y - pts[(i + 1) % pts.length].y), 0), 0);
            const creaseLength = local.scores.reduce((sum, [x, y, u, v]) => sum + Math.hypot(u - x, v - y), 0);
            const rules = cakeHandleRules(L, W);
            expect(Math.abs(span(p => p.x) - w), size + ' sheet width').toBeLessThanOrEqual(.02);
            expect(Math.abs(span(p => p.y) - h), size + ' sheet height').toBeLessThanOrEqual(.02);
            expect(Math.abs(creaseLength - crease), size + ' creases').toBeLessThanOrEqual(.06);
            expect(Math.abs(cutLength - cut), size + ' cut ' + cutLength.toFixed(2) + ' for ' + cut).toBeLessThanOrEqual(.08 + 1.6e-4 * 2 * Math.PI * (rules.arch + rules.grip));
        }
    });
}
