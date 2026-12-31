import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { MATERIAL_COLORS, registerMaterials } from '../three/materials';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { boxStock } from '../three/boxStock';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, styleOrientation, toWorld } from '../three/foldTree';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, resolveFlaps } from './flaps';
import { bounds, centroid } from './geometry';
import { generateDieline } from './index';
import { generateBuckleLockMailer } from './styles/buckle-lock-mailer';

// Pacdora 156410 default: 150 × 132 × 82 mm Manufacture, E-flute 1.5 mm,
// inner 147 × 129 × 80.5, outer 153 × 135 × 85, overall 495 × 539.
const params: BoxParams = {
    style: 'buckle-lock-mailer', construction: 'corrugated', length: 150, width: 132,
    depth: 82, thickness: 1.5, unit: 'mm', flapSizes: { standard: true },
};

describe('buckle-lock mailer 156410', () => {
    it('matches the Pacdora DXF cut, crease and bleed layers both ways', { timeout: 30000 }, () => {
        const sheet = generateDieline(params);
        const compare = (tolerance: number) => compareDielineDxf(
            readFileSync('resources/js/fixtures/dielines/buckle-lock-mailer-156410-150x132x82-e-flute-1.5mm-reference.dxf', 'utf8'),
            dielineToDxf(sheet),
            tolerance,
        ).layers;
        expect(compare(0.02)).toMatchObject({ cut: { status: 'sampled match' }, crease: { status: 'sampled match' } });
        // The bleed is our own offset of the cut at every size; Pacdora rounds its corners a little differently.
        expect(compare(0.1)).toMatchObject({ bleed: { status: 'sampled match' } });
        expect(sheet.overallSize).toEqual({ width: 495, height: 539 });
        expect(sheet.creasePaths).toHaveLength(19);
        expect(sheet.panels).toHaveLength(20);
        expect(sheet.bleed).toBe(5);
        // Bleed outline sits 5 mm past the cut on every side.
        const bleedPts = [...sheet.bleedPath.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
        const bleedX = bleedPts.filter((_, i) => i % 2 === 0);
        const bleedY = bleedPts.filter((_, i) => i % 2 === 1);
        expect(Math.min(...bleedX)).toBeCloseTo(-5, 3);
        expect(Math.max(...bleedX)).toBeCloseTo(500, 3);
        expect(Math.min(...bleedY)).toBeCloseTo(-5, 3);
        expect(Math.max(...bleedY)).toBeCloseTo(544, 3);
        const base = bounds([sheet.panels.find((p) => p.id === 'base')!.polygon]);
        expect(base.width).toBeCloseTo(150, 6);
        expect(base.height).toBeCloseTo(132, 6);
    });

    it('opens from the catalogue preset at the measured size and stock', () => {
        const preset = catalogueMeasurement(
            { ...params, flapSizes: undefined }, 'buckle-lock-mailer-156410',
        )!;
        expect(preset.material).toBe('corrugated-e');
        expect(preset.params).toMatchObject({ length: 150, width: 132, depth: 82, thickness: 1.5 });
        expect(isManufactureTemplate(preset.params)).toBe(true);
        expect(generateDieline(preset.params).overallSize).toEqual({ width: 495, height: 539 });
    });

    it('shows the flap Details with blue-label arrows on their features', () => {
        const result = generateBuckleLockMailer(params);
        const places = boxFlapPlaces(result, params, 4, () => 2);
        const fields = flapFields(params);
        for (const key of ['wing', 'cornerFlap', 'lidDepth', 'lidFlap', 'tuck', 'lidTabWidth',
            'slotLength', 'slotHeight', 'innerWall', 'foldOffset', 'bleed'] as const) {
            const line = places[key]!()!.line!;
            expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y), key)
                .toBeCloseTo(fields[key].value, 1);
        }
        expect(fields.wing.value).toBe(80.5);
        expect(fields.cornerFlap.value).toBe(93);
        expect(fields.lidDepth.value).toBe(123.5);
        expect(fields.bleed.value).toBe(5);
        // Dimension lines inside the panels: L and W on the base, D on the back wall.
        const dims = pickBasicDimensions(result, 'outside', params);
        expect(dims.map((d) => d.valueMm)).toEqual(expect.arrayContaining([150, 132, 82]));
        // Large overall dimension lines match Pacdora's 495 × 539.
        const overall = buildOverallDimensionSpecs(result, 'outside');
        expect(overall.map((d) => d.valueMm)).toEqual(expect.arrayContaining([495, 539]));
    });

    it.each([
        ['wing', 70], ['cornerFlap', 96], ['lidDepth', 110], ['lidFlap', 28], ['tuck', 26],
        ['lidTabWidth', 40], ['slotLength', 44], ['slotHeight', 3.5], ['innerWall', 45], ['foldOffset', 14],
    ] as const)('regenerates the cut when %s changes', (key, value) => {
        const changed = generateBuckleLockMailer({ ...params, flapSizes: { standard: true, [key]: value } });
        expect(changed.cutPath).not.toBe(generateBuckleLockMailer(params).cutPath);
        expect(changed.cutPath).not.toContain('NaN');
    });

    it('measures the sheet to the corner flaps where they reach past the buckle wings', () => {
        const wide = { ...params, length: 400, width: 400, depth: 82, thickness: 0.33, construction: 'folding' as const, flapSizes: undefined };
        const result = generateDieline(wide);
        const xs = result.panels.flatMap((p) => p.polygon.map((q) => q.x));
        expect(Math.min(...xs)).toBeCloseTo(0, 6);
        expect(result.overallSize.width).toBeCloseTo(Math.max(...xs), 1);
        const across = buildOverallDimensionSpecs(result, 'outside').find((d) => d.orientation === 'horizontal')!;
        expect([across.x1, across.x2]).toEqual([0, result.overallSize.width]);
        expect(result.overallSize.width).toBeGreaterThan(950);
    });

    it('lists materials as live on Pacdora: white, art, kraft + N/F/E/B on, kraft 120 g and C+ greyed', () => {
        for (const slug of ['kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom']) {
            expect(boxStock(params, slug), slug).toBe('on');
        }
        // White and art select too (live 2026-12-31, against the greyed of 2026-12-28).
        for (const slug of ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g',
            'white-custom', 'art-200g', 'art-350g', 'art-custom']) {
            expect(boxStock(params, slug), slug).toBe('on');
        }
        // Shown greyed, not selectable, not hidden (live 2026-12-28).
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc',
            'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac',
            'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']) {
            expect(boxStock(params, slug), slug).toBe('greyed');
        }
        // Grades Pacdora does not list must not show at all.
        for (const slug of ['kraft-200g', 'kraft-300g', 'kraft-400g', 'art-157g', 'transparent']) {
            expect(boxStock(params, slug), slug).toBe('none');
        }
    });

    // Overall live/DXF 2026-12-28: wing D−t, spine 5 below t=1.1 and
    // 10 above, so width 488−2t / 498−2t with the jump at t=1.1.
    // Height 540−3t at t=0.2, 539.5−3t across kraft grades, 539−3t
    // at t=0.8, 545−4t on thick board. Bleed 5 on kraft too. 1.1 and 1.2 mm by the drawings read
    // 2026-12-30 (540.7 and 540.4, not the 540.6 and 540.2 the formula gave).
    it.each([
        ['kraft-190g', 0.26, 487.48, 538.72], ['kraft-250g', 0.33, 487.34, 538.51],
        ['kraft-350g', 0.46, 487.08, 538.12], ['kraft-custom', 0.2, 487.6, 539.4],
        ['kraft-custom', 0.5, 487, 538], ['kraft-custom', 0.6, 486.8, 537.7],
        ['kraft-custom', 0.7, 486.6, 537.4], ['kraft-custom', 0.8, 486.4, 536.6],
        ['corrugated-n', 0.8, 486.4, 536.6], ['corrugated-n', 1, 486, 536],
        ['corrugated-f', 1, 486, 536], ['corrugated-f', 1.2, 495.6, 540.4],
        ['corrugated-e', 1.1, 495.8, 540.7], ['corrugated-e', 1.5, 495, 539],
        ['corrugated-e', 2, 494, 537], ['corrugated-b', 2.5, 493, 535],
        ['corrugated-b', 3, 492, 533], ['corrugated-custom', 0.8, 486.4, 536.6],
        ['corrugated-custom', 3, 492, 533],
    ] as const)('cuts %s t=%s at %s × %s (Pacdora overall)', (slug, thickness, width, height) => {
        const sheet = generateDieline({ ...drawingForMaterial(params, slug), thickness });
        expect(sheet.overallSize.width).toBeCloseTo(width, 6);
        expect(sheet.overallSize.height).toBeCloseTo(height, 6);
        expect(sheet.bleed).toBe(5);
    });

    it('regenerates on thickness decreased and increased inside a flute', () => {
        const cutAt = (slug: string, thickness: number) =>
            generateDieline({ ...drawingForMaterial(params, slug), thickness }).cutPath;
        // E-flute range 1.1–2 and the spine jump at t=1.1.
        expect(cutAt('corrugated-e', 1.1)).not.toBe(cutAt('corrugated-e', 1.5));
        expect(cutAt('corrugated-e', 2)).not.toBe(cutAt('corrugated-e', 1.5));
        const noBleed = generateBuckleLockMailer({ ...params, flapSizes: { standard: true, bleed: 0 } });
        expect(noBleed.bleedPath).toBe('');
        expect(dielineToDxf(noBleed)).not.toContain('\n8\nBLEED\n');
    });

    // Local checklist sweep (not Pacdora parity): every enabled grade,
    // flute range end/middle and custom range end/middle regenerates a
    // finite sheet of the same structure, open/mid/closed.
    it('regenerates finite sheets for every grade, flute extreme and custom caliper', { timeout: 60000 }, () => {
        const stocks: [string, number][] = [
            ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
            ['kraft-custom', 0.2], ['kraft-custom', 0.5], ['kraft-custom', 0.8],
            ['corrugated-custom', 0.8], ['corrugated-custom', 1.1], ['corrugated-custom', 3],
        ];
        for (const [slug, lo, hi] of [['corrugated-n', 0.8, 1], ['corrugated-f', 1, 1.2],
            ['corrugated-e', 1.1, 2], ['corrugated-b', 2.5, 3]] as const) {
            stocks.push([slug, lo], [slug, (lo + hi) / 2], [slug, hi]);
        }
        for (const [slug, thickness] of stocks) {
            const sized = { ...drawingForMaterial(params, slug), thickness };
            const sheet = generateDieline(sized);
            expect([sheet.overallSize.width, sheet.overallSize.height].every(Number.isFinite), `${slug} t${thickness}`).toBe(true);
            expect(sheet.bleed, slug).toBe(5);
            expect(sheet.panels, slug).toHaveLength(20);
            expect(sheet.creasePaths, slug).toHaveLength(19);
            expect(sheet.cutPath, slug).not.toContain('NaN');
            expect(sheet.bleedPath, slug).not.toContain('NaN');
            for (const progress of [0, 0.5, 1]) {
                const box = foldedBounds(sheet.panels, progress, styleOrientation(sized.style));
                expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]
                    .every(Number.isFinite), `${slug} t${thickness} fold ${progress}`).toBe(true);
            }
        }
    });

    // Local size sweep (not Pacdora parity): small/large/odd L/W/H stay
    // finite with the same structure, open/mid/closed.
    it('stays finite across small, large and odd L/W/H', { timeout: 60000 }, () => {
        const sizes: [number, number, number][] = [
            [90, 80, 50], [225, 198, 123], [150, 132, 82],
        ];
        for (const length of [101, 137, 187, 241, 307]) sizes.push([length, 132, 82]);
        for (const width of [83, 107, 163, 211]) sizes.push([150, width, 82]);
        for (const depth of [47, 63, 109, 151]) sizes.push([150, 132, depth]);
        sizes.push([263, 197, 63], [121, 211, 109]);
        for (const [length, width, depth] of sizes) {
            const sized = { ...params, length, width, depth };
            const sheet = generateBuckleLockMailer(sized);
            expect(sheet.panels, `${length}x${width}x${depth}`).toHaveLength(20);
            expect(sheet.creasePaths).toHaveLength(19);
            expect(sheet.cutPath).not.toContain('NaN');
            expect(sheet.bleedPath).not.toContain('NaN');
            // Overall follows the sheet formula at the resolved flaps.
            const f = resolveFlaps(sized);
            expect(sheet.overallSize.width).toBeCloseTo(2 * (f.wing + f.foldOffset + depth) + length, 6);
            for (const progress of [0, 0.5, 1]) {
                const box = foldedBounds(sheet.panels, progress, styleOrientation(sized.style));
                expect([box.min.x, box.max.x, box.min.y, box.max.y, box.min.z, box.max.z]
                    .every(Number.isFinite), `${length}x${width}x${depth} fold ${progress}`).toBe(true);
            }
        }
    });

    it('folds shut: wings over the top, lid over them, tab down at the front', () => {
        const result = generateBuckleLockMailer(params);
        const tree = buildFoldTree(result.panels);
        const at = (id: string, progress: number) => {
            const panel = result.panels.find((p) => p.id === id)!;
            return toWorld(centroid(panel.polygon)).applyMatrix4(panelMatrices(tree, progress).get(id)!);
        };
        expect(at('lid', 0).y).toBeCloseTo(0);
        expect(at('left-wing', 0).y).toBeCloseTo(0);
        // Closed: lid on top of the box, wings just under it, front
        // inner panel inside the front wall, tab below the lid edge.
        expect(at('lid', 1).y).toBeGreaterThan(params.depth - 10);
        expect(at('left-wing', 1).y).toBeGreaterThan(params.depth - 15);
        expect(at('left-wing', 1).y).toBeLessThan(at('lid', 1).y + 5);
        expect(at('front-inner', 1).y).toBeGreaterThan(0);
        expect(at('front-inner', 1).y).toBeLessThan(params.depth);
        expect(at('lock-tab', 1).y).toBeLessThan(at('lid', 1).y);
        const [piece] = buildAssembly(params.style, result, 1, params.thickness);
        const box = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
        expect([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite)).toBe(true);
        // Closed footprint is the box footprint, not the flat sheet.
        expect(box.max.x - box.min.x).toBeLessThan(params.length + 30);
        expect(box.max.z - box.min.z).toBeLessThan(params.width + 30);
    });

    it('white board covers to the bleed/cut lines in the editor', () => {
        // Screenshot 2026-12-28: panel a's arch and the bleed band showed
        // grey because the standard preset suppressed the bleed fill.
        const canvas = readFileSync('resources/js/components/editor/DielineCanvas.tsx', 'utf8');
        // White cover is universal now (every dieline, no whitelist).
        expect(canvas).toContain('const bleedArea = result.bleedPath ?');
        expect(canvas).not.toContain('ownBleed');
        // Lock-tab panel follows the DXF r8 corner arcs, not a chord.
        const tab = generateBuckleLockMailer(params).panels.find((p) => p.id === 'lock-tab')!;
        expect(tab.polygon.length).toBeGreaterThanOrEqual(12);
        expect(Math.min(...tab.polygon.map((q) => q.y))).toBeCloseTo(0, 6);
    });

    it('bleed is one closed outline so the white fill reaches the blue line', () => {
        // Screenshot 2026-12-28 (d7ef12e9): grey gaps inside the blue
        // cut line at the lock-tab root and corner reliefs. The DXF
        // bleed segments were emitted as ~100 open subpaths, so the
        // editor fill closed each segment alone instead of covering
        // the board. Every selectable stock/thickness must give one
        // closed loop enclosing those gap points.
        const inside = (path: string, x: number, y: number) => {
            const pts = [...path.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)]
                .map((m) => [Number(m[1]), Number(m[2])] as const);
            let hit = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const [xi, yi] = pts[i], [xj, yj] = pts[j];
                if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
            }
            return hit;
        };
        const stocks: [string, number][] = [
            ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
            ['kraft-custom', 0.2], ['kraft-custom', 0.5], ['kraft-custom', 0.8],
            ['corrugated-n', 0.8], ['corrugated-n', 1], ['corrugated-f', 1],
            ['corrugated-f', 1.2], ['corrugated-e', 1.1], ['corrugated-e', 1.5],
            ['corrugated-e', 2], ['corrugated-b', 2.5], ['corrugated-b', 3],
            ['corrugated-custom', 0.8], ['corrugated-custom', 3],
        ];
        for (const [slug, thickness] of stocks) {
            const sheet = generateDieline({ ...drawingForMaterial(params, slug), thickness });
            const label = `${slug} t${thickness}`;
            expect(sheet.bleedPath.match(/M/g), label).toHaveLength(1);
            expect(sheet.bleedPath.trim().endsWith('Z'), label).toBe(true);
            const cx = sheet.overallSize.width / 2;
            // Tab-root strip left/right of the lock tab (grey in the
            // screenshot) and the sheet centre are inside the outline.
            expect(inside(sheet.bleedPath, cx - 60, 25), label).toBe(true);
            expect(inside(sheet.bleedPath, cx + 60, 25), label).toBe(true);
            expect(inside(sheet.bleedPath, cx, sheet.overallSize.height / 2), label).toBe(true);
            // The notch above the lid flap stays outside the board.
            expect(inside(sheet.bleedPath, cx - 110, 10), label).toBe(false);
        }
    });

    it('offers every white and art grade in the picker, even if the library omits them', () => {
        // User 2026-12-29: white/art options were not showing at all.
        // Pacdora offers both (live 2026-12-31); they must never vanish,
        // including when the admin library list lacks those grades.
        const check = () => {
            const groups = pickerMaterialGroups(params);
            const white = groups.find((g) => g.group === 'White Paperboard')!;
            const art = groups.find((g) => g.group === 'Art Paper')!;
            expect(white.items.map((i) => i.value)).toEqual(expect.arrayContaining(
                ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom']));
            expect(art.items.map((i) => i.value)).toEqual(expect.arrayContaining(
                ['art-200g', 'art-350g', 'art-custom']));
            expect([...white.items, ...art.items].every((i) => !i.disabled)).toBe(true);
        };
        check();
        registerMaterials([{ slug: 'kraft-350g', ...MATERIAL_COLORS['kraft-350g'] }]);
        try { check(); } finally { registerMaterials([]); }
        // Overall label keeps Pacdora fractions on every stock.
        expect(formatSheetStatSize('buckle-lock-mailer-156410', { width: 487.48, height: 538.72 }))
            .toBe('487.48 × 538.72');
    });

    it('exports SVG and DXF at the sheet size', () => {
        const sheet = generateDieline(params);
        expect(dielineToSvg(sheet)).toContain('495');
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('\n8\nBLEED\n');
        expect(dxf).toContain('539');
    });
});
