import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { bounds, centroid } from './geometry';
import { generateDieline } from './index';
import { generateFlipTopHandle } from './styles/flip-top-handle';

// Pacdora 156200 default: 305 × 205.5 × 100.5 mm, E-flute 1.5 mm.
const params: BoxParams = {
    style: 'flip-top-handle', construction: 'corrugated', length: 305, width: 205.5,
    depth: 100.5, thickness: 1.5, unit: 'mm', flapSizes: { standard: true },
};

describe('flip top box with handle 156200', () => {
    it('matches the Pacdora DXF cut, crease and bleed layers both ways', { timeout: 30000 }, () => {
        const sheet = generateDieline(params);
        const report = compareDielineDxf(
            readFileSync('resources/js/fixtures/dielines/flip-top-handle-156200-305x205.5x100.5-e-flute-1.5mm-reference.dxf', 'utf8'),
            dielineToDxf(sheet),
            0.02,
        );
        expect(report.layers).toMatchObject({
            cut: { status: 'sampled match' },
            crease: { status: 'sampled match' },
            bleed: { status: 'sampled match' },
        });
        expect(sheet.overallSize).toEqual({ width: 566, height: 842.5 });
        expect(sheet.creasePaths).toHaveLength(24);
    });

    // Pacdora DXFs at 0.6× and 1.5× the default size (E-flute 1.5 mm,
    // 2026-12-24; fixtures are the exports' ENTITIES sections). Neither
    // is a uniform scaling: rim/handle/hole/tab cap at the standard
    // size, handle length is D+4, corner panel round(0.4W) wide.
    it.each([
        {
            name: 'small', length: 183, width: 123.3, depth: 60.3,
            fixture: 'flip-top-handle-156200-183x123.3x60.3-e-flute-1.5mm-reference.dxf',
            overall: { width: 339.6, height: 515.3 }, baseLeft: 78.3,
            flaps: { handleWidth: 122, handleHeight: 64.3, hangHoleWidth: 92, hangHoleHeight: 34,
                slotHeight: 6, tuck: 23, lidTabWidth: 46, cornerFlap: 46, dust: 18, innerWall: 54.8, bleed: 5 },
            handleBounds: { minX: 97.8, width: 144, height: 64.3 }, cornerWidth: 49,
        },
        {
            name: 'large', length: 457.5, width: 308.25, depth: 150.75,
            fixture: 'flip-top-handle-156200-457.5x308.25x150.75-e-flute-1.5mm-reference.dxf',
            overall: { width: 819, height: 1249 }, baseLeft: 180.75,
            flaps: { handleWidth: 160, handleHeight: 154.75, hangHoleWidth: 120, hangHoleHeight: 44,
                slotHeight: 6, tuck: 25, lidTabWidth: 50, cornerFlap: 120, dust: 30, innerWall: 145.25, bleed: 5 },
            handleBounds: { minX: 307.5, width: 204, height: 154.75 }, cornerWidth: 123,
        },
    ])('matches the Pacdora DXF at the $name size, overall and anchors', { timeout: 30000 }, (size) => {
        const sized: BoxParams = { ...params, length: size.length, width: size.width, depth: size.depth };
        const sheet = generateFlipTopHandle(sized);
        const report = compareDielineDxf(
            readFileSync(`resources/js/fixtures/dielines/${size.fixture}`, 'utf8'),
            dielineToDxf(sheet),
            0.02,
        );
        expect(report.layers).toMatchObject({
            cut: { status: 'sampled match' },
            crease: { status: 'sampled match' },
            bleed: { status: 'sampled match' },
        });
        expect(sheet.overallSize.width).toBeCloseTo(size.overall.width, 6);
        expect(sheet.overallSize.height).toBeCloseTo(size.overall.height, 6);
        const resolved = resolveFlaps(sized);
        for (const [key, value] of Object.entries(size.flaps)) {
            expect(resolved[key as keyof typeof size.flaps], key).toBeCloseTo(value, 6);
        }
        const panelBounds = (id: string) => bounds([sheet.panels.find((p) => p.id === id)!.polygon]);
        expect(panelBounds('base').minX).toBeCloseTo(size.baseLeft, 6);
        expect(panelBounds('base').width).toBeCloseTo(size.length, 6);
        expect(panelBounds('base').height).toBeCloseTo(size.width, 6);
        // Handle panel bounds include the side bulges (r11 small, r22 capped).
        expect(panelBounds('handle').minX).toBeCloseTo(size.handleBounds.minX, 6);
        expect(panelBounds('handle').width).toBeCloseTo(size.handleBounds.width, 6);
        expect(panelBounds('handle').height).toBeCloseTo(size.handleBounds.height, 6);
        expect(panelBounds('front-left-corner').width).toBeCloseTo(size.cornerWidth, 6);
        expect(panelBounds('left-rim').width).toBeCloseTo(size.flaps.dust, 6);
        expect(panelBounds('lock-tab').height).toBeCloseTo(size.flaps.tuck, 6);
        const slot = bounds([sheet.panels.find((p) => p.id === 'lid-front')!.holes![0]]);
        expect(slot.width).toBeCloseTo(size.flaps.handleWidth, 6);
        expect(slot.height).toBeCloseTo(size.flaps.slotHeight, 6);
        // Bleed stays 5 mm past the cut on every side at every size.
        const bleedPts = [...sheet.bleedPath.matchAll(/-?\d+\.\d+/g)].map((m) => Number(m[0]));
        const bleedX = bleedPts.filter((_, i) => i % 2 === 0);
        const bleedY = bleedPts.filter((_, i) => i % 2 === 1);
        expect(Math.min(...bleedX)).toBeCloseTo(-5, 3);
        expect(Math.max(...bleedX)).toBeCloseTo(size.overall.width + 5, 3);
        expect(Math.min(...bleedY)).toBeCloseTo(-5, 3);
        expect(Math.max(...bleedY)).toBeCloseTo(size.overall.height + 5, 3);
        // Flap Details labels measure their features at this size too.
        const places = boxFlapPlaces(sheet, sized, 4, () => 2);
        for (const key of Object.keys(size.flaps) as (keyof typeof size.flaps)[]) {
            const line = places[key]!()!.line!;
            expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y), key)
                .toBeCloseTo(size.flaps[key], 1);
        }
        const closed = foldedBounds(sheet.panels, 1, styleOrientation(sized.style));
        expect([closed.min.x, closed.max.x, closed.min.y, closed.max.y].every(Number.isFinite)).toBe(true);
    });

    it('opens from the catalogue preset at the measured size and stock', () => {
        const preset = catalogueMeasurement(
            { ...params, flapSizes: undefined }, 'flip-top-box-with-handle-156200',
        )!;
        expect(preset.material).toBe('corrugated-e');
        expect(preset.params).toMatchObject({ length: 305, width: 205.5, depth: 100.5, thickness: 1.5 });
        const base = bounds([generateDieline(preset.params).panels.find((p) => p.id === 'base')!.polygon]);
        expect(base.width).toBeCloseTo(305);
        expect(base.height).toBeCloseTo(205.5);
    });

    it('shows the flap Details with blue-label arrows on their features', () => {
        const result = generateFlipTopHandle(params);
        const places = boxFlapPlaces(result, params, 4, () => 2);
        const fields = flapFields(params);
        expect(flapGroups(params).map((g) => g.label)).toContain('Handle');
        for (const key of ['handleWidth', 'handleHeight', 'hangHoleWidth', 'hangHoleHeight', 'slotHeight',
            'tuck', 'lidTabWidth', 'cornerFlap', 'dust', 'innerWall', 'bleed'] as const) {
            const line = places[key]!()!.line!;
            expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y), key).toBeCloseTo(fields[key].value, 1);
        }
        expect(fields.handleWidth.value).toBe(160);
        expect(fields.bleed.value).toBe(5);
    });

    it.each([
        ['handleWidth', 140], ['handleHeight', 90], ['hangHoleWidth', 100], ['hangHoleHeight', 36],
        ['slotHeight', 8], ['tuck', 30], ['lidTabWidth', 60], ['cornerFlap', 70], ['dust', 25], ['innerWall', 85],
    ] as const)('regenerates the cut when %s changes', (key, value) => {
        const changed = generateFlipTopHandle({ ...params, flapSizes: { standard: true, [key]: value } });
        expect(changed.cutPath).not.toBe(generateFlipTopHandle(params).cutPath);
    });

    it('regenerates on thickness decreased and increased, and on paper bleed', () => {
        const sheet = (thickness: number, stock?: string) =>
            generateFlipTopHandle({ ...params, thickness, measuredEditorStock: stock });
        // Pacdora live 2026-12-26 (E-flute): t=1.1 cuts the same
        // 566 × 842.5 as the t=1.5 default; t=2 cuts 566 × 842.
        const eFlute = (thickness: number) =>
            generateDieline({ ...drawingForMaterial(params, 'corrugated-e'), thickness });
        for (const [thickness, height] of [[1.1, 842.5], [1.5, 842.5], [2, 842]] as const) {
            expect(eFlute(thickness).overallSize.width, `t${thickness}`).toBeCloseTo(566, 6);
            expect(eFlute(thickness).overallSize.height, `t${thickness}`).toBeCloseTo(height, 6);
        }
        expect(eFlute(1.1).bleed).toBe(5);
        expect(eFlute(2).bleed).toBe(5);
        expect(eFlute(1.1).cutPath).not.toBe(eFlute(1.5).cutPath);
        expect(eFlute(2).cutPath).not.toBe(eFlute(1.5).cutPath);
        // The cap is E-flute's: F-flute nominal t=1.2 still cuts 842.8.
        expect(generateDieline({ ...drawingForMaterial(params, 'corrugated-f'), thickness: 1.2 })
            .overallSize.height).toBeCloseTo(842.8, 6);
        // Paper bleed is 5 mm too (DXFs 2026-12-28 at t=0.27/0.35).
        expect(sheet(0.5, 'white-350g').bleed).toBe(5);
        expect(sheet(1.5, 'corrugated-e').bleed).toBe(5);
        const noBleed = generateFlipTopHandle({ ...params, flapSizes: { standard: true, bleed: 0 } });
        expect(noBleed.bleedPath).toBe('');
        expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
    });

    it('starts custom stocks at their category default even on a saved design (2026-12-29)', () => {
        // Without flapSizes.standard (saved design / after a flap edit),
        // white/kraft-custom used to clamp from the E-flute board to the
        // 0.8 top and cut 566 × 843.2; Pacdora starts custom paper at
        // 0.5 (566 × 841.5) and art-custom at 0.2 (566 × 841.8).
        const saved = { ...params, flapSizes: undefined };
        expect(catalogueCaliper(saved, 'white-custom')).toBe(.5);
        expect(catalogueCaliper(saved, 'kraft-custom')).toBe(.5);
        expect(catalogueCaliper(saved, 'art-custom')).toBe(.2);
        expect(catalogueCaliper(saved, 'corrugated-custom')).toBe(1.5);
        for (const [slug, thickness, height] of [
            ['white-custom', .5, 841.5], ['kraft-custom', .5, 841.5], ['art-custom', .2, 841.8],
        ] as const) {
            const sheet = generateDieline({ ...drawingForMaterial(saved, slug), thickness });
            expect(sheet.overallSize.width, slug).toBeCloseTo(566, 6);
            expect(sheet.overallSize.height, slug).toBeCloseTo(height, 6);
        }
        // The E-flute lid-front cap is the stock's: t=1.1 cuts 842.5 on a
        // saved design too (the stock must reach the generator).
        const eSaved = generateDieline({ ...drawingForMaterial(saved, 'corrugated-e'), thickness: 1.1 });
        expect(eSaved.overallSize.height).toBeCloseTo(842.5, 6);
    });

    it('greys out stock like the similar flip-top boxes', () => {
        for (const slug of ['white-210g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-350g',
            'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', 'corrugated-custom']) {
            expect(boxStock(params, slug), slug).toBe('on');
        }
        expect(boxStock(params, 'kraft-120g')).toBe('greyed');
        // Pacdora live: multiwall grades are listed greyed out, not hidden
        // and not selectable (audit 2026-12-27).
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac',
            'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa',
            'corrugated-aca', 'corrugated-aaa']) {
            expect(boxStock(params, slug), slug).toBe('greyed');
        }
    });

    it('folds shut with the handle concealed inside, under the lid', () => {
        const result = generateFlipTopHandle(params);
        const tree = buildFoldTree(result.panels);
        const at = (id: string, progress: number) => {
            const panel = result.panels.find((p) => p.id === id)!;
            return toWorld(centroid(panel.polygon)).applyMatrix4(panelMatrices(tree, progress).get(id)!);
        };
        expect(at('handle', 0).y).toBeCloseTo(0);
        expect(at('lid', 0).y).toBeCloseTo(0);
        // Closed (Pacdora live): lid on top of the box, handle folded
        // flat inside at its hinge height, well under the lid.
        expect(at('lid', 1).y).toBeGreaterThan(params.depth - 5);
        expect(at('handle', 1).y).toBeCloseTo(params.depth / 2, 0);
        expect(at('handle', 1).y).toBeLessThan(params.depth - 5);
        expect(at('front-inner', 1).y).toBeGreaterThan(0);
        expect(at('front-inner', 1).y).toBeLessThan(params.depth);
        const [piece] = buildAssembly(params.style, result, 1, params.thickness);
        const box = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
        expect([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite)).toBe(true);
    });

    it('exports SVG and DXF at the sheet size', () => {
        const sheet = generateDieline(params);
        expect(dielineToSvg(sheet)).toContain('566');
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('\n8\nBLEED\n');
        expect(dxf).toContain('842.5');
    });

    it('matches Pacdora overall on every flute (DXFs 2026-12-24)', () => {
        // N/F/E/B/C/BE/A + custom(E thickness): 566 wide, heights below.
        for (const [thickness, height] of [[1, 843], [1.2, 842.8], [1.5, 842.5], [3, 843], [4, 845], [4, 845], [5, 846]] as const) {
            const sheet = generateFlipTopHandle({ ...params, thickness });
            expect(sheet.overallSize.width, `t${thickness}`).toBeCloseTo(566, 6);
            expect(sheet.overallSize.height, `t${thickness}`).toBeCloseTo(height, 6);
            expect(sheet.bleed).toBe(5);
            const flat = foldedBounds(sheet.panels, 0, styleOrientation(params.style));
            const closed = foldedBounds(sheet.panels, 1, styleOrientation(params.style));
            expect([flat, closed].every((b) => [b.min.x, b.max.x, b.min.y, b.max.y].every(Number.isFinite))).toBe(true);
        }
        // BE-flute edited inside its 4–5 range: t=4.1 cuts 566 × 844.9
        // (Pacdora live 2026-12-28) — stepped hinge, lid allowance 5−t.
        const be = generateFlipTopHandle({ ...params, thickness: 4.1, measuredEditorStock: 'corrugated-be' });
        expect(be.overallSize.width).toBeCloseTo(566, 6);
        expect(be.overallSize.height).toBeCloseTo(844.9, 6);
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa']) {
            expect(boxStock(params, slug), slug).not.toBe('on');
        }
    });
});

describe('flip top handle 156200 paper and thin corrugated DXFs (2026-12-28)', () => {
    // Pacdora DXFs downloaded 2026-12-28 (sess-566529305), order not
    // recorded; each stock is identified by caliper from the lid
    // crease (backTop + W + t): t=0.27 and t=0.35 are the white
    // 210g/250g calipers, t=0.8 is corrugated-category geometry
    // (hinge 3, relief 1.5, tab root spline) at the N-flute/custom
    // minimum. Paper overall 566 × (842 − t), bleed 5, spine
    // 0.5/1/2, handle D+spine, hand hole 40+spine, slot 3/3/3.6.
    it.each([
        { slug: 'white-210g', thickness: 0.27, height: 841.73, handle: 101, hole: 40.5, slot: 3, inner: 99.73, corner: 80,
            fixture: 'flip-top-handle-156200-305x205.5x100.5-paper-0.27mm-reference.dxf' },
        { slug: 'white-250g', thickness: 0.35, height: 841.65, handle: 101.5, hole: 41, slot: 3, inner: 99.15, corner: 80,
            fixture: 'flip-top-handle-156200-305x205.5x100.5-paper-0.35mm-reference.dxf' },
        { slug: 'corrugated-n', thickness: 0.8, height: 843.2, handle: 102.5, hole: 42, slot: 3.6, inner: 97.7, corner: 79,
            fixture: 'flip-top-handle-156200-305x205.5x100.5-corrugated-0.8mm-reference.dxf' },
    ])('matches the Pacdora DXF edge to edge at $slug t=$thickness', { timeout: 30000 }, (stock) => {
        const sized = { ...drawingForMaterial(params, stock.slug), thickness: stock.thickness };
        const sheet = generateDieline(sized);
        const report = compareDielineDxf(
            readFileSync(`resources/js/fixtures/dielines/${stock.fixture}`, 'utf8'),
            dielineToDxf(sheet),
            0.02,
        );
        expect(report.layers).toMatchObject({
            cut: { status: 'sampled match' },
            crease: { status: 'sampled match' },
            bleed: { status: 'sampled match' },
        });
        expect(sheet.overallSize.width).toBeCloseTo(566, 6);
        expect(sheet.overallSize.height).toBeCloseTo(stock.height, 6);
        expect(sheet.bleed).toBe(5);
        expect(sheet.creasePaths).toHaveLength(24);
        const resolved = resolveFlaps(sized);
        expect(resolved.handleHeight).toBeCloseTo(stock.handle, 6);
        expect(resolved.hangHoleHeight).toBeCloseTo(stock.hole, 6);
        expect(resolved.slotHeight).toBeCloseTo(stock.slot, 6);
        expect(resolved.innerWall).toBeCloseTo(stock.inner, 6);
        expect(resolved.cornerFlap).toBeCloseTo(stock.corner, 6);
        expect(resolved.bleed).toBe(5);
        // Blue flap labels measure their features on paper/thin stock too.
        const places = boxFlapPlaces(sheet, sized, 4, () => 2);
        for (const key of ['handleWidth', 'handleHeight', 'hangHoleWidth', 'hangHoleHeight', 'slotHeight',
            'tuck', 'lidTabWidth', 'cornerFlap', 'dust', 'innerWall', 'bleed'] as const) {
            const line = places[key]!()!.line!;
            expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y), key)
                .toBeCloseTo(resolved[key], 1);
        }
    });

    // Local checklist sweep (not Pacdora parity): every enabled grade,
    // flute range end/middle and custom range end/middle regenerates
    // a finite sheet of the same structure, bleed 5 throughout.
    // Geometry between measured calipers is interpolation, unverified.
    it('regenerates finite sheets for every grade, flute extreme and custom caliper', { timeout: 60000 }, () => {
        const stocks: [string, number][] = [
            ['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42], ['white-350g', 0.5], ['white-400g', 0.55],
            ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
            ['art-200g', 0.2], ['art-350g', 0.32],
            ['white-custom', 0.2], ['white-custom', 0.5], ['white-custom', 0.8],
            ['kraft-custom', 0.2], ['kraft-custom', 0.5], ['kraft-custom', 0.8],
            ['art-custom', 0.2], ['art-custom', 0.35], ['art-custom', 0.5],
            ['corrugated-custom', 0.8], ['corrugated-custom', 2.9], ['corrugated-custom', 5],
        ];
        // Flute ranges (Pacdora, boxStock FLUTE_RANGE): min/mid/max.
        for (const [slug, lo, hi] of [['corrugated-n', 0.8, 1], ['corrugated-f', 1, 1.2],
            ['corrugated-e', 1.1, 2], ['corrugated-b', 2.5, 3], ['corrugated-c', 3.5, 4],
            ['corrugated-be', 4, 5], ['corrugated-a', 4.5, 5]] as const) {
            stocks.push([slug, lo], [slug, (lo + hi) / 2], [slug, hi]);
        }
        for (const [slug, thickness] of stocks) {
            const sized = { ...drawingForMaterial(params, slug), thickness };
            const sheet = generateDieline(sized);
            expect(sheet.overallSize.width, `${slug} t${thickness}`).toBeCloseTo(566, 6);
            expect(Number.isFinite(sheet.overallSize.height), `${slug} t${thickness}`).toBe(true);
            expect(sheet.bleed, slug).toBe(5);
            expect(sheet.panels, slug).toHaveLength(17);
            expect(sheet.creasePaths, slug).toHaveLength(24);
            expect(sheet.cutPath, slug).not.toContain('NaN');
            expect(sheet.bleedPath, slug).not.toContain('NaN');
            for (const progress of [0, 0.5, 1]) {
                const box = foldedBounds(sheet.panels, progress, styleOrientation(sized.style));
                expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]
                    .every(Number.isFinite), `${slug} t${thickness} fold ${progress}`).toBe(true);
            }
        }
        // Thickness aage-peeche inside a flute changes the cut.
        const cutAt = (slug: string, thickness: number) =>
            generateDieline({ ...drawingForMaterial(params, slug), thickness }).cutPath;
        for (const [slug, lo, hi] of [['white-custom', 0.2, 0.8], ['art-custom', 0.2, 0.5],
            ['corrugated-n', 0.8, 1], ['corrugated-a', 4.5, 5], ['corrugated-custom', 0.8, 5]] as const) {
            expect(cutAt(slug, lo), slug).not.toBe(cutAt(slug, (lo + hi) / 2));
            expect(cutAt(slug, hi), slug).not.toBe(cutAt(slug, (lo + hi) / 2));
        }
    });

    // Local size sweep (not Pacdora parity beyond the three measured
    // E-flute sizes): odd L/W/H values stay finite with the same
    // panel/crease structure, open/mid/closed.
    it('stays finite across an odd-value L/W/H sweep', { timeout: 60000 }, () => {
        const sizes: [number, number, number][] = [];
        for (const length of [123, 187, 241, 305, 389, 457, 523]) sizes.push([length, 205.5, 100.5]);
        for (const width of [97, 131, 205.5, 263, 317]) sizes.push([305, width, 100.5]);
        for (const depth of [37, 63, 100.5, 149, 211]) sizes.push([305, 205.5, depth]);
        sizes.push([151, 103, 51], [449, 307, 151], [263, 317, 63], [389, 131, 149]);
        for (const [length, width, depth] of sizes) {
            const sized = { ...params, length, width, depth };
            const sheet = generateFlipTopHandle(sized);
            expect(sheet.panels, `${length}x${width}x${depth}`).toHaveLength(17);
            expect(sheet.creasePaths).toHaveLength(24);
            expect(sheet.cutPath).not.toContain('NaN');
            expect(sheet.bleedPath).not.toContain('NaN');
            expect([sheet.overallSize.width, sheet.overallSize.height].every(Number.isFinite)).toBe(true);
            for (const progress of [0, 0.5, 1]) {
                const box = foldedBounds(sheet.panels, progress, styleOrientation(sized.style));
                expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]
                    .every(Number.isFinite), `${length}x${width}x${depth} fold ${progress}`).toBe(true);
            }
        }
    });
});
