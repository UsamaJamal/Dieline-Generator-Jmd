import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { materialGroupsFor, thicknessRange, withMaterialBoard } from '../three/materials';
import { boxStock } from '../three/boxStock';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { rigidThicknessRange } from './rigidOuter';
import { svgPathToPolylines } from './svgPath';

// New10-D: Pacdora DXFs downloaded 2026-12-28 (sess-4090179603).
// 360120 shoulder/neck 304.3x204.3x102.15 at board 2 / 0.5 / 5;
// 128091 gift tray drawer 120x60x160 at white t=0.5 (default and max)
// and t=0.2 (min); the third 128091 download duplicated the 0.5 sheet.
// Expected sheet sizes are read off those DXFs (fixtures in
// fixtures/dielines), origin copy only: each DXF also holds a second
// copy offset (+30, +60) for 128091 and stacked at x+30 for 360120,
// which an earlier reading added into the tray and neck-wrap sizes.
// Live Pacdora material lists (beyond 360120 rigid wrap-only and
// 128091 white), intermediate thicknesses, size sweeps, flap Details
// and 3D staging were NOT read live and are not claimed.
const SHOULDER = {
    slug: 'shoulder-neck-box-360120',
    seed: { style: 'rigid-shoulder', length: 304.3, width: 204.3, depth: 102.15, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30 } } as BoxParams,
    sheets: {
        2: { 'base-board': [508.6, 408.6], base: [574.4, 474.4], 'sleeve-a-board': [310.3, 625.25], 'sleeve-a': [370.6, 666.75], liner: [304.3, 299.2] },
        0.5: { 'base-board': [508.6, 408.6], base: [571.4, 471.4], 'sleeve-a-board': [310.3, 612.25], 'sleeve-a': [370.6, 653.75], liner: [304.3, 298.2] },
        5: { 'base-board': [508.6, 408.6], base: [580.4, 480.4], 'sleeve-a-board': [314.3, 647.4], 'sleeve-a': [374.6, 688.9], liner: [308.3, 299.2] },
    } as Record<number, Record<string, [number, number]>>,
    fixtures: [
        'shoulder-neck-box-360120-304.3x204.3x102.15-board-2mm-reference.dxf',
        'shoulder-neck-box-360120-304.3x204.3x102.15-board-0.5mm-reference.dxf',
        'shoulder-neck-box-360120-304.3x204.3x102.15-board-5mm-reference.dxf',
    ],
};
const TRAY = {
    slug: 'gift-tray-drawer-box-128091',
    seed: { style: 'gift-drawer-insert', length: 120, width: 60, depth: 160, thickness: 0.5, unit: 'mm', construction: 'folding' } as BoxParams,
    sheets: {
        0.5: { drawer: [309, 375.5], sleeve: [161, 398.07] },
        0.2: { drawer: [309.6, 375.5], sleeve: [160.4, 397.88] },
    } as Record<number, Record<string, [number, number]>>,
    fixtures: [
        'gift-tray-drawer-box-128091-120x60x160-white-0.5mm-reference.dxf',
        'gift-tray-drawer-box-128091-120x60x160-white-0.2mm-reference.dxf',
    ],
};

const freshShoulder = () => catalogueMeasurement(SHOULDER.seed, SHOULDER.slug)!.params;
const freshTray = () => catalogueMeasurement(TRAY.seed, TRAY.slug)!.params;
const finite = (params: BoxParams) => {
    const result = generateDieline(params);
    expect(result.panels.length).toBeGreaterThan(0);
    for (const p of result.panels) for (const q of p.polygon) {
        expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
    }
    return result;
};

it('360120 catalogue preset opens at the DXF default on wrap paper, Manufacture, board 0.5-5', () => {
    const measured = catalogueMeasurement(SHOULDER.seed, SHOULDER.slug)!;
    expect(measured.material).toBe('wrap-paper');
    expect(measured.params.rigidCoreProfile).toBe(360120);
    expect(isManufactureTemplate(measured.params)).toBe(true);
    expect(rigidThicknessRange(measured.params)).toEqual({ min: 0.5, max: 5 });
    expect(thicknessRange(measured.params, 'wrap-paper')).toEqual({ min: 0.5, max: 5, fixed: false });
    const sheet = generateDieline(measured.params);
    expect(sheet.parts).toEqual(['base-board', 'base', 'sleeve-a-board', 'sleeve-a', 'liner']);
    expect(sheet.sheetLabels?.length).toBe(5);
    expect(sheet.sheetLabels?.every((l) => l.text.length > 3)).toBe(true);
    expect(pickBasicDimensions(sheet, 'outside', measured.params).length).toBeGreaterThan(0);
    const groups = materialGroupsFor(measured.params);
    expect(groups.flatMap((g) => g.items.map((i) => i.value))).toContain('wrap-paper');
    for (const fixture of SHOULDER.fixtures) {
        const text = readFileSync(new URL(`../../fixtures/dielines/${fixture}`, import.meta.url), 'utf8');
        expect(text, fixture).toContain('cuts');
        expect(text, fixture).toContain('folds');
        expect(text, fixture).toContain('bleeds');
    }
});

it('360120 sheet sizes match the DXF at default, min and max board; boards have no bleed', () => {
    const params = freshShoulder();
    for (const [t, sheets] of Object.entries(SHOULDER.sheets)) {
        const result = generateDieline({ ...params, thickness: Number(t), rigid: { ...params.rigid!, boardThickness: Number(t) } });
        for (const [part, [width, height]] of Object.entries(sheets)) {
            const extracted = extractPart(result, part);
            expect(extracted.overallSize.width, `t=${t} ${part} width`).toBeCloseTo(width, 1);
            expect(extracted.overallSize.height, `t=${t} ${part} height`).toBeCloseTo(height, 1);
            if (part.endsWith('-board')) expect(extracted.bleedPath, part).toBe('');
            else {
                const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
                expect(bleed.width, `t=${t} ${part} bleed`).toBeCloseTo(width + 6, 0);
            }
        }
    }
});

it('360120 board editable at every 0.1 step 0.5-5, wrap grows 2 per mm, sizes parametric finite', { timeout: 120_000 }, () => {
    const params = freshShoulder();
    let lastWrap = 0;
    for (let i = 5; i <= 50; i++) {
        const t = i / 10;
        const result = finite({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });
        const wrap = extractPart(result, 'base').overallSize.width;
        expect(wrap).toBeCloseTo(570.4 + 2 * t, 1);
        expect(wrap).toBeGreaterThan(lastWrap);
        lastWrap = wrap;
        expect(extractPart(result, 'base-board').overallSize.width).toBeCloseTo(508.6, 1);
    }
    for (const scale of [0.6, 1, 1.5]) {
        finite({
            ...params,
            length: Math.round(params.length * scale),
            width: Math.round(params.width * scale),
            depth: Math.max(20, Math.round(params.depth * scale)),
        });
    }
    finite({ ...params, length: params.length * 1.3, width: params.width * 0.7, depth: params.depth * 0.8 });
});

it('360120 neck wrap panels and magnets match the DXF; tray board is a plain cross', () => {
    const sheet = generateDieline(freshShoulder());
    const neckWrap = sheet.panels.filter((q) => q.part === 'sleeve-a' && !q.id.includes('-turnin-'));
    const heights = neckWrap.map((q) => Math.max(...q.polygon.map((pt) => pt.y)) - Math.min(...q.polygon.map((pt) => pt.y)));
    expect(heights.map((h) => Math.round(h * 100) / 100)).toEqual([69.3, 210.1, 107.95, 210.1, 69.3]);
    expect(sheet.panels.some((q) => q.id.includes('-corner-'))).toBe(false);
    // Pacdora has the magnets in the front wall; on the neck their half rounds are cut without the line across (knife data 2026-12-30).
    const front = sheet.panels.find((q) => q.id === 'base-board-front')!;
    expect(front.holes?.length).toBe(2);
    const neckBoard = sheet.panels.find((q) => q.id === 'sleeve-a-board-end')!;
    expect(neckBoard.slits?.length).toBeGreaterThan(10);
    const pieces = buildAssembly('rigid-shoulder', sheet, 1, 2);
    expect(pieces.map((q) => q.key)).toEqual(['base', 'liner', 'sleeve-a']);
});

it('128091 catalogue preset opens white 350g Manufacture, white custom 0.2-0.5', () => {
    const measured = catalogueMeasurement(TRAY.seed, TRAY.slug)!;
    expect(measured.material).toBe('white-350g');
    expect(measured.params.giftTrayDrawer128091).toBe(true);
    expect(isManufactureTemplate(measured.params)).toBe(true);
    expect(thicknessRange(measured.params, 'white-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    const sheet = generateDieline(measured.params);
    expect(sheet.parts).toEqual(['drawer', 'sleeve']);
    expect(sheet.sheetLabels).toBeUndefined(); // no names on the sheet
    expect(pickBasicDimensions(sheet, 'outside', measured.params).length).toBeGreaterThan(0);
    const values = materialGroupsFor(measured.params).flatMap((g) => g.items.map((i) => i.value));
    expect(values).toContain('white-350g');
    expect(values).toContain('white-custom');
    for (const fixture of TRAY.fixtures) {
        const text = readFileSync(new URL(`../../fixtures/dielines/${fixture}`, import.meta.url), 'utf8');
        expect(text, fixture).toContain('cuts');
        expect(text, fixture).toContain('folds');
        expect(text, fixture).toContain('bleeds');
    }
});

it('128091 sheet sizes match the DXF at white 0.5 and 0.2, bleed 3 on both pieces', () => {
    const params = freshTray();
    for (const [t, sheets] of Object.entries(TRAY.sheets)) {
        const result = generateDieline({ ...params, thickness: Number(t) });
        for (const [part, [width, height]] of Object.entries(sheets)) {
            const extracted = extractPart(result, part);
            expect(extracted.overallSize.width, `t=${t} ${part} width`).toBeCloseTo(width, 1);
            expect(extracted.overallSize.height, `t=${t} ${part} height`).toBeCloseTo(height, 1);
            const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
            expect(bleed.width, `t=${t} ${part} bleed`).toBeCloseTo(width + 6, 0);
        }
    }
});

it('128091 tray and sleeve panels match the DXF sequence at t=0.5', () => {
    const sheet = generateDieline(freshTray());
    const ids = sheet.panels.map((q) => q.id);
    for (const id of ['tray-base', 'tray-back', 'tray-front', 'tray-right', 'tray-lid', 'tray-lid-side', 'tray-lid-end',
        'tray-back-left-ear', 'tray-back-right-ear', 'tray-front-left-ear', 'tray-front-right-ear',
        'tray-right-lock', 'tray-lid-lock', 'sleeve-side-2', 'sleeve-face-2', 'sleeve-side', 'sleeve-face',
        'sleeve-end', 'sleeve-tab-1', 'sleeve-tab-2']) expect(ids, id).toContain(id);
    const base = sheet.panels.find((q) => q.id === 'tray-base')!;
    expect(base.holes).toBeUndefined();
    expect(base.creases?.length).toBe(4);
    // The window's four cuts, from its corners to the middle.
    expect(base.slits?.length).toBe(4);
    const sleeve = extractPart(sheet, 'sleeve');
    expect(sleeve.overallSize.width).toBeCloseTo(161, 1);
    expect(sleeve.overallSize.height).toBeCloseTo(398.07, 1);
});

it('128091 every white grade and custom step finite; other categories generate finite (not Pacdora-read)', { timeout: 120_000 }, () => {
    const params = freshTray();
    // White grades by caliper and white custom at every 0.1 step in range.
    for (const t of [0.27, 0.35, 0.42, 0.5, 0.2, 0.3, 0.4]) {
        const result = finite({ ...params, thickness: t });
        expect(extractPart(result, 'sleeve').overallSize.width).toBeCloseTo(160 + 2 * t, 1);
        expect(extractPart(result, 'drawer').overallSize.height).toBeCloseTo(375.5, 1);
    }
    // Kraft/art/corrugated calipers the shared picker offers: geometry must
    // stay finite and thickness-responsive; Pacdora availability/greying
    // for this template was not read live.
    for (const t of [0.26, 0.33, 0.46, 0.2, 0.32, 0.8, 1, 1.2, 1.5, 3]) {
        finite({ ...params, thickness: t });
    }
    for (const scale of [0.6, 1, 1.5]) {
        finite({
            ...params,
            length: Math.round(params.length * scale),
            width: Math.max(20, Math.round(params.width * scale)),
            depth: Math.round(params.depth * scale),
        });
    }
    finite({ ...params, length: 156, width: 42, depth: 128 });
});

for (const [id, fresh, board] of [
    [360120, freshShoulder, 2],
    [128091, freshTray, 0.5],
] as const) {
    it(`${id} 3D open/mid/close finite and grounded`, { timeout: 120_000 }, () => {
        const params = fresh();
        const sheet = generateDieline(params);
        for (const p of [0, 0.5, 1]) {
            const pieces = buildAssembly(params.style, sheet, p, board);
            expect(pieces.length).toBeGreaterThan(0);
            for (const piece of pieces) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect(Number.isFinite(b.min.y + piece.position[1]), `${piece.key} p=${p}`).toBe(true);
                expect(b.min.y + piece.position[1], `${piece.key} p=${p}`).toBeGreaterThan(-5);
            }
        }
    });

    it(`${id} exports SVG, DXF and PDF at drawing size`, async () => {
        const params = fresh();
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
        const bytes = await buildPrintPdf([{ name: 'Outside', result: sheet, artwork: null }], { title: String(id), params });
        expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
    });
}

// --- 2026-12-29 lessons applied (156410/311030/188260/150040/112100) ---

it('360120/128091 overall labels keep Pacdora fractions per piece', () => {
    expect(formatSheetStatSize(SHOULDER.slug, { width: 574.4, height: 474.4 })).toBe('574.4 × 474.4');
    expect(formatSheetStatSize(SHOULDER.slug, { width: 370.6, height: 666.75 })).toBe('370.6 × 666.75');
    expect(formatSheetStatSize(SHOULDER.slug, { width: 508.6, height: 408.6 })).toBe('508.6 × 408.6');
    expect(formatSheetStatSize(TRAY.slug, { width: 161, height: 398.07 })).toBe('161 × 398.07');
    expect(formatSheetStatSize(TRAY.slug, { width: 309, height: 375.5 })).toBe('309 × 375.5');
    expect(formatSheetStatSize(TRAY.slug, { width: 160.4, height: 397.88 })).toBe('160.4 × 397.88');
});

it('128091 material list shows every category/grade, greyed visible, admin extras hidden', () => {
    const params = freshTray();
    const groups = materialGroupsFor(params);
    const items = groups.flatMap((g) => g.items);
    const values = items.map((i) => i.value);
    for (const v of ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
        'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
        'art-200g', 'art-350g', 'art-custom',
        'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
        'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) expect(values, v).toContain(v);
    const disabled = new Set(items.filter((i) => i.disabled).map((i) => i.value));
    // 0.5 mm is its largest board at all 79 sizes read on 30 December 2026: no flute fits.
    for (const v of ['kraft-120g', 'corrugated-n', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb']) expect(disabled.has(v), v).toBe(true);
    for (const v of ['white-350g', 'white-custom']) expect(disabled.has(v), v).toBe(false);
    // Admin-library grades Pacdora does not list must not show at all.
    expect(boxStock(params, 'kraft-200g')).toBe('none');
    expect(boxStock(params, 'art-157g')).toBe('none');
    expect(boxStock(params, 'transparent')).toBe('none');
});

it('128091 calipers and custom starts pinned on saved designs; stock reaches generator', () => {
    const saved = { ...freshTray(), flapSizes: { bleed: 3 } } as BoxParams;
    // Library caliper leak (9.9) must not cut a saved design.
    expect(catalogueCaliper(saved, 'white-350g', 9.9)).toBe(0.5);
    expect(catalogueCaliper(saved, 'white-210g', 9.9)).toBe(0.27);
    expect(catalogueCaliper(saved, 'kraft-350g', 9.9)).toBe(0.46);
    expect(catalogueCaliper(saved, 'art-350g', 9.9)).toBe(0.32);
    expect(catalogueCaliper(saved, 'corrugated-be', 4.5)).toBe(4);
    // Custom starts at the category default, not clamped from a thick board.
    expect(catalogueCaliper(saved, 'white-custom', 9.9)).toBe(0.5);
    expect(catalogueCaliper(saved, 'kraft-custom', 9.9)).toBe(0.5);
    expect(catalogueCaliper(saved, 'art-custom', 9.9)).toBe(0.2);
    expect(withMaterialBoard({ ...saved, thickness: 3 }, 'kraft-custom').thickness).toBe(0.5);
    expect(withMaterialBoard({ ...saved, thickness: 3 }, 'white-custom').thickness).toBe(0.5);
    expect(withMaterialBoard(saved, 'white-300g').thickness).toBe(0.42);
    // Stock always to the generator, saved designs included: bleed 3 paper / 5 corrugated.
    expect(drawingForMaterial(saved, 'corrugated-b').measuredEditorStock).toBe('corrugated-b');
    const paper = generateDieline(drawingForMaterial(saved, 'white-350g'));
    const corr = generateDieline({ ...drawingForMaterial(saved, 'corrugated-b'), thickness: 3 });
    const bleedW = (r: ReturnType<typeof generateDieline>) =>
        bounds(svgPathToPolylines(extractPart(r, 'sleeve').bleedPath, { precise: true }).map((p) => p.pts)).width;
    expect(bleedW(paper)).toBeCloseTo(161 + 6, 0);
    // Pacdora draws no board thicker than 0.5 mm here (knife reading of 2026-12-30 at 1.5 and 3 mm): 161 wide still.
    expect(bleedW(corr)).toBeCloseTo(161 + 10, 0);
});

it('360120 every piece at every 0.1 board step 0.5-5 (measured anchors exact, between interpolated)', { timeout: 120_000 }, () => {
    const params = freshShoulder();
    for (let i = 5; i <= 50; i++) {
        const t = i / 10;
        const result = finite({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });
        const size = (part: string) => extractPart(result, part).overallSize;
        expect(size('base-board').width, `t=${t}`).toBeCloseTo(508.6, 1);
        expect(size('base-board').height, `t=${t}`).toBeCloseTo(408.6, 1);
        expect(size('base').width, `t=${t}`).toBeCloseTo(570.4 + 2 * t, 1);
        expect(size('base').height, `t=${t}`).toBeCloseTo(470.4 + 2 * t, 1);
        expect(size('sleeve-a-board').width, `t=${t}`).toBeCloseTo(Math.max(310.3, 304.3 + 2 * t), 1);
        expect(size('sleeve-a').width, `t=${t}`).toBeCloseTo(Math.max(370.6, 364.6 + 2 * t), 1);
        expect(size('liner').width, `t=${t}`).toBeCloseTo(Math.max(304.3, 298.3 + 2 * t), 1);
        // Neck strip lengths grow with board, never shrink or jump back.
        expect(size('sleeve-a-board').height, `t=${t}`).toBeGreaterThanOrEqual(612.25);
        expect(size('sleeve-a').height, `t=${t}`).toBeGreaterThanOrEqual(653.75);
        expect(result.cutPath.length, `t=${t} cut`).toBeGreaterThan(0);
        expect(result.bleedPath.length, `t=${t} bleed`).toBeGreaterThan(0);
    }
});

it('128091 tray/sleeve at every 0.1 white-custom step 0.2-0.5 and every grade caliper', { timeout: 120_000 }, () => {
    const params = freshTray();
    for (const t of [0.2, 0.3, 0.4, 0.5, 0.27, 0.35, 0.42, 0.55, 0.26, 0.33, 0.46, 0.32]) {
        const result = finite({ ...params, thickness: t });
        expect(extractPart(result, 'sleeve').overallSize.width, `t=${t} sleeve w`).toBeCloseTo(160 + 2 * Math.min(0.5, t), 1);
        expect(extractPart(result, 'drawer').overallSize.height, `t=${t} tray h`).toBeCloseTo(375.5, 1);
        // The lock flaps' depth steps by 0.05, so the width is up to 0.12 off 310 - 2t (Pacdora: 309.12 at 0.42, 309.35 at 0.35).
        expect(Math.abs(extractPart(result, 'drawer').overallSize.width - (310 - 2 * Math.min(0.5, t))), `t=${t} tray w`).toBeLessThan(0.13);
        expect(result.cutPath.length, `t=${t} cut`).toBeGreaterThan(0);
    }
});

it('360120/128091 random non-proportional sizes stay finite, detail inside its piece', { timeout: 120_000 }, () => {
    const shoulder = freshShoulder();
    const tray = freshTray();
    const shoulderSizes: [number, number, number][] = [
        [304.3, 204.3, 102.15], [500, 204.3, 102.15], [150, 204.3, 102.15], [304.3, 350, 102.15],
        [304.3, 93, 102.15], [304.3, 204.3, 200], [304.3, 204.3, 47], [31, 47, 69.5], [69.5, 47, 31],
        [200, 93, 200], [500, 120, 60], [120, 500, 60], [120, 120, 300], [47, 31, 200], [400, 300, 150], [180, 130, 75],
    ];
    for (const [length, width, depth] of shoulderSizes) {
        const result = finite({ ...shoulder, length, width, depth });
        for (const part of result.parts ?? []) {
            const s = extractPart(result, part).overallSize;
            expect(s.width, `${length}x${width}x${depth} ${part}`).toBeGreaterThan(0);
            expect(s.height, `${length}x${width}x${depth} ${part}`).toBeGreaterThan(0);
        }
        // Magnet holes stay inside their panels at every size.
        for (const id of ['base-board-back', 'sleeve-a-board-end']) {
            const panel = result.panels.find((q) => q.id === id)!;
            const px = panel.polygon.map((q) => q.x), py = panel.polygon.map((q) => q.y);
            for (const hole of panel.holes ?? []) for (const q of hole) {
                expect(q.x, `${length}x${width}x${depth} ${id}`).toBeGreaterThanOrEqual(Math.min(...px) - 0.01);
                expect(q.x, `${length}x${width}x${depth} ${id}`).toBeLessThanOrEqual(Math.max(...px) + 0.01);
                expect(q.y, `${length}x${width}x${depth} ${id}`).toBeGreaterThanOrEqual(Math.min(...py) - 0.01);
                expect(q.y, `${length}x${width}x${depth} ${id}`).toBeLessThanOrEqual(Math.max(...py) + 0.01);
            }
        }
        expect(result.sheetLabels?.every((l) => l.text.length > 3)).toBe(true);
    }
    const traySizes: [number, number, number][] = [
        [120, 60, 160], [200, 60, 160], [69.5, 60, 160], [120, 93, 160], [120, 31, 160],
        [120, 60, 300], [120, 60, 69.5], [31, 47, 69.5], [69.5, 31, 47], [200, 93, 200],
        [300, 120, 161], [90, 90, 90], [160, 40, 80], [80, 160, 40], [47, 120, 31], [250, 80, 120],
    ];
    for (const [length, width, depth] of traySizes) {
        const result = finite({ ...tray, length, width, depth });
        // Sleeve sheet is depth + 2t wide: lock tabs never widen it.
        expect(extractPart(result, 'sleeve').overallSize.width, `${length}x${width}x${depth} sleeve`)
            .toBeCloseTo(depth + 1, 1);
        expect(extractPart(result, 'drawer').overallSize.width, `${length}x${width}x${depth} tray`)
            .toBeGreaterThan(0);
        expect(result.sheetLabels).toBeUndefined();
    }
});

it('360120/128091 dimensions inside panels, full sheet labels, no panel letters in names', () => {
    for (const [params] of [[freshShoulder()], [freshTray()]] as const) {
        const sheet = generateDieline(params);
        const dims = pickBasicDimensions(sheet, 'outside', params);
        expect(dims.length).toBeGreaterThan(0);
        expect(dims.every((d) => d.placement === 'inside')).toBe(true);
        expect(sheet.panels.every((p) => p.name.length > 2)).toBe(true);
        expect(sheet.cutPath.length).toBeGreaterThan(0);
        expect(sheet.bleedPath.length).toBeGreaterThan(0);
    }
});
