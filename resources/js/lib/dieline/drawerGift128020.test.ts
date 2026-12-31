import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { bounds, extractPart, generateDieline, sheetBoxes, validateParams } from './index';
import { drawingForMaterial, editorCatalogueMeasurement } from './catalogueMeasurements';
import { dielineToSvg } from '../export/svg';
import { dielineToDxf } from '../export/dxf';
import { boxMaxThickness, boxStock, CUSTOM_FLUTE_MIN, FLUTE_RANGE, PAPER_RANGE } from '../three/boxStock';
import { DRAWER_GIFT_128020, DRAWER_GIFT_128020_PACDORA_FLAPS, drawer128020Dimensions, drawerGift128020SizeOffset } from './styles/drawerGift128020';
import { materialFor, thicknessRange, withMaterialBoard } from '../three/materials';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { drawerLockStripDepth, drawerSideGlue, drawerSleeveGlue } from './styles/drawer';
import { svgPathToPolylines } from './svgPath';
import white210 from './reference/drawer-128020-white210.json';

// Pacdora 128020 Drawer Gift Box, Manufacture 341.6 x 241.6 x 61 mm.
// Combined design area: 1001.2 x 767.2 mm in art custom (t 0.2) and
// 1001.1 x 767.2 mm in white 350 g (t 0.5), both at 3 mm bleed, and
// 1000.2 x 783.7 mm in B-flute (t 3) at 5 mm bleed. Bleed extends
// beyond the design area. Details labels read live
// 2026-12-25: side panel glue G 12, sleeve glue GG 25, cushioning end
// flaps L5 121, cushioning side wall 20, tray-to-sleeve spacing 10.
const base: BoxParams = {
    style: 'drawer', unit: 'mm', length: 341.6, width: 241.6, depth: 61,
    thickness: 0.5, construction: 'folding', drawer128020: true,
};

const designArea = (net: ReturnType<typeof generateDieline>) => ({
    width: net.overallSize.width,
    height: net.overallSize.height,
});

describe('Drawer Gift Box 128020', () => {
    it('the saved default API curves approach Pacdora Info cut at coarse display precision', () => {
        const cut = white210.cut.flatMap(path =>
            svgPathToPolylines(path, { precise: true, arcSegments: 20 }))
            .reduce((sum, { pts, closed }) => {
                const edges = pts.slice(1).reduce((n, p, i) =>
                    n + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
                return sum + edges + (closed
                    ? Math.hypot(pts[0].x - pts.at(-1)!.x, pts[0].y - pts.at(-1)!.y) : 0);
            }, 0);
        // Saved FREE Info read: 5390.09 mm. This normalized local
        // reference gives 5390.168 mm at coarse sampling, while the
        // original API path gives 5390.129 mm. The remaining rounding
        // difference is not claimed as exact parity.
        expect(Math.abs(cut - 5390.09)).toBeLessThan(0.1);
    });

    it('catalogue preset identifies 128020 at its default size and stock', () => {
        // base carries the pre-2026-12-28 seeded thickness (0.5 mm):
        // a stale DB row must still open at the Pacdora default stock,
        // 210 g white (0.27 mm), not 350 g, until migration 161500 runs.
        const preset = editorCatalogueMeasurement(
            { ...base, drawer128020: undefined }, 'drawer-gift-box');
        expect(preset?.material).toBe('white-210g');
        expect(preset?.params).toMatchObject({
            length: 341.6, width: 241.6, depth: 61, thickness: 0.27, drawer128020: true,
        });
        // Every default-stock source agrees, so none can drift alone:
        // the style constant and the carry-stock material pick (a
        // sidebar switch from any previous stock lands on 210 g).
        expect(DRAWER_GIFT_128020).toMatchObject({
            pacdoraId: 128020, slug: 'drawer-gift-box',
            size: [341.6, 241.6, 61], material: 'white-210g', thickness: 0.27,
        });
        for (const current of ['white-350g', 'kraft-190g', 'corrugated-b'])
            expect(materialFor(base, current), current).toBe('white-210g');
    });

    it('keeps all physical White 210 scores and the window-off knife in sheet and part exports', () => {
        const p = { ...base, thickness: 0.27 };
        const net = generateDieline(p, 'white-210g');
        const length = (d: string) => svgPathToPolylines(d).reduce((sum, { pts, closed }) => {
            if (closed) pts.push(pts[0]);
            for (let i = 1; i < pts.length; i++) sum += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
            return sum;
        }, 0);
        expect(net.creasePaths).toHaveLength(36);
        expect(length(net.creasePaths.join(' '))).toBeCloseTo(6708.146638, 4);
        expect(length(net.cutPath)).toBeCloseTo(5391.2221, 2);
        expect(net.partPaths?.sleeve.creasePaths).toHaveLength(4);
        expect(net.partPaths?.drawer.creasePaths).toHaveLength(32);
        const parts = ['sleeve', 'drawer'].map(part => extractPart(net, part));
        expect(parts.reduce((n, part) => n + length(part.cutPath), 0)).toBeCloseTo(length(net.cutPath), 4);
        expect(generateDieline({ ...p, options: { window: true } }, 'white-210g').cutPath).not.toBe(net.cutPath);
    });

    it('white 350 g matches the Pacdora combined design area at 3 mm bleed', () => {
        const net = generateDieline(base);
        const drawer = extractPart(net, 'drawer');
        const sleeve = extractPart(net, 'sleeve');
        expect(drawer.panels.some(p => p.id === 'drawer-base')).toBe(true);
        expect(sleeve.panels.map(p => p.id)).toContain('sleeve-glue');
        const drawerBase = bounds([drawer.panels.find(p => p.id === 'drawer-base')!.polygon]);
        expect(drawerBase.width).toBeCloseTo(340.6, 6);
        expect(drawerBase.height).toBeCloseTo(241.6, 6);
        // Sleeve length is L + 2, as on the measured 128030 drawer.
        const top = sleeve.panels.find(p => p.id === 'sleeve-top')!;
        expect(bounds([top.polygon]).width).toBeCloseTo(342.5, 6);
        expect(bounds([top.polygon]).height).toBeCloseTo(244.6, 6);
        expect(net.cutPath).toBeTruthy();
        expect(net.creasePaths.length).toBeGreaterThan(0);
        // Per piece (Pacdora arrows, white 350 g): sleeve 342.5 x 640.2,
        // tray 648.6 x 548.6, 10 mm apart (Pacdora spacing). The old
        // 343.6 x 637.7 / 641.5 x 541.5 sizes were pre-calibration.
        expect(sheetBoxes(net).map(b => [b.part, b.width, b.height])).toEqual([
            ['sleeve', 342.5, 640.2], ['drawer', 648.6, 548.6],
        ]);
        const [sleeveBox, drawerBox] = sheetBoxes(net);
        expect(drawerBox.x - (sleeveBox.x + sleeveBox.width)).toBeCloseTo(10, 6);
        expect(net.overallSize).toEqual({ width: 1001.1, height: 767.2 });
        expect(net.bleed).toBe(3);
        // Sleeve glue flap sits at the top of the sleeve (y 127-152) and
        // Pacdora wraps the bleed round it: bleed reaches y 124 there.
        const glue = bounds([net.panels.find(p => p.id === 'sleeve-glue')!.polygon]);
        expect(glue.minY).toBeCloseTo(127, 6);
        expect(glue.height).toBeCloseTo(25, 6);
        const bleedPts = [...net.bleedPath.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)]
            .map(m => [Number(m[1]), Number(m[2])] as const);
        expect(Math.min(...bleedPts.filter(([x]) => x < 350).map(([, y]) => y))).toBeCloseTo(124, 6);
        expect(designArea(net)).toEqual({ width: 1001.1, height: 767.2 });
        expect(net.safePath).toBeTruthy();
        expect(dielineToSvg(net, { params: base })).toContain('Manufacture L 341.6');
        expect(dielineToSvg(net)).toContain(net.cutPath);
        expect(dielineToDxf(net)).toContain('CUT');
    });

    it('art custom (0.2 mm) matches the Pacdora combined design area at 3 mm bleed', () => {
        const net = generateDieline({ ...base, thickness: 0.2, measuredEditorStock: 'art-custom' });
        expect(net.bleed).toBe(3);
        expect(net.overallSize.width).toBeCloseTo(1001.2, 1);
        expect(net.overallSize.height).toBeCloseTo(767.2, 1);
        expect(designArea(net).width).toBeCloseTo(1001.2, 1);
        expect(designArea(net).height).toBeCloseTo(767.2, 1);
    });

    it('corrugated N/F/E/B and custom are on, C/BE/A and double-wall greyed', () => {
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom'])
            expect(boxStock(base, slug)).toBe('on');
        for (const slug of ['corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa'])
            expect(boxStock(base, slug), slug).toBe('greyed');
        // Live 2026-12-28 (supersedes the 2026-12-24 read): white
        // 210/250/300/350/400 g and custom enabled, 120/190/230 g
        // absent, kraft 190/250/350 g + custom (120 g greyed,
        // click-proven), art 200/350 g + custom. No rigid wrap rows.
        for (const slug of ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'])
            expect(boxStock(base, slug), slug).toBe('on');
        for (const slug of ['white-120g', 'white-190g', 'white-230g', 'leatherette', 'linen', 'wrap-paper'])
            expect(boxStock(base, slug), slug).toBe('none');
        // Picker shows only Pacdora's four groups for this box.
        const groups = pickerMaterialGroups(base);
        expect(groups.map(g => g.group)).toEqual(['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
        const pickerSlugs = groups.flatMap(g => g.items.map(i => i.value));
        for (const slug of ['white-120g', 'white-190g', 'white-230g', 'leatherette', 'linen', 'wrap-paper'])
            expect(pickerSlugs, slug).not.toContain(slug);
        expect(pickerSlugs).toContain('white-400g');
        expect(pickerSlugs).toContain('white-210g');
        expect(groups.flatMap(g => g.items).find(i => i.value === 'kraft-120g')?.disabled).toBe(true);
        expect(groups.flatMap(g => g.items).find(i => i.value === 'white-custom')?.disabled).toBe(false);
        expect(groups.flatMap(g => g.items).find(i => i.value === 'white-400g')?.disabled).toBe(false);
        // Per-material thickness limits the editor enforces for this box.
        const range = (slug: string) => thicknessRange(base, slug);
        expect(range('corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(range('corrugated-f')).toEqual({ min: 1, max: 1.2, fixed: false });
        expect(range('corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
        expect(range('corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(range('corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
        expect(range('white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(range('kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(range('art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        // Fixed grades are locked on Pacdora (live Basic+Details
        // 2026-12-28, free account): the default 210 g white at
        // 0.27 mm and 350 g white at 0.5 mm (the 2026-12-24
        // adjustable 0.4-0.5 record is superseded).
        expect(range('white-210g')).toEqual({ min: 0.27, max: 0.27, fixed: true });
        expect(range('white-350g')).toEqual({ min: 0.5, max: 0.5, fixed: true });
        expect(thicknessRange({ ...base, drawer128020: undefined }, 'white-350g'))
            .toEqual({ min: 0.5, max: 0.5, fixed: true });
        // The generic 128030 drawer stays paperboard-only.
        expect(boxStock({ ...base, drawer128020: undefined }, 'corrugated-b')).toBe('greyed');
        expect(boxStock({ ...base, drawer128020: undefined }, 'corrugated-custom')).toBe('greyed');
        // Thickness limits: B-flute is the thickest enabled grade (2.5-3 mm),
        // so the box caps at 3 mm; custom corrugated starts at 0.8 mm and
        // custom paperboard/art ranges are the Pacdora-wide ones.
        expect(boxMaxThickness(base)).toBe(3);
        expect(FLUTE_RANGE.b).toEqual([2.5, 3]);
        expect(FLUTE_RANGE.e).toEqual([1.1, 2]);
        expect(CUSTOM_FLUTE_MIN).toBe(0.8);
        expect(PAPER_RANGE['white-custom']).toEqual([0.2, 0.8]);
        expect(PAPER_RANGE['art-custom']).toEqual([0.2, 0.5]);
    });

    it('non-string or empty stock slugs are refused, mirroring the PHP guard', () => {
        // ['corrugated-b'] coerces through the slug regexes as an
        // enabled stock: validation used to pass and generateDieline
        // then threw a raw TypeError on measuredEditorStock.startsWith.
        const bad = (measured: unknown, thickness = 0.27) =>
            validateParams({ ...base, thickness, measuredEditorStock: measured } as BoxParams);
        expect(bad(['corrugated-b'], 3)).toContain('This material is not available for this box.');
        expect(bad(['white-210g'])).toContain('This material is not available for this box.');
        expect(bad('')).toContain('This material is not available for this box.');
        expect(bad(true)).toContain('This material is not available for this box.');
        expect(() => generateDieline({ ...base, thickness: 3, measuredEditorStock: ['corrugated-b'] } as unknown as BoxParams))
            .toThrow('This material is not available for this box.');
        // Controls: the same stocks as real slugs still validate.
        expect(bad('white-210g')).toEqual([]);
        expect(bad('corrugated-b', 3)).toEqual([]);
        expect(bad(undefined)).toEqual([]);
    });

    it('B-flute (3 mm, range 2.5-3) matches the Pacdora combined design area at 5 mm bleed', () => {
        const net = generateDieline({ ...base, thickness: 3, measuredEditorStock: 'corrugated-b' });
        // B-flute pieces: sleeve 346.6 x 662.2, tray 643.6 x 543.6
        // (the old 343.6 x 645.2 / 636.6 x 536.6 were pre-calibration).
        expect(sheetBoxes(net).map(b => [b.part, b.width, b.height])).toEqual([
            ['sleeve', 346.6, 662.2], ['drawer', 643.6, 543.6],
        ]);
        expect(net.overallSize).toEqual({ width: 1000.2, height: 783.7 });
        expect(net.bleed).toBe(5);
        expect(designArea(net)).toEqual({ width: 1000.2, height: 783.7 });
    });

    it('inner/outer offsets match Pacdora at art custom and B-flute', () => {
        const size = (t: number, mode: 'inside' | 'outer') =>
            drawerGift128020SizeOffset(t, mode).map((v, i) => [341.6, 241.6, 61][i] + v);
        expect(size(0.2, 'inside')).toEqual([301, 201, 60.6]);
        expect(size(0.2, 'outer')).toEqual([342, 242.6, 61.6]);
        expect(size(3, 'inside')).toEqual([291.6, 191.6, 55]);
        expect(size(3, 'outer')).toEqual([346.6, 255.6, 69]);
        // White 350 g inner 300 x 200 x 60 and outer 342.5 x 244 x 62.4:
        // all axes read live on Pacdora (Info panel 2026-12-25, re-read
        // 2026-12-28), a measured anchor below, not interpolation.
        expect(size(0.5, 'inside').map(v => Math.round(v * 10) / 10)).toEqual([300, 200, 60]);
        expect(size(0.5, 'outer').map(v => Math.round(v * 10) / 10)).toEqual([342.5, 244, 62.4]);
        expect(drawerGift128020SizeOffset(0.5, 'manufacture')).toEqual([0, 0, 0]);
    });

    it('intermediate corrugated grades step between the measured calipers', () => {
        // N/F/E piece sizes are measured anchors in drawer.ts (live
        // 2026-12-28: sleeve/tray per caliper), at 5 mm corrugated
        // bleed, manufacture unchanged; combined = sleeve + spacing
        // 10 + tray. Thicknesses between anchors interpolate.
        const rows = [
            ['corrugated-n', 1, 1001.2, 766.7],
            ['corrugated-f', 1.2, 1001.4, 768.4],
            ['corrugated-e', 1.5, 1000.7, 770.95],
        ] as const;
        for (const [stock, t, width, height] of rows) {
            const net = generateDieline({ ...base, thickness: t, measuredEditorStock: stock });
            expect(net.bleed, stock).toBe(5);
            expect(net.overallSize.width, stock).toBeCloseTo(width, 2);
            expect(net.overallSize.height, stock).toBeCloseTo(height, 2);
            expect(designArea(net).width, stock).toBeCloseTo(width, 2);
            expect(designArea(net).height, stock).toBeCloseTo(height, 2);
        }
        // Inner shrinks and outer grows with thickness (interpolated).
        const size = (t: number, mode: 'inside' | 'outer') =>
            drawerGift128020SizeOffset(t, mode).map((v, i) => [341.6, 241.6, 61][i] + v);
        size(1.5, 'inside').forEach((v, i) => expect(v).toBeCloseTo([296.6, 196.6, 58][i], 1));
        size(1.5, 'outer').forEach((v, i) => expect(v).toBeCloseTo([344.1, 248.6, 65][i], 1));
    });

    it('changing material changes the die, Manufacture size unchanged', () => {
        const paper = generateDieline(base);
        const flute = generateDieline({ ...base, thickness: 3, measuredEditorStock: 'corrugated-b' });
        // Cut and crease paths both move with the board.
        expect(flute.cutPath).not.toBe(paper.cutPath);
        expect(flute.creasePaths).not.toEqual(paper.creasePaths);
        // The tray floor (Manufacture 341.6 x 241.6) does not move; the
        // sleeve panels clear the thicker board, lock strip stays 9.
        for (const net of [paper, flute]) {
            const floor = bounds([net.panels.find(p => p.id === 'drawer-base')!.polygon]);
            expect([floor.width, floor.height]).toEqual([340.6, 241.6]);
        }
        const sleeveTop = (net: typeof paper) => bounds([net.panels.find(p => p.id === 'sleeve-top')!.polygon]);
        expect(sleeveTop(paper).height).toBeCloseTo(244.6, 6);
        expect(sleeveTop(flute).height).toBeCloseTo(244.6 * (662.2 - 25) / 615.2, 2);
        expect(drawerLockStripDepth(base)).toBe(12);
        expect(drawerLockStripDepth({ ...base, thickness: 3 })).toBe(12);
        expect(drawerLockStripDepth({ ...base, thickness: 0.2 })).toBe(12);
        // Per-piece overall sizes are reported separately (SHEET card and
        // canvas arrows), combined cut size stays in overallSize.
        expect(sheetBoxes(paper).map(b => b.part)).toEqual(['sleeve', 'drawer']);
        expect(paper.combinedSheet).toBe(true);
        expect(paper.overallSize).toEqual({ width: 1001.1, height: 767.2 });
    });

    // Pacdora Info at the catalogue Manufacture size, Custom White and Custom Corrugated.
    it.each([
        // t, Inner L/W/H, Outer L/W/H, combined cut width and height
        [0.2, 301, 201, 60.6, 342, 242.6, 61.6, 1001.2, 767.2],
        [0.3, 300.7, 200.7, 60.4, 342.2, 243.1, 61.9, 1001.2, 767.2],
        [0.4, 300.3, 200.3, 60.2, 342.3, 243.5, 62.1, 1001.1, 767.2],
        [0.5, 300, 200, 60, 342.5, 244, 62.4, 1001.1, 767.2],
        [0.6, 299.7, 199.7, 59.8, 342.7, 244.5, 62.7, 1001.1, 766.7],
        [0.7, 299.3, 199.3, 59.6, 342.8, 244.9, 62.9, 1001, 766.7],
        [0.8, 299, 199, 59.4, 343, 245.4, 63.2, 1001, 766.7],
        [0.9, 298.7, 198.7, 59.2, 343.2, 245.9, 63.5, 1001, 766.7],
        [1, 298.6, 198.6, 59, 343.6, 246.6, 64, 1001.2, 766.7],
        [1.1, 298.4, 198.4, 58.8, 343.9, 247.2, 64.4, 1001.3, 767.55],
        [1.2, 298.2, 198.2, 58.6, 344.2, 247.8, 64.8, 1001.4, 768.4],
        [1.3, 298, 198, 58.4, 344.5, 248.4, 65.2, 1001.5, 769.25],
        [1.4, 297.8, 197.8, 58.2, 344.8, 249, 65.6, 1001.6, 770.1],
        [1.5, 296.6, 196.6, 58, 344.1, 248.6, 65, 1000.7, 770.95],
        [1.6, 296.4, 196.4, 57.8, 344.4, 249.2, 65.4, 1000.8, 771.8],
        [1.7, 296.2, 196.2, 57.6, 344.7, 249.8, 65.8, 1000.9, 772.65],
        [1.8, 296, 196, 57.4, 345, 250.4, 66.2, 1001, 773.5],
        [1.9, 295.8, 195.8, 57.2, 345.3, 251, 66.6, 1001.1, 774.35],
        [2, 295.6, 195.6, 57, 345.6, 251.6, 67, 1001.2, 775.2],
        [2.1, 295.4, 195.4, 56.8, 345.9, 252.2, 67.4, 1001.3, 776.05],
        [2.2, 295.2, 195.2, 56.6, 346.2, 252.8, 67.8, 1001.4, 776.9],
        [2.3, 294, 194, 56.4, 345.5, 252.4, 67.2, 1000.5, 777.75],
        [2.4, 293.8, 193.8, 56.2, 345.8, 253, 67.6, 1000.6, 778.6],
        [2.5, 293.6, 193.6, 56, 346.1, 253.6, 68, 1000.7, 779.45],
        [2.6, 293.4, 193.4, 55.8, 346.4, 254.2, 68.4, 1000.8, 780.3],
        [2.7, 293.2, 193.2, 55.6, 346.7, 254.8, 68.8, 1000.9, 781.15],
        [2.8, 293, 193, 55.4, 347, 255.4, 69.2, 1001, 782],
        [2.9, 292.8, 192.8, 55.2, 347.3, 256, 69.6, 1001.1, 782.85],
        [3, 291.6, 191.6, 55, 346.6, 255.6, 69, 1000.2, 783.7],
    ])('updates the actual sheet and readouts at %s mm', (thickness, il, iw, ih, ol, ow, oh, width, height) => {
        const measuredEditorStock = thickness <= 0.8 ? 'white-custom' : 'corrugated-custom';
        const params = { ...base, measuredEditorStock, thickness };
        const net = generateDieline(params);
        expect(net.overallSize.width).toBeCloseTo(width, 4);
        expect(net.overallSize.height).toBeCloseTo(height, 4);
        expect(sheetBoxes(net)[0].width).toBeCloseTo(ol, 4);
        expect(drawer128020Dimensions(params)).toEqual({
            manufacture: [341.6, 241.6, 61], inside: [il, iw, ih], outer: [ol, ow, oh],
        });
    });

    it('board thickness and custom size change the sheet', () => {
        const thin = generateDieline({ ...base, thickness: 0.27 });
        const thick = generateDieline({ ...base, thickness: 0.5 });
        expect(thin.overallSize).not.toEqual(thick.overallSize);
        const small = generateDieline({ ...base, length: 200, width: 150, depth: 40 });
        expect(small.overallSize.width).toBeLessThan(thick.overallSize.width);
        expect(small.overallSize.height).toBeLessThan(thick.overallSize.height);
        // Without the 128020 flag the generic drawer keeps its 5 mm bleed.
        expect(generateDieline({ ...base, drawer128020: undefined }).bleed).toBe(5);
    });

    it('Pacdora flap codes map by their Details labels (live 2026-12-25)', () => {
        // Group labels: side panel glue flaps G, sleeve glue flap GG,
        // cushioning wall end flaps L5 (121 mm, not L 5 + "121"),
        // cushioning side wall width, tray-to-sleeve spacing.
        expect(DRAWER_GIFT_128020_PACDORA_FLAPS).toEqual({
            G: 12, GR: 9, GG: 25, GGT: 15, L5: 121, NX: 2, T1: 15, cushion: 20, spacing: 10,
        });
        const net = generateDieline(base);
        const [sleeveBox, drawerBox] = sheetBoxes(net);
        expect(drawerBox.x - (sleeveBox.x + sleeveBox.width)).toBeCloseTo(10, 6);
        expect(drawerSleeveGlue(base)).toBe(25);
        expect(drawerLockStripDepth(base)).toBe(12);
        expect(net.overallSize).toEqual({ width: 1001.1, height: 767.2 });
        const panel = (id: string) => bounds([net.panels.find(p => p.id === id)!.polygon]);
        // Cushioning rim 20 insets the inner wall to the 300 x 200 cavity.
        expect(panel('drawer-back-cushion').height).toBeCloseTo(20, 6);
        expect(panel('drawer-back-inner').width).toBeCloseTo(302.2, 6);
        expect(panel('drawer-left-inner').height).toBeCloseTo(201.6, 6);
        // Cushioning end flaps L5 121; side panel glue flaps G 12.
        expect(panel('drawer-back-inner-ear-left').width).toBeCloseTo(121, 6);
        // Side glue flap G 12 lies inside the side-wall outline in the
        // Pacdora net (no protruding flap); its panel spans the wall.
        expect(panel('drawer-corner-left-front').width).toBeCloseTo(61, 6);
        // Cut/crease totals: Pacdora reports 5393.69 / 6708.15 at this
        // size; its SVG geometry measures 5394.82 cut. Segment-diffed
        // 2026-12-28. Compare both to the file at displayed precision.
        const pathLength = (d: string) => {
            let total = 0, cur: [number, number] | null = null, start: [number, number] | null = null, cmd = '';
            const toks = d.match(/[MLHVZ]|-?\d*\.?\d+/g) ?? [];
            for (let i = 0; i < toks.length;) {
                if (/[A-Z]/.test(toks[i])) cmd = toks[i++];
                if (cmd === 'M' || cmd === 'L') {
                    const pt: [number, number] = [parseFloat(toks[i++]), parseFloat(toks[i++])];
                    if (cmd === 'L' && cur) total += Math.hypot(pt[0] - cur[0], pt[1] - cur[1]);
                    cur = pt; if (cmd === 'M') start = pt; cmd = 'L';
                } else if (cmd === 'H') { const x = parseFloat(toks[i++]); total += Math.abs(x - cur![0]); cur = [x, cur![1]]; }
                else if (cmd === 'V') { const y = parseFloat(toks[i++]); total += Math.abs(y - cur![1]); cur = [cur![0], y]; }
                else if (cmd === 'Z') { if (cur && start) total += Math.hypot(start[0] - cur[0], start[1] - cur[1]); cur = start; cmd = ''; }
                else break;
            }
            return total;
        };
        expect(pathLength(net.cutPath)).toBeCloseTo(5394.82, 2);
        expect(net.creasePaths.reduce((sum, d) => sum + pathLength(d), 0)).toBeCloseTo(6708.15, 2);
    });

    it('keeps the 350 g front ear reliefs on the cushion end of each crease', () => {
        const net = generateDieline({ ...base, measuredEditorStock: 'white-350g' });
        // Both shifted hinges had the correct length, but each cut into
        // the diagonal at y 536.6 on the exported 128020 tray.
        for (const x of [525.7, 827.9]) {
            expect(net.creasePaths).toContain(`M${x} 478.1 L${x} 536.6`);
            expect(net.cutPath).toMatch(new RegExp(`(?:M|L)${x} (476[.]1 L${x} 478[.]1|478[.]1 L${x} 476[.]1)`));
        }
        expect(net.cutPath).toContain('523.7 534.6');
        expect(net.cutPath).toContain('829.9 534.6');
        expect(net.bleedPath).toContain('425.808 154.308');
        const tray = extractPart(net, 'drawer');
        expect(tray.bleedPath).toContain('73.308 154.308');
        expect(tray.creasePaths).toContain('M173.2 478.1 L173.2 536.6');
    });

    it('preserves the measured 350 g dimensioned SVG page and the cut origin only at the captured state', () => {
        const params = { ...base, measuredEditorStock: 'white-350g' };
        const net = generateDieline(params);
        const svg = dielineToSvg(net, { params });
        expect(svg).toContain('width="1193.1mm" height="1050.729688mm" viewBox="-96 -177.5296875 1193.1 1050.729688"');
        expect(svg).toContain(`d="${net.cutPath}"`);
        expect(dielineToSvg(net, { params, dimensions: false })).not.toContain('1050.729688mm');
        const custom = { ...params, measuredEditorStock: 'art-custom' };
        expect(dielineToSvg(generateDieline(custom), { params: custom })).not.toContain('1050.729688mm');
    });

    it('every enabled stock keeps its per-material piece and inner/outer sizes', { timeout: 90000 }, () => {
        // [stock, t, sleeve W x H, tray W x H, combined H, inner, outer]
        // Live reads at Manufacture 341.6 x 241.6 x 61.
        const rows = [
            ['white-custom', 0.5, 342.5, 640.2, 648.6, 548.6, 767.2, [300, 200, 60], [342.5, 244, 62.4]],
            ['kraft-custom', 0.5, 342.5, 640.2, 648.6, 548.6, 767.2, [300, 200, 60], [342.5, 244, 62.4]],
            ['art-custom', 0.2, 342, 639.9, 649.2, 549.2, 767.2, [301, 201, 60.6], [342, 242.6, 61.6]],
            ['corrugated-custom', 1.5, 344.1, 645.7, 646.6, 546.6, 770.95, [296.6, 196.6, 58], [344.1, 248.6, 65]],
            ['art-200g', 0.2, 342, 639.9, 649.2, 549.2, 767.2, [301, 201, 60.6], [342, 242.6, 61.6]],
            ['kraft-190g', 0.26, 342.08, 639.96, 649.08, 549.08, 767.2, [300.78, 200.78, 60.48], [342.08, 242.86, 61.74]],
            ['white-210g', 0.27, 342.11, 639.97, 649.06, 549.06, 767.2, [300.76, 200.76, 60.46], [342.11, 242.92, 61.78]],
            ['art-350g', 0.32, 342.16, 640.02, 648.96, 548.96, 767.2, [300.56, 200.56, 60.36], [342.16, 243.12, 61.88]],
            ['kraft-250g', 0.33, 342.19, 640.03, 648.94, 548.94, 767.2, [300.54, 200.54, 60.34], [342.19, 243.18, 61.92]],
            ['white-250g', 0.35, 342.25, 640.05, 648.9, 548.9, 767.2, [300.5, 200.5, 60.3], [342.25, 243.3, 62]],
            ['white-300g', 0.42, 342.36, 640.12, 648.76, 548.76, 767.2, [300.26, 200.26, 60.16], [342.36, 243.62, 62.18]],
            ['kraft-350g', 0.46, 342.38, 640.16, 648.68, 548.68, 767.2, [300.08, 200.08, 60.08], [342.38, 243.76, 62.24]],
            ['white-350g', 0.5, 342.5, 640.2, 648.6, 548.6, 767.2, [300, 200, 60], [342.5, 244, 62.4]],
            ['white-400g', 0.55, 342.55, 640.25, 648.5, 548.5, 767.2, [299.8, 199.8, 59.9], [342.55, 244.2, 62.5]],
            ['corrugated-n', 1, 343.6, 640.2, 647.6, 547.6, 766.7, [298.6, 198.6, 59], [343.6, 246.6, 64]],
            ['corrugated-f', 1.2, 344.2, 642.4, 647.2, 547.2, 768.4, [298.2, 198.2, 58.6], [344.2, 247.8, 64.8]],
            ['corrugated-e', 1.5, 344.1, 645.7, 646.6, 546.6, 770.95, [296.6, 196.6, 58], [344.1, 248.6, 65]],
            ['corrugated-b', 3, 346.6, 662.2, 643.6, 543.6, 783.7, [291.6, 191.6, 55], [346.6, 255.6, 69]],
        ] as const;
        for (const [stock, t, sw, sh, tw, th, combinedH, inner, outer] of rows) {
            const net = generateDieline({ ...base, thickness: t, measuredEditorStock: stock });
            const [sleeve, tray] = sheetBoxes(net);
            expect([sleeve.part, tray.part], stock).toEqual(['sleeve', 'drawer']);
            expect(sleeve.width, stock).toBeCloseTo(sw, 2);
            expect(sleeve.height, stock).toBeCloseTo(sh, 2);
            expect(tray.width, stock).toBeCloseTo(tw, 2);
            expect(tray.height, stock).toBeCloseTo(th, 2);
            expect(net.overallSize.width, stock).toBeCloseTo(sw + 10 + tw, 2);
            expect(net.overallSize.height, stock).toBeCloseTo(combinedH, 2);
            expect(net.bleed, stock).toBe(stock.startsWith('corrugated') ? 5 : 3);
            const size = (mode: 'inside' | 'outer') =>
                drawerGift128020SizeOffset(t, mode).map((v, i) => [341.6, 241.6, 61][i] + v);
            size('inside').forEach((v, i) => expect(v, stock).toBeCloseTo(inner[i], 2));
            size('outer').forEach((v, i) => expect(v, stock).toBeCloseTo(outer[i], 2));
            expect(drawerGift128020SizeOffset(t, 'manufacture'), stock).toEqual([0, 0, 0]);
        }
    });

    it('matches live custom and flute endpoints at the catalogue size', { timeout: 30000 }, () => {
        // The 0.8 mm pair is the
        // bleed discriminator -- kraft-custom (paper, bleed 3) and
        // corrugated-custom/N (bleed 5) draw identical geometry, so
        // only the stock slug separates their bleed.
        const rows = [
            ['kraft-custom', 0.2, 342, 639.9, 649.2, 549.2, 1001.2, 767.2, 3],
            ['kraft-custom', 0.8, 343, 640, 648, 548, 1001, 766.7, 3],
            ['white-custom', 0.2, 342, 639.9, 649.2, 549.2, 1001.2, 767.2, 3],
            ['white-custom', 0.8, 343, 640, 648, 548, 1001, 766.7, 3],
            ['art-custom', 0.5, 342.5, 640.2, 648.6, 548.6, 1001.1, 767.2, 3],
            ['corrugated-custom', 0.8, 343, 640, 648, 548, 1001, 766.7, 5],
            ['corrugated-n', 0.8, 343, 640, 648, 548, 1001, 766.7, 5],
            ['corrugated-f', 1, 343.6, 640.2, 647.6, 547.6, 1001.2, 766.7, 5],
            ['corrugated-e', 1.1, 343.9, 641.3, 647.4, 547.4, 1001.3, 767.55, 5],
            ['corrugated-e', 2, 345.6, 651.2, 645.6, 545.6, 1001.2, 775.2, 5],
            ['corrugated-b', 2.5, 346.1, 656.7, 644.6, 544.6, 1000.7, 779.45, 5],
            ['corrugated-custom', 3, 346.6, 662.2, 643.6, 543.6, 1000.2, 783.7, 5],
        ] as const;
        for (const [stock, t, sw, sh, tw, th, ow, oh, bleed] of rows) {
            const net = generateDieline({ ...base, thickness: t, measuredEditorStock: stock });
            const [sleeve, tray] = sheetBoxes(net);
            expect(sleeve.width, stock).toBeCloseTo(sw, 2);
            expect(sleeve.height, stock).toBeCloseTo(sh, 2);
            expect(tray.width, stock).toBeCloseTo(tw, 2);
            expect(tray.height, stock).toBeCloseTo(th, 2);
            expect(net.overallSize.width, stock).toBeCloseTo(ow, 2);
            expect(net.overallSize.height, stock).toBeCloseTo(oh, 2);
            expect(net.bleed, stock).toBe(bleed);
            // Bleed outline grows the cut bounds by the bleed on
            // every side (overallSize is the cut bounds, not cut+bleed).
            const pts = [...net.bleedPath.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)]
                .map(m => [Number(m[1]), Number(m[2])] as const);
            expect(Math.min(...pts.map(([x]) => x)), stock).toBeCloseTo(-bleed, 2);
            expect(Math.min(...pts.map(([, y]) => y)), stock).toBeCloseTo(-bleed, 2);
            expect(Math.max(...pts.map(([x]) => x)), stock).toBeCloseTo(net.overallSize.width + bleed, 2);
            expect(Math.max(...pts.map(([, y]) => y)), stock).toBeCloseTo(net.overallSize.height + bleed, 2);
        }
    });

    it('editor material pick carries the stock slug so 0.8 mm bleed follows the class', () => {
        // Picking a material updates design.material + params.thickness
        // but not params.measuredEditorStock (fresh preset has none);
        // useDieline passes the selected stock via drawingForMaterial.
        // At 0.8 mm thickness alone cannot separate kraft-custom
        // (paper, bleed 3) from N/custom corrugated (bleed 5).
        const picked = { ...base, thickness: 0.8 };
        expect(picked.measuredEditorStock).toBeUndefined();
        expect(generateDieline(drawingForMaterial(picked, 'corrugated-n')).bleed).toBe(5);
        expect(generateDieline(drawingForMaterial(picked, 'corrugated-custom')).bleed).toBe(5);
        expect(generateDieline(drawingForMaterial(picked, 'kraft-custom')).bleed).toBe(3);
    });

    it('starts custom stocks at their measured calipers and validates Custom White', () => {
        for (const [slug, thickness] of [['white-custom', 0.5], ['kraft-custom', 0.5],
            ['art-custom', 0.2], ['corrugated-custom', 1.5]] as const) {
            expect(withMaterialBoard({ ...base, thickness: 0.27 }, slug).thickness).toBe(thickness);
        }
        for (const thickness of [0.2, 0.5, 0.8]) {
            expect(validateParams({ ...base, thickness }, 'white-custom')).toEqual([]);
        }
    });

    it.each([
        // L, W, H, G, GG, sleeve height, tray width, overall width and height
        [2000, 241.6, 61, 15, 25, 639.97, 2313.46, 4323.97, 770.2],
        [341.6, 48.8, 48.8, 2, 13, 217.97, 580.26, 932.37, 322.8],
        [341.6, 2000, 61, 15, 45, 4176.77, 2301.9, 2654.01, 4287],
        [341.6, 241.6, 10.5, 12, 11, 524.97, 543.9, 896.01, 565.2],
        [341.6, 241.6, 241.6, 12, 45, 1021.17, 1371.46, 1723.57, 1489.6],
    ])('White 210 limit %s × %s × %s updates flaps and cut bounds', (length, width, depth, g, gg, sh, tw, ow, oh) => {
        const p = { ...base, length, width, depth, thickness: 0.27, measuredEditorStock: 'white-210g' };
        expect(validateParams(p)).toEqual([]);
        expect([drawerSideGlue(p), drawerSleeveGlue(p)]).toEqual([g, gg]);
        const net = generateDieline(p);
        const [sleeve, tray] = sheetBoxes(net);
        expect(sleeve.height).toBeCloseTo(sh, 3);
        expect(tray.width).toBeCloseTo(tw, 3);
        expect(net.overallSize.width).toBeCloseTo(ow, 3);
        expect(net.overallSize.height).toBeCloseTo(oh, 3);
    });

    it('matches the minimum length reported for White 210 at W241.6 H61', () => {
        const params = { ...base, length: 48.8, thickness: 0.27, measuredEditorStock: 'white-210g' };
        expect(drawerSideGlue(params)).toBe(2);
        const net = generateDieline(params);
        expect(designArea(net)).toEqual({ width: 395.57, height: 757.2 });
        expect(sheetBoxes(net).map(b => [b.width, b.height])).toEqual([[49.31, 639.97], [336.26, 529.06]]);
    });

    it('White 210 keeps the entered size and matches each mode sheet and arrows', () => {
        for (const [mode, width, height, sw, sh, tw, th] of [
            ['manufacture', 1001.17, 767.2, 342.11, 639.97, 649.06, 549.06],
            ['inside', 1091.01, 854.04, 382.95, 722.73, 698.06, 598.06],
            ['outer', 997.03, 761.44, 341.6, 635.77, 645.43, 544.62],
        ] as const) {
            const net = generateDieline({ ...base, thickness: 0.27, measuredEditorStock: 'white-210g', drawer128020SizeMode: mode });
            expect(designArea(net)).toEqual({ width, height });
            expect(sheetBoxes(net).map(b => [b.width, b.height])).toEqual([[sw, sh], [tw, th]]);
        }
    });

    it.each([
        [61, 0.7, 1001, 766.7, 342.8, 639.9, 648.2, 548.2],
        [62, 0.5, 1005.1, 771.2, 342.5, 642.2, 652.6, 552.6],
        [62, 0.6, 1005.1, 770.7, 342.7, 641.8, 652.4, 552.4],
        [62, 0.7, 1005, 770.7, 342.8, 641.9, 652.2, 552.2],
    ])('Custom White at H%s and %s mm updates both sets of arrows', (depth, thickness, width, height, sw, sh, tw, th) => {
        const net = generateDieline({ ...base, depth, thickness, measuredEditorStock: 'white-custom' });
        expect(designArea(net)).toEqual({ width, height });
        expect(sheetBoxes(net).map(b => [b.width, b.height])).toEqual([[sw, sh], [tw, th]]);
    });

    it('Custom White 0.6 mm keeps the measured sleeve height after the downward step', () => {
        const net = generateDieline({ ...base, thickness: 0.6, measuredEditorStock: 'white-custom' });
        const [sleeve, tray] = sheetBoxes(net);
        expect([sleeve.width, sleeve.height, tray.width]).toEqual([342.7, 639.8, 648.4]);
    });

    it('matches custom corrugated with simultaneous odd dimensions and caliper changes', () => {
        for (const [thickness, width, height, sw, sh, tw, th] of [
            [1.5, 1059.7, 762.75, 359.8, 617.7, 689.9, 556.3],
            [1.8, 1060, 765.3, 360.7, 627, 689.3, 555.7],
        ]) {
            const net = generateDieline({ ...base, length: 357.3, width: 223.7, depth: 67.9,
                thickness, measuredEditorStock: 'corrugated-custom' });
            expect(designArea(net)).toEqual({ width, height });
            expect(sheetBoxes(net).map(b => [b.width, b.height])).toEqual([[sw, sh], [tw, th]]);
        }
    });

    it('size modes reinterpret the entered size (live Pacdora 2026-12-28)', () => {
        // Same entered 341.6 x 241.6 x 61, white 350 g: Pacdora Outer
        // arrows sleeve 341.6 x 632.6, tray 642.1 x 540.6, L5 120;
        // Inner arrows sleeve 384.1 x 735.4, tray 700.2 x 600.2,
        // G 15 / GG 35 / L5 142. Manufacture entered directly at the
        // Inner effective size 383.2 x 283.2 x 62 also reads
        // G 15 / GG 35 (live 2026-12-28), proving the jump follows
        // effective size, not mode -- but its driver axis/threshold
        // are uncaptured, so geometry carries it only as an exact-
        // state anchor at that size/thickness. Every other size
        // (baseline/Outer/default asserted elsewhere) keeps 12/25.
        const outer = generateDieline({ ...base, drawer128020SizeMode: 'outer' });
        expect(sheetBoxes(outer).map(b => [b.part, b.width, b.height])).toEqual([
            ['sleeve', 341.6, 632.6], ['drawer', 642.1, 540.6],
        ]);
        const ear = (net: typeof outer) =>
            bounds([net.panels.find(p => p.id === 'drawer-back-inner-ear-left')!.polygon]).width;
        expect(ear(outer)).toBeCloseTo(120, 6);
        const inner = generateDieline({ ...base, drawer128020SizeMode: 'inside' });
        const [innerSleeve, innerTray] = sheetBoxes(inner);
        expect(innerSleeve.width).toBeCloseTo(384.1, 2);
        expect(innerSleeve.height).toBeCloseTo(735.4, 2); // Pacdora GG 35 anchor
        expect(innerTray.width).toBeCloseTo(700.2, 2); // Pacdora G 15 anchor
        expect(innerTray.height).toBeCloseTo(600.2, 2);
        expect(ear(inner)).toBeCloseTo(142, 6);
        // Manufacture entered at the same effective size: same anchor.
        const large = { ...base, length: 383.2, width: 283.2, depth: 62 };
        const [largeSleeve, largeTray] = sheetBoxes(generateDieline(large));
        expect([largeSleeve.width, largeSleeve.height]).toEqual([384.1, 735.4]);
        expect([largeTray.width, largeTray.height]).toEqual([700.2, 600.2]);
        expect(drawerSideGlue(large)).toBe(15);
        expect(drawerSleeveGlue(large)).toBe(35);
        // Large design area read live 2026-12-28: 1094.3 x 857.4
        // (sleeve stagger 122); Inner entered at the baseline is
        // the same effective state, so the same design area.
        // Known difference, NOT asserted as matching: Pacdora cut/
        // crease 6032.6 / 7556.61 vs local 6032.09 / 7564.15.
        expect(generateDieline(large).overallSize).toEqual({ width: 1094.3, height: 857.4 });
        expect(inner.overallSize).toEqual({ width: 1094.3, height: 857.4 });
        expect(innerSleeve.y).toBeCloseTo(122, 6);
        // Anchor is exact-state only: baseline and a near size keep
        // 12/25 until the band threshold is captured (no guessed law).
        expect(drawerSideGlue(base)).toBe(12);
        expect(drawerSleeveGlue(base)).toBe(25);
        expect(drawerSideGlue({ ...large, length: 383.1 })).toBe(12);
        expect(drawerSleeveGlue({ ...large, thickness: 0.27 })).toBe(25);
        expect(drawerSideGlue({ ...large, thickness: 0.27 })).toBe(12);
        // Single-axis reads from the baseline (live Pacdora
        // 2026-12-28, white 350 g): L-only and W-only each flip G
        // alone (15/25), D-only flips neither (12/25) -- G and GG
        // have different drivers; no general law is guessed.
        const lOnly = { ...base, length: 383.2 };
        const wOnly = { ...base, width: 283.2 };
        const dOnly = { ...base, depth: 62 };
        for (const p of [lOnly, wOnly]) {
            expect(drawerSideGlue(p)).toBe(15);
            expect(drawerSleeveGlue(p)).toBe(25);
        }
        expect(drawerSideGlue(dOnly)).toBe(12);
        expect(drawerSleeveGlue(dOnly)).toBe(25);
        // Sleeve height follows GG only, so L/W-only keep the
        // low-band sleeve stack; tray +6/+6 at G 15 is the existing
        // stack model output (Pacdora arrows uncaptured there).
        const [lSleeve, lTray] = sheetBoxes(generateDieline(lOnly));
        expect([lSleeve.width, lSleeve.height]).toEqual([384.1, 640.2]);
        expect([lTray.width, lTray.height]).toEqual([696.2, 554.6]);
        const [wSleeve, wTray] = sheetBoxes(generateDieline(wOnly));
        expect([wSleeve.width, wSleeve.height]).toEqual([342.5, 723.4]);
        expect([wTray.width, wTray.height]).toEqual([654.6, 596.2]);
        // Thickness/material change never rewrites the entered size
        // or mode: only the caliper snaps to the stock (Abdullah
        // thickness-change size check 2026-12-28). Geometry then
        // moves by the per-stock anchors/offsets asserted above.
        for (const mode of ['manufacture', 'inside', 'outer'] as const) {
            const entered = { ...base, drawer128020SizeMode: mode };
            const thinner = withMaterialBoard(entered, 'white-210g');
            expect(thinner).toMatchObject({
                length: 341.6, width: 241.6, depth: 61,
                thickness: 0.27, drawer128020SizeMode: mode,
            });
            const thicker = withMaterialBoard(thinner, 'white-350g');
            expect(thicker).toMatchObject({
                length: 341.6, width: 241.6, depth: 61,
                thickness: 0.5, drawer128020SizeMode: mode,
            });
        }
    });

    it('depth 62 thickness change keeps Pacdora sizes (live 2026-12-28)', () => {
        // Manufacture entered 341.6 x 241.6 x 62 (depth 62, not the
        // 61 default), flap basic G 12 / GG 25 on both stocks.
        // White 350 g t 0.5 locked, bleed 3: inner 300 x 200 x 61,
        // outer 342.5 x 244 x 63.4, design 1005.1 x 771.2.
        // E-flute t 1.5 (range 1.1-2), bleed 5: inner
        // 296.6 x 196.6 x 59, outer 344.1 x 248.6 x 66, design
        // 1004.7 x 774.95. Design height is +4 vs depth 61 on both
        // stocks while sleeve height is +2, so the sleeve stagger
        // moves with depth (drawer.ts combinedH 4x depth term).
        // Known difference, NOT asserted as matching: Pacdora cut/
        // crease 5416.22 / 6724.61 (white) and 5427.57 / 6720.61
        // (E) vs local 5408.74 / 6720.15 and 5414.94 / 6722.55.
        const rows = [
            ['white-350g', 0.5, 3, 342.5, 642.2, 652.6, 552.6, 1005.1, 771.2,
                [300, 200, 61], [342.5, 244, 63.4]],
            ['corrugated-e', 1.5, 5, 344.1, 647.7, 650.6, 550.6, 1004.7, 774.95,
                [296.6, 196.6, 59], [344.1, 248.6, 66]],
        ] as const;
        for (const [stock, t, bleed, sw, sh, tw, th, ow, oh, inner, outer] of rows) {
            const p = { ...base, depth: 62, thickness: t, measuredEditorStock: stock };
            const net = generateDieline(p);
            const [sleeve, tray] = sheetBoxes(net);
            expect(sleeve.width, stock).toBeCloseTo(sw, 2);
            expect(sleeve.height, stock).toBeCloseTo(sh, 2);
            expect(tray.width, stock).toBeCloseTo(tw, 2);
            expect(tray.height, stock).toBeCloseTo(th, 2);
            expect(tray.x - (sleeve.x + sleeve.width), stock).toBeCloseTo(10, 6);
            expect(net.overallSize.width, stock).toBeCloseTo(ow, 2);
            expect(net.overallSize.height, stock).toBeCloseTo(oh, 2);
            expect(net.bleed, stock).toBe(bleed);
            expect(drawerSideGlue(p), stock).toBe(12);
            expect(drawerSleeveGlue(p), stock).toBe(25);
            const size = (mode: 'inside' | 'outer') =>
                drawerGift128020SizeOffset(t, mode).map((v, i) => [341.6, 241.6, 62][i] + v);
            size('inside').forEach((v, i) => expect(v, stock).toBeCloseTo(inner[i], 2));
            size('outer').forEach((v, i) => expect(v, stock).toBeCloseTo(outer[i], 2));
        }
        expect(thicknessRange(base, 'white-350g')).toEqual({ min: 0.5, max: 0.5, fixed: true });
        expect(thicknessRange(base, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
    });

    it('material argument carries the bleed class and safe outlines are unique', () => {
        // t 0.8 is both custom paper (0.2-0.8) and custom corrugated
        // (0.8-3) territory: with no measured slug in the params, the
        // material argument alone must decide paper bleed 3 vs
        // corrugated bleed 5 in the generated (exported) result.
        const t08 = { ...base, thickness: 0.8 };
        expect(generateDieline(t08, 'corrugated-custom').bleed).toBe(5);
        expect(generateDieline(t08, 'corrugated-n').bleed).toBe(5);
        expect(generateDieline(t08, 'kraft-custom').bleed).toBe(3);
        // A colour material keeps the measured stock's bleed class.
        expect(generateDieline(
            { ...t08, measuredEditorStock: 'corrugated-custom' }, '#aabbcc').bleed).toBe(5);
        // Tray side walls and their corner panels share a bbox, so
        // their safe insets coincide; the Safe layer must carry each
        // outline once (30 subpaths with duplicates -> 26 unique).
        const white210 = generateDieline(
            { ...base, thickness: 0.27, measuredEditorStock: 'white-210g' });
        const subpaths = white210.safePath.split(/(?=M)/).map((s) => s.trim()).filter(Boolean);
        expect(new Set(subpaths).size).toBe(subpaths.length);
        expect(subpaths.length).toBe(26);
        // extractPart rebuilds the safe path per piece, so the same
        // duplicates must not come back there (drawer part was 25
        // subpaths / 21 unique, sleeve 5 / 5). Trim before comparing:
        // space-joined subpaths differ only by a trailing space, which
        // once hid a duplicate outline in last position.
        for (const [part, count] of [['drawer', 21], ['sleeve', 5]] as const) {
            const partSubpaths = extractPart(white210, part).safePath
                .split(/(?=M)/).map((s) => s.trim()).filter(Boolean);
            expect(new Set(partSubpaths).size, part).toBe(partSubpaths.length);
            expect(partSubpaths.length, part).toBe(count);
        }
    });
});
