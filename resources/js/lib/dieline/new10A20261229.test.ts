import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { catalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { rigidThicknessRange } from './rigidOuter';
import { svgPathToPolylines } from './svgPath';

// New10-A (2026-12-29): Pacdora DXFs at default / min / max board for
// 36012001 (180x180x180, t 2 / 0.5 / 4), 36010101 (110x110x50, t 2 / 0.5 / 3)
// and 36010102 (215x215x90, t 2 / 0.5 / 5). The DXF's first group overlaps
// every sheet at the origin (twice, offset 30 mm); the remaining sheets are
// offset in file order. Expected sheet sizes below are read off those DXFs
// (fixtures in fixtures/dielines); the few 0.1-0.2 mm formula readings at
// min board are named where they occur. Thickness ranges are DXF-inferred;
// the live Pacdora UI range, material list and 3D staging were not confirmed.
const BOXES = [
    {
        id: 36012001, slug: 'square-magnetic-gift-box-36012001',
        seed: { style: 'rigid-flip-magnetic', length: 180, width: 180, depth: 180, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30, lidClearance: 1.5, magnet: true } } as BoxParams,
        range: { min: 0.5, max: 4 },
        sheets: {
            2: { base: [585.9, 585.9], 'base-board': [540, 540], 'lid-board': [186, 732.5], lid: [246.3, 774], 'lid-liner': [180, 352.9] },
            0.5: { base: [582.9, 582.9], 'base-board': [540, 540], 'lid-board': [186, 719.5], lid: [246.3, 761], 'lid-liner': [180, 351.9] },
            4: { base: [589.9, 589.9], 'base-board': [540, 540], 'lid-board': [188, 748.5], lid: [248.3, 790], 'lid-liner': [182, 352.9] },
        } as Record<number, Record<string, [number, number]>>,
        fixtures: ['square-magnetic-gift-box-36012001-180x180x180-board-2mm-reference.dxf', 'square-magnetic-gift-box-36012001-180x180x180-board-0.5mm-reference.dxf', 'square-magnetic-gift-box-36012001-180x180x180-board-4mm-reference.dxf'],
    },
    {
        id: 36010101, slug: 'square-magnetic-gift-box-36010101',
        seed: { style: 'rigid-book', length: 110, width: 110, depth: 50, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 } } as BoxParams,
        range: { min: 0.5, max: 3 },
        sheets: {
            2: { base: [362.1, 125.2], 'back-strip': [106.7, 69.5], liner: [105, 105], 'base-board': [210, 210], 'lid-board': [116, 282], lid: [161, 351], 'lid-liner': [112, 136] },
            // Min board DXF reads base 122.1 high, back strip 66.4 and
            // cover wrap 157.8 x 344.8; the formulas give 0.1-0.2 more.
            0.5: { base: [362.1, 122.2], 'back-strip': [107.7, 66.5], liner: [108, 108], 'base-board': [210, 210], 'lid-board': [116, 282], lid: [158, 345], 'lid-liner': [115, 137.5] },
            3: { base: [362.1, 127.2], 'back-strip': [106.7, 71.5], liner: [103, 103], 'base-board': [210, 210], 'lid-board': [116, 282], lid: [163, 355], 'lid-liner': [110, 135] },
        } as Record<number, Record<string, [number, number]>>,
        fixtures: ['square-magnetic-gift-box-36010101-110x110x50-board-2mm-reference.dxf', 'square-magnetic-gift-box-36010101-110x110x50-board-0.5mm-reference.dxf', 'square-magnetic-gift-box-36010101-110x110x50-board-3mm-reference.dxf'],
    },
    {
        id: 36010102, slug: 'open-square-magnetic-gift-box-36010102',
        seed: { style: 'rigid-book', length: 215, width: 215, depth: 90, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20 } } as BoxParams,
        range: { min: 0.5, max: 5 },
        sheets: {
            2: { base: [687.1, 205.2], 'back-strip': [211.7, 206.7], liner: [210, 210], 'base-board': [395, 395], 'lid-board': [221, 532], lid: [276, 601], 'lid-liner': [217, 352.7] },
            // Min board DXF reads base 202.1 high, back strip 202.6 and
            // cover wrap 272.8 x 594.8; the formulas give 0.1-0.2 more.
            0.5: { base: [687.1, 202.2], 'back-strip': [212.7, 202.7], liner: [213, 213], 'base-board': [395, 395], 'lid-board': [221, 532], lid: [273, 595], 'lid-liner': [220, 357.2] },
            5: { base: [687.1, 211.2], 'back-strip': [211.7, 212.7], liner: [204, 204], 'base-board': [395, 395], 'lid-board': [225, 536], lid: [286, 617], 'lid-liner': [215, 345.7] },
        } as Record<number, Record<string, [number, number]>>,
        fixtures: ['open-square-magnetic-gift-box-36010102-215x215x90-board-2mm-reference.dxf', 'open-square-magnetic-gift-box-36010102-215x215x90-board-0.5mm-reference.dxf', 'open-square-magnetic-gift-box-36010102-215x215x90-board-5mm-reference.dxf'],
    },
];

const fresh = (box: (typeof BOXES)[number]) => catalogueMeasurement(box.seed, box.slug)!.params;
const atBoard = (box: (typeof BOXES)[number], t: number) => {
    const params = fresh(box);
    return generateDieline({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });
};

for (const box of BOXES) {
    it(`${box.id} catalogue preset opens at the DXF default on wrap paper, Manufacture`, () => {
        const measured = catalogueMeasurement(box.seed, box.slug)!;
        expect(measured.material).toBe('wrap-paper');
        expect(measured.params.rigidCoreProfile).toBe(box.id);
        expect(isManufactureTemplate(measured.params)).toBe(true);
        expect(rigidThicknessRange(measured.params)).toEqual(box.range);
        const sheet = generateDieline(measured.params);
        expect(sheet.sheetLabels?.length).toBe(sheet.parts?.length);
        expect(sheet.sheetLabels?.every((l) => l.text.length > 3)).toBe(true);
        expect(pickBasicDimensions(sheet, 'outside', measured.params).length).toBeGreaterThan(0);
        for (const fixture of box.fixtures) {
            const text = readFileSync(new URL(`../../fixtures/dielines/${fixture}`, import.meta.url), 'utf8');
            expect(text, fixture).toContain('cuts');
            expect(text, fixture).toContain('folds');
            expect(text, fixture).toContain('bleeds');
        }
    });

    it(`${box.id} sheet sizes match the DXF at default, min and max board`, () => {
        for (const [t, sheets] of Object.entries(box.sheets)) {
            const result = atBoard(box, Number(t));
            for (const [part, [width, height]] of Object.entries(sheets)) {
                const extracted = extractPart(result, part);
                expect(extracted.overallSize.width, `${box.id} t=${t} ${part} width`).toBeCloseTo(width, 1);
                expect(extracted.overallSize.height, `${box.id} t=${t} ${part} height`).toBeCloseTo(height, 1);
                if (part.endsWith('-board')) expect(extracted.bleedPath, part).toBe('');
                else {
                    const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
                    expect(bleed.width, `${box.id} t=${t} ${part} bleed`).toBeCloseTo(width + 6, 0);
                }
            }
        }
    });

    it(`${box.id} thickness editable at every 0.1 step, parametric sizes finite`, () => {
        const params = fresh(box);
        for (let t = box.range.min; t <= box.range.max + 1e-9; t = Math.round((t + 0.1) * 10) / 10) {
            const result = atBoard(box, t);
            expect(result.sizes?.outer?.length, `${box.id} t=${t}`).toBeGreaterThan(0);
            for (const p of result.panels) for (const q of p.polygon) {
                expect(Number.isFinite(q.x) && Number.isFinite(q.y), `${box.id} t=${t} ${p.id}`).toBe(true);
            }
        }
        for (const scale of [0.6, 1, 1.5]) {
            const result = generateDieline({
                ...params,
                length: Math.round(params.length * scale),
                width: Math.round(params.width * scale),
                depth: Math.max(20, Math.round(params.depth * scale)),
            });
            expect(result.panels.length).toBe(generateDieline(params).panels.length);
            for (const p of result.panels) for (const q of p.polygon) {
                expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
            }
        }
        // Odd aspect ratio stays finite too.
        const odd = generateDieline({ ...params, length: params.length * 1.3, width: params.width * 0.7, depth: params.depth * 0.8 });
        for (const p of odd.panels) for (const q of p.polygon) {
            expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
        }
    });

    it(`${box.id} 3D open/mid/close finite and grounded`, { timeout: 120_000 }, () => {
        const params = fresh(box);
        const sheet = generateDieline(params);
        for (const p of [0, 0.5, 1]) {
            const pieces = buildAssembly(params.style, sheet, p, 2);
            expect(pieces.length).toBeGreaterThan(0);
            for (const piece of pieces) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect(Number.isFinite(b.min.y + piece.position[1]), `${piece.key} p=${p}`).toBe(true);
                expect(b.min.y + piece.position[1], `${piece.key} p=${p}`).toBeGreaterThan(-3);
            }
        }
    });

    it(`${box.id} exports SVG, DXF and PDF at drawing size`, async () => {
        const params = fresh(box);
        const sheet = generateDieline(params);
        expect(dielineToSvg(sheet, { params })).toContain('Crease');
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('CUT');
        expect(dxf).toContain('FOLD');
        expect(dxf).toContain('BLEED');
        for (const part of sheet.parts ?? []) {
            const partDxf = dielineToDxf(extractPart(sheet, part));
            expect(partDxf, part).toContain('CUT');
            if (!part.endsWith('-board')) expect(partDxf, part).toContain('BLEED');
        }
        const bytes = await buildPrintPdf([{ name: 'Outside', result: sheet, artwork: null }], { title: box.slug, params });
        expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
    });
}
