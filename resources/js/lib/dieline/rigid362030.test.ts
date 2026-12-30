import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import type { BoxParams } from '../../types/design';
import { extractPart, flapGroups, generateDieline, validateParams } from './index';
import { bounds } from './geometry';
import { svgPathToPolylines } from './svgPath';
import { dielineToSvg } from '../export/svg';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { buildAssembly } from '../three/assembly';
import { thicknessRange } from '../three/materials';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { useEditorStore } from '../../store/useEditorStore';

const preset: BoxParams = {
    style: 'rigid-double-door-open', construction: 'rigid', unit: 'mm',
    length: 200, width: 200, depth: 50, thickness: 2,
    rigid: { boardThickness: 2, turnIn: 15 }, rigidCoreProfile: 362030, doubleDoorGiftSizeMode: 'manufacture',
};

// Extents measured from the cut entities in the supplied 204 × 204 × 52 mm DXF.
const sheets = [
    [58, 210], [106, 536], [184.25, 557.8],
    [58, 210], [106, 536], [184.25, 557.8],
    [308, 308], [365.9, 365.9],
];

describe('Double Door Open Gift Box 362030', () => {
    it('matches wrap extents measured at 204 × 304 × 102 mm manufacture size', () => {
        const result = generateDieline({ ...preset, width: 300, depth: 100 });
        for (const [index, width, height] of [[2, 234.25, 862.8], [5, 234.25, 862.8], [7, 473.9, 573.9]]) {
            const extent = bounds([result.panels[index].polygon]);
            expect(extent.width).toBeCloseTo(width, 2);
            expect(extent.height).toBeCloseTo(height, 2);
        }
        const left = extractPart(result, 'left-wrap');
        const points = svgPathToPolylines(left.cutPath, { precise: true }).flatMap(line => line.pts);
        const edge = bounds([points]).maxX;
        // The outside edge has a 4 mm slot opening centred on the 335.6 mm fold.
        for (const y of [333.6, 337.6]) {
            expect(points.some(p => Math.abs(p.x - edge) < .02 && Math.abs(p.y - y) < .02)).toBe(true);
        }
    });

    it('applies length, width and height to their measured board spans', () => {
        const base = generateDieline(preset);
        const parts = [0, 1, 6];
        const cases = [
            [{ length: 240 }, [[0, 0], [20, 0], [40, 0]]],
            [{ width: 160 }, [[0, -40], [0, -80], [0, -40]]],
            [{ depth: 70 }, [[20, 0], [0, 40], [40, 40]]],
        ] as const;
        for (const [size, expected] of cases) {
            const updated = generateDieline({ ...preset, ...size });
            parts.forEach((part, i) => {
                const before = bounds([base.panels[part].polygon]);
                const after = bounds([updated.panels[part].polygon]);
                expect(after.width - before.width).toBeCloseTo(expected[i][0], 2);
                expect(after.height - before.height).toBeCloseTo(expected[i][1], 2);
            });
        }
    });

    it('keeps each reference sheet and its cut extent', () => {
        const result = generateDieline(preset);
        expect(result.parts).toHaveLength(8);
        expect(result.sheetLabels).toHaveLength(8);
        expect(flapGroups(preset)).toEqual([]);
        result.panels.forEach((panel, i) => {
            const b = bounds([panel.polygon]);
            expect(b.width).toBeCloseTo(sheets[i][0], 2);
            expect(b.height).toBeCloseTo(sheets[i][1], 2);
        });
    });

    it.each([
        { length: 250.25 }, { width: 96 }, { depth: 58.5 },
        { length: 160.5, width: 104.25, depth: 46.5 },
    ])('regenerates a finite, different cut path for %j', size => {
        const params = { ...preset, ...size };
        expect(validateParams(params)).toEqual([]);
        const result = generateDieline(params);
        expect(result.cutPath).not.toBe(generateDieline(preset).cutPath);
        expect(result.cutPath).not.toMatch(/NaN|Infinity/);
        expect(result.panels).toHaveLength(8);
    });

    it('updates thickness and restores the original geometry when reset', () => {
        const baseline = generateDieline(preset);
        expect(thicknessRange(preset, 'wrap-paper')).toEqual({ min: 0.5, max: 3, fixed: false });
        for (const thickness of [0.5, 3]) {
            const result = generateDieline({ ...preset, thickness, rigid: { boardThickness: thickness, turnIn: 15 } });
            expect(result.cutPath).not.toBe(baseline.cutPath);
        }
        expect(generateDieline(JSON.parse(JSON.stringify(preset))).cutPath).toBe(baseline.cutPath);
    });

    it('exports each named part to SVG, DXF and a true-size PDF', async () => {
        const result = generateDieline(preset);
        const parts = result.parts!.map(name => ({ name, result: extractPart(result, name), artwork: null }));
        for (const { result: sheet } of parts) {
            expect(dielineToSvg(sheet)).toContain('<path');
            const dxf = dielineToDxf(sheet);
            expect(dxf).toContain('$INSUNITS\n70\n4');
            expect(dxf).toContain('\n8\nCUT\n');
            if (sheet.creasePaths.length) expect(dxf).toContain('\n8\nFOLD\n');
            if (sheet.bleedPath) expect(dxf).toContain('\n8\nBLEED\n');
        }
        const pdf = await PDFDocument.load(await buildPrintPdf(parts, { title: '362030', params: preset }));
        expect(pdf.getPageCount()).toBe(8);
        pdf.getPages().forEach((page, i) => {
            expect(page.getTrimBox().width).toBeCloseTo(sheets[i][0] * 72 / 25.4, 1);
            expect(page.getTrimBox().height).toBeCloseTo(sheets[i][1] * 72 / 25.4, 1);
        });
    }, 60000);

    it('uses the selected size mode for the arrows without moving the cut', () => {
        const result = generateDieline(preset);
        expect(pickBasicDimensions(result, 'outside', preset).map(dim => dim.valueMm)).toEqual([204, 204, 52]);
        const inside = { ...preset, doubleDoorGiftSizeMode: 'inside' as const };
        expect(pickBasicDimensions(result, 'inside', inside).map(dim => dim.valueMm)).toEqual([200, 200, 50]);
        expect(generateDieline(inside).cutPath).toBe(result.cutPath);
    });

    it('restores model identity, custom dimensions, board and face colors through editor loadDesign', () => {
        const store = useEditorStore.getState();
        const params: BoxParams = { ...preset, length: 180.5, thickness: 2.5,
            doubleDoorGiftSizeMode: 'inside', rigid: { turnIn: 15, boardThickness: 2.5 } };
        const saved = JSON.parse(JSON.stringify({
            source: { kind: 'parametric', params }, material: 'wrap-paper',
            inside: [], outside: [], faceColors: { 'interior-board': '#eeeeee' },
        }));
        try {
            store.loadDesign(saved);
            const design = useEditorStore.getState().design;
            expect(design.source).toEqual(saved.source);
            expect(design.faceColors).toEqual(saved.faceColors);
            expect(design.material).toBe('wrap-paper');
            if (design.source.kind !== 'parametric') throw new Error('Expected parametric design');
            expect(generateDieline(design.source.params).cutPath).toBe(generateDieline(params).cutPath);
        } finally {
            store.loadDesign(store.design, store.designMeta);
        }
    });

    it('keeps the tray fixed and translates the pre-folded doors', () => {
        const result = generateDieline(preset);
        const [open, mid, closed] = [0, 0.5, 1].map(p => buildAssembly(preset.style, result, p, 2));
        expect(open[0].position).toEqual(closed[0].position);
        for (const side of ['left', 'right']) {
            const [a, b, c] = [open, mid, closed].map(pieces => pieces.find(piece => piece.key === `sliding-door-${side}`)!);
            expect(a.position[0]).not.toBe(c.position[0]);
            expect(b.position[0]).toBeCloseTo((a.position[0] + c.position[0]) / 2);
            expect(a.position.slice(1)).toEqual(c.position.slice(1));
            expect(a.result.panels.map(p => p.foldAngle)).toEqual(c.result.panels.map(p => p.foldAngle));
        }
    });
});
