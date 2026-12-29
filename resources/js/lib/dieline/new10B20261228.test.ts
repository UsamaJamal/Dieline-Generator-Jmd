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
import { flapFields } from './flaps';
import { flapSpec } from './flapSpecs';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { rigidThicknessRange } from './rigidOuter';
import { svgPathToPolylines } from './svgPath';

// New10-B (2026-12-28, re-read block by block 2026-12-29): Pacdora DXFs
// at default / min / max board for 36201104 (240x166x80, t 2 / 0.5 / 5),
// 36018003 (100x100x30, t 2 / 0.5 / 3) and 36101101 (200x200x100,
// t 2 / 0.5 / 4). Each DXF carries one named BLOCK per sheet; the
// expected [width, height, cut length, crease length] below are read
// off those blocks (fixtures in fixtures/dielines). Sheet sizes and
// bleed (+6) match exactly at every measured board. Known detail
// differences, kept out of the matching rows by the tolerances in the
// sheet test: the 36201104 drawer wrap corner wedges (cut +2.5/+2.5/
// +7.7, crease -1.8/-2.6/-6.6 at t 0.5/2/5) and the 36101101 tray
// wrap ear corners at t 0.5 (cut +5.8); every other sheet's cut and
// crease totals are within 1.2 of the DXF. Thickness ranges are
// DXF-inferred; the live Pacdora UI range, material list, placement,
// dimension lines and 3D staging were not confirmed.
const BOXES = [
    {
        id: 36201104, slug: 'drawer-gift-box-36201104',
        seed: { style: 'rigid-drawer', length: 240, width: 166, depth: 80, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, lidClearance: 1.5 } } as BoxParams,
        range: { min: 0.5, max: 5 },
        sheets: {
            2: { drawer: [572.3, 498.3, 2225.0, 3613.0], sleeve: [351.4, 539.8, 1958.39, 2527.8], liner: [235, 161, 792, 0], 'drawer-board': [400, 326, 1966.27, 812], 'sleeve-board': [349, 516, 2062, 729] },
            0.5: { drawer: [572.3, 498.3, 2227.98, 3634.2], sleeve: [345.4, 526.8, 1925.86, 2485.8], liner: [238, 164, 804, 0], 'drawer-board': [400, 326, 1990.27, 812], 'sleeve-board': [344.5, 504, 2002, 724.5] },
            5: { drawer: [572.3, 498.3, 2211.91, 3571.0], sleeve: [363.4, 564.8, 2018.84, 2611.8], liner: [229, 155, 768, 0], 'drawer-board': [400, 326, 1966.27, 812], 'sleeve-board': [358, 540, 2182, 738] },
        } as Record<number, Record<string, [number, number, number, number]>>,
        fixtures: ['drawer-gift-box-36201104-240x166x80-board-2mm-reference.dxf', 'drawer-gift-box-36201104-240x166x80-board-0.5mm-reference.dxf', 'drawer-gift-box-36201104-240x166x80-board-5mm-reference.dxf'],
    },
    {
        id: 36018003, slug: 'jewelry-luxury-gift-box-36018003',
        seed: { style: 'rigid-vslot-frame', length: 100, width: 100, depth: 30, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 } } as BoxParams,
        range: { min: 0.5, max: 3 },
        sheets: {
            2: { base: [196.3, 196.3, 902.92, 1373.6], lid: [226.3, 226.3, 1022.92, 1433.6], 'base-board': [160, 160, 812.85, 400], 'lid-board': [190, 190, 1035.28, 400], 'sleeve-a-board': [189.8, 38, 471.6, 22], 'sleeve-a': [219.6, 59.5, 587.33, 493.2], 'sleeve-b-board': [189.8, 38, 463.6, 22], 'sleeve-b': [189.3, 59.5, 536.38, 416.6] },
            0.5: { base: [193.3, 193.3, 887.44, 1385.6], lid: [223.3, 223.3, 1007.44, 1445.6], 'base-board': [160, 160, 836.85, 400], 'lid-board': [190, 190, 1059.28, 400], 'sleeve-a-board': [195.8, 39.5, 474.6, 35.5], 'sleeve-a': [225.6, 59.5, 599.12, 509.7], 'sleeve-b-board': [195.8, 39.5, 472.6, 35.5], 'sleeve-b': [195.3, 59.5, 548.17, 430.1] },
            3: { base: [198.3, 198.3, 912.08, 1361.6], lid: [228.3, 228.3, 1032.08, 1421.6], 'base-board': [160, 160, 812.85, 400], 'lid-board': [190, 190, 1035.28, 400], 'sleeve-a-board': [185.8, 37, 465.6, 21], 'sleeve-a': [215.6, 58.5, 575.47, 482.2], 'sleeve-b-board': [185.8, 37, 453.6, 21], 'sleeve-b': [185.3, 58.5, 524.52, 407.6] },
        } as Record<number, Record<string, [number, number, number, number]>>,
        fixtures: ['jewelry-luxury-gift-box-36018003-100x100x30-board-2mm-reference.dxf', 'jewelry-luxury-gift-box-36018003-100x100x30-board-0.5mm-reference.dxf', 'jewelry-luxury-gift-box-36018003-100x100x30-board-3mm-reference.dxf'],
    },
    {
        id: 36101101, slug: 'flip-top-square-magnetic-box',
        seed: { style: 'rigid-flip-magnetic', length: 200, width: 200, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30.3, lidDepth: 102.5, lidClearance: 1.5, magnet: true } } as BoxParams,
        range: { min: 0.5, max: 4 },
        sheets: {
            2: { base: [611.8, 611.8, 2570.83, 3664.55], liner: [195, 195, 780, 0], 'base-board': [400, 400, 2392.21, 800], 'lid-board': [206, 619, 1686, 594], lid: [270.6, 683.6, 1823.97, 4126.2], 'lid-liner': [190.6, 330.3, 1041.8, 381.24] },
            0.5: { base: [611.8, 611.8, 2574.55, 3685.35], liner: [198, 198, 792, 0], 'base-board': [400, 400, 2416.21, 800], 'lid-board': [206, 608.5, 1638, 612], lid: [267.6, 670.1, 1788.48, 4069.2], 'lid-liner': [190.6, 325.8, 1032.8, 381.24] },
            4: { base: [611.8, 611.8, 2562.52, 3636.55], liner: [191, 191, 764, 0], 'base-board': [400, 400, 2392.21, 800], 'lid-board': [206, 633, 1714, 594], lid: [274.6, 701.6, 1871.28, 4202.2], 'lid-liner': [190.6, 336.3, 1053.8, 381.24] },
        } as Record<number, Record<string, [number, number, number, number]>>,
        fixtures: ['flip-top-square-magnetic-box-36101101-200x200x100-board-2mm-reference.dxf', 'flip-top-square-magnetic-box-36101101-200x200x100-board-0.5mm-reference.dxf', 'flip-top-square-magnetic-box-36101101-200x200x100-board-4mm-reference.dxf'],
    },
];

const fresh = (box: (typeof BOXES)[number]) => catalogueMeasurement(box.seed, box.slug)!.params;
const atBoard = (box: (typeof BOXES)[number], t: number) => {
    const params = fresh(box);
    // The flip flap follows the board (102.5 at t=2); a saved lidDepth
    // would freeze it, so drop it away from the default like the DXF does.
    const rigid = { ...params.rigid!, boardThickness: t, ...(box.id === 36101101 && t !== 2 ? { lidDepth: undefined } : {}) };
    return generateDieline({ ...params, thickness: t, rigid });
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

    it(`${box.id} sheet sizes, bleed and cut/crease totals match the DXF at default, min and max board`, () => {
        const pathLen = (paths: string[]) => paths.flatMap((d) => svgPathToPolylines(d, { precise: true }))
            .reduce((sum, pl) => sum + pl.pts.reduce((a, q, i) => i ? a + Math.hypot(q.x - pl.pts[i - 1].x, q.y - pl.pts[i - 1].y) : a, 0)
                + (pl.closed && pl.pts.length > 1 ? Math.hypot(pl.pts[0].x - pl.pts[pl.pts.length - 1].x, pl.pts[0].y - pl.pts[pl.pts.length - 1].y) : 0), 0);
        for (const [t, sheets] of Object.entries(box.sheets)) {
            const result = atBoard(box, Number(t));
            for (const [part, [width, height, cut, crease]] of Object.entries(sheets)) {
                const extracted = extractPart(result, part);
                expect(Math.abs(extracted.overallSize.width - width), `${box.id} t=${t} ${part} width`).toBeLessThan(0.06);
                expect(Math.abs(extracted.overallSize.height - height), `${box.id} t=${t} ${part} height`).toBeLessThan(0.06);
                // Known corner-detail differences (see header): drawer wrap
                // wedges and the flip tray ears at the thinnest board.
                const cutTol = part === 'drawer' ? 8 : box.id === 36101101 && part === 'base' ? 6 : 1.5;
                const creaseTol = part === 'drawer' ? 7 : 1.5;
                expect(Math.abs(pathLen([extracted.cutPath]) - cut), `${box.id} t=${t} ${part} cut length`).toBeLessThan(cutTol);
                expect(Math.abs(pathLen(extracted.creasePaths) - crease), `${box.id} t=${t} ${part} crease length`).toBeLessThan(creaseTol);
                if (part.endsWith('-board')) expect(extracted.bleedPath, part).toBe('');
                else {
                    const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
                    expect(Math.abs(bleed.width - (width + 6)), `${box.id} t=${t} ${part} bleed width`).toBeLessThan(0.6);
                    expect(Math.abs(bleed.height - (height + 6)), `${box.id} t=${t} ${part} bleed height`).toBeLessThan(0.6);
                }
            }
        }
    });

    it(`${box.id} thickness editable across the range, parametric sizes finite`, () => {
        const params = fresh(box);
        for (const t of [box.range.min, 1, 1.5, 2, 2.5, box.range.max]) {
            const result = atBoard(box, t);
            expect(result.sizes?.outer?.length).toBeGreaterThan(0);
            for (const p of result.panels) for (const q of p.polygon) {
                expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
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

it('36018003 flap Details fields carry the DXF turn-ins and change geometry', () => {
    const box = BOXES[1];
    const params = fresh(box);
    const fields = flapFields(params);
    expect(fields.vslotTurnIn.value).toBe(15);
    expect(fields.vslotFrameTurnIn.value).toBe(19);
    expect(fields.vslotEndFlap.value).toBe(15);
    expect(fields.bleed.value).toBe(3);
    const flapped = generateDieline({ ...params, flapSizes: { standard: true, vslotTurnIn: 20 } });
    expect(extractPart(flapped, 'lid').overallSize.width).toBeCloseTo(226.3 + 10, 1);
});

it('36201104 and 36101101 have no flap Details spec locally (Pacdora presence not captured)', () => {
    expect(flapSpec(fresh(BOXES[0]))).toBeUndefined();
    expect(flapSpec(fresh(BOXES[2]))).toBeUndefined();
    expect(flapSpec(fresh(BOXES[1]))).toBeDefined();
});
