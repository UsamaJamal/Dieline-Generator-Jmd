import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';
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
        const report = compareDielineDxf(
            readFileSync('resources/js/fixtures/dielines/buckle-lock-mailer-156410-150x132x82-e-flute-1.5mm-reference.dxf', 'utf8'),
            dielineToDxf(sheet),
            0.02,
        );
        expect(report.layers).toMatchObject({
            cut: { status: 'sampled match' },
            crease: { status: 'sampled match' },
            bleed: { status: 'sampled match' },
        });
        expect(sheet.overallSize).toEqual({ width: 495, height: 539 });
        expect(sheet.creasePaths).toHaveLength(19);
        expect(sheet.panels).toHaveLength(20);
        expect(sheet.bleed).toBe(5);
        // Bleed outline sits 5 mm past the cut on every side.
        const bleedPts = [...sheet.bleedPath.matchAll(/-?\d+\.\d+/g)].map((m) => Number(m[0]));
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

    it('lists materials like the corrugated mailers, greyed shown disabled, no extra grades', () => {
        for (const slug of ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g',
            'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
            'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', 'corrugated-custom']) {
            expect(boxStock(params, slug), slug).toBe('on');
        }
        // Greyed on Pacdora's mailer pattern: shown, not selectable.
        for (const slug of ['kraft-120g', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab',
            'corrugated-ac', 'corrugated-aa', 'corrugated-bcb', 'corrugated-bac',
            'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']) {
            expect(boxStock(params, slug), slug).toBe('greyed');
        }
        // Grades Pacdora does not list must not show at all.
        for (const slug of ['kraft-200g', 'kraft-300g', 'kraft-400g', 'art-157g', 'transparent']) {
            expect(boxStock(params, slug), slug).toBe('none');
        }
    });

    // Overall by caliper follows the stepped grid g = max(0.5, round(t
    // to 0.5)): width 498−2g, height 540.5−g at the default size/flaps.
    // Exact only at E-flute t=1.5 (DXF); the rest is interpolation.
    it.each([
        ['corrugated-n', 1, 496, 539.5], ['corrugated-f', 1.2, 496, 539.5],
        ['corrugated-e', 1.5, 495, 539], ['corrugated-b', 3, 492, 537.5],
        ['corrugated-c', 4, 490, 536.5], ['corrugated-be', 4, 490, 536.5],
        ['corrugated-a', 5, 488, 535.5], ['white-350g', 0.5, 497, 540],
    ] as const)('cuts %s t=%s at %s × %s (stepped grid)', (slug, thickness, width, height) => {
        const sheet = generateDieline({ ...drawingForMaterial(params, slug), thickness });
        expect(sheet.overallSize.width).toBeCloseTo(width, 6);
        expect(sheet.overallSize.height).toBeCloseTo(height, 6);
        expect(sheet.bleed).toBe(slug.startsWith('corrugated-') ? 5 : 3);
    });

    it('regenerates on thickness decreased and increased inside a flute', () => {
        const cutAt = (slug: string, thickness: number) =>
            generateDieline({ ...drawingForMaterial(params, slug), thickness }).cutPath;
        // E-flute range 1.1–2: the grid steps at 1.25 and 1.75.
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
            ['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42], ['white-350g', 0.5], ['white-400g', 0.55],
            ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
            ['art-200g', 0.2], ['art-350g', 0.32],
            ['white-custom', 0.2], ['white-custom', 0.5], ['white-custom', 0.8],
            ['kraft-custom', 0.2], ['kraft-custom', 0.5], ['kraft-custom', 0.8],
            ['art-custom', 0.2], ['art-custom', 0.35], ['art-custom', 0.5],
            ['corrugated-custom', 0.8], ['corrugated-custom', 2.9], ['corrugated-custom', 5],
        ];
        for (const [slug, lo, hi] of [['corrugated-n', 0.8, 1], ['corrugated-f', 1, 1.2],
            ['corrugated-e', 1.1, 2], ['corrugated-b', 2.5, 3], ['corrugated-c', 3.5, 4],
            ['corrugated-be', 4, 5], ['corrugated-a', 4.5, 5]] as const) {
            stocks.push([slug, lo], [slug, (lo + hi) / 2], [slug, hi]);
        }
        for (const [slug, thickness] of stocks) {
            const sized = { ...drawingForMaterial(params, slug), thickness };
            const sheet = generateDieline(sized);
            expect([sheet.overallSize.width, sheet.overallSize.height].every(Number.isFinite), `${slug} t${thickness}`).toBe(true);
            expect(sheet.bleed, slug).toBe(slug.startsWith('corrugated-') ? 5 : 3);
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
        expect(canvas).toContain("source.params.style === 'buckle-lock-mailer'");
        expect(canvas).toContain('source.params.flapSizes.bleed === undefined');
        // Lock-tab panel follows the DXF r8 corner arcs, not a chord.
        const tab = generateBuckleLockMailer(params).panels.find((p) => p.id === 'lock-tab')!;
        expect(tab.polygon.length).toBeGreaterThanOrEqual(12);
        expect(Math.min(...tab.polygon.map((q) => q.y))).toBeCloseTo(0, 6);
    });

    it('exports SVG and DXF at the sheet size', () => {
        const sheet = generateDieline(params);
        expect(dielineToSvg(sheet)).toContain('495');
        const dxf = dielineToDxf(sheet);
        expect(dxf).toContain('\n8\nBLEED\n');
        expect(dxf).toContain('539');
    });
});
