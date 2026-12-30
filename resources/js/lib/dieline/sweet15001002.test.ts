import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds, generateDieline } from './index';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { mailerFlapSpecs } from './mailerFlaps';
import { isCreaseSized } from './size';
import { boxMaxThickness, boxStock, FLUTE_RANGE, PAPER_RANGE } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { dielineToSvg } from '../export/svg';
import { dielineToDxf } from '../export/dxf';

// Pacdora 15001002 Sweet Box, live inspection: Info shows Manufacture
// only (no inner/outer dimensions); manufacture 315 x 202 x 80,
// E-flute 1.5 mm (range 1.1-2) design 648 x 644, bleed 5, flaps N=81,
// K=2, DC=81.5, M=78.5, TRH=45; white 400 g (0.55 mm) design
// 638 x 644.05, M=79, TRH=46; art 350 g (0.32 mm) design 638 x 643.82,
// M=79.5, TRH=47; A-flute 5 mm (range 4.5-5) design 669 x 644, DC=82,
// M=75, TRH=43. Corrugated N/F/E/B/C/BE/A and custom enabled; BB, BC,
// AB, AC, AA, BCB, BAC, BAA, ACA, AAA and kraft 120 g disabled.
const sweet: BoxParams = {
    style: 'mailer',
    length: 315,
    width: 202,
    depth: 80,
    thickness: 1.5,
    unit: 'mm',
    construction: 'corrugated',
    options: { sweetBox: true },
};

const panelBounds = (params: BoxParams, id: string) => {
    const result = generateDieline(params);
    return { result, box: bounds([result.panels.find((panel) => panel.id === id)!.polygon]) };
};

describe('sweet box 15001002', () => {
    it('uses manufacture dimensions for the floor at the Pacdora default size', () => {
        const { result, box } = panelBounds(sweet, 'base');
        expect(box.width).toBeCloseTo(315);
        expect(box.height).toBeCloseTo(202);
        expect(result.sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
    });

    it('matches the Pacdora E-flute design area and bleed', () => {
        const result = generateDieline(sweet);
        expect(result.overallSize.width).toBeCloseTo(648);
        expect(result.overallSize.height).toBeCloseTo(644);
        expect(result.bleed).toBeCloseTo(5);
    });

    it('matches the Pacdora white 400 g design area', () => {
        const result = generateDieline({ ...sweet, thickness: 0.55, construction: 'folding' });
        expect(result.overallSize.width).toBeCloseTo(638);
        expect(result.overallSize.height).toBeCloseTo(644.05);
    });

    it('matches the Pacdora art 350 g design area', () => {
        const result = generateDieline({ ...sweet, thickness: 0.32, construction: 'folding' });
        expect(result.overallSize.width).toBeCloseTo(638);
        expect(result.overallSize.height).toBeCloseTo(643.82);
    });

    it('matches the Pacdora A-flute design area', () => {
        const result = generateDieline({ ...sweet, thickness: 5 });
        expect(result.overallSize.width).toBeCloseTo(669);
        expect(result.overallSize.height).toBeCloseTo(644);
    });

    it('has the Pacdora flap defaults in E-flute', () => {
        const specs = mailerFlapSpecs(sweet);
        expect(specs.mailerCorner.value).toBeCloseTo(81); // N
        expect(specs.mailerLockCount.value).toBe(2); // K
        expect(specs.mailerInner.value).toBeCloseTo(81.5); // DC
        expect(specs.mailerLidSide.value).toBeCloseTo(78.5); // M
        expect(specs.mailerFront.value).toBeCloseTo(45); // TRH
        expect(specs.bleed.value).toBeCloseTo(5);
    });

    it('steps DC, M and TRH with the board like Pacdora', () => {
        const paper = mailerFlapSpecs({ ...sweet, thickness: 0.55, construction: 'folding' });
        expect(paper.mailerLidSide.value).toBeCloseTo(79);
        expect(paper.mailerFront.value).toBeCloseTo(46);
        const art = mailerFlapSpecs({ ...sweet, thickness: 0.32, construction: 'folding' });
        expect(art.mailerInner.value).toBeCloseTo(81.5);
        expect(art.mailerLidSide.value).toBeCloseTo(79.5);
        expect(art.mailerFront.value).toBeCloseTo(47);
        const aFlute = mailerFlapSpecs({ ...sweet, thickness: 5 });
        expect(aFlute.mailerInner.value).toBeCloseTo(82);
        expect(aFlute.mailerLidSide.value).toBeCloseTo(75);
        expect(aFlute.mailerFront.value).toBeCloseTo(43);
    });

    // Every family's default caliper (LibrarySeeder / materials.ts). The
    // four live points above anchor the table; the rest follow the same
    // formulas and the measured 150010 profile of this cut (design width
    // and height there are 72 / 54 mm less, the depth difference), so
    // they are regression values, not separate Pacdora readings.
    it('changes design size and flaps with every material family', () => {
        const table: [string, number, number, number, number, number, number][] = [
            // slug, caliper, design W, design H, DC, M, TRH
            ['white-210g', 0.27, 638, 643.77, 81.5, 79.5, 47],
            ['white-250g', 0.35, 638, 643.85, 81.5, 79.5, 47],
            ['white-300g', 0.42, 638, 643.92, 81.5, 79.5, 46],
            ['white-350g', 0.5, 638, 644, 81.5, 79.5, 46],
            ['white-400g', 0.55, 638, 644.05, 81.5, 79, 46],
            ['kraft-190g', 0.26, 638, 643.76, 81.5, 79.5, 47],
            ['kraft-250g', 0.33, 638, 643.83, 81.5, 79.5, 47],
            ['kraft-350g', 0.46, 638, 643.96, 81.5, 79.5, 46],
            ['art-200g', 0.2, 638, 644.2, 81.5, 79.5, 47],
            ['art-350g', 0.32, 638, 643.82, 81.5, 79.5, 47],
            ['corrugated-n', 1, 645, 644, 81.5, 79, 46],
            ['corrugated-f', 1.2, 645, 644.2, 81.5, 78.5, 46],
            ['corrugated-e', 1.5, 648, 644, 81.5, 78.5, 45],
            ['corrugated-b', 3, 657, 644, 82, 77, 44],
            ['corrugated-c', 4, 663, 644, 82, 76, 44],
            ['corrugated-be', 4, 663, 644, 82, 76, 44],
            ['corrugated-a', 5, 669, 644, 82, 75, 43],
        ];
        for (const [slug, thickness, width, height, dc, m, trh] of table) {
            const params = { ...sweet, thickness };
            const result = generateDieline(params);
            expect(result.overallSize.width, slug).toBeCloseTo(width);
            expect(result.overallSize.height, slug).toBeCloseTo(height);
            expect(result.sizes?.knife, slug).toEqual({ length: 315, width: 202, depth: 80 });
            const specs = mailerFlapSpecs(params);
            expect(specs.mailerCorner.value, slug).toBeCloseTo(81); // N
            expect(specs.mailerLockCount.value, slug).toBe(2); // K
            expect(specs.mailerInner.value, slug).toBeCloseTo(dc);
            expect(specs.mailerLidSide.value, slug).toBeCloseTo(m);
            expect(specs.mailerFront.value, slug).toBeCloseTo(trh);
            expect(specs.bleed.value, slug).toBeCloseTo(5);
            expect(boxStock(sweet, slug), slug).toBe('on');
        }
    });

    it('keeps the small flap details on the 150010 profile per grade', () => {
        const at = (thickness: number) => mailerFlapSpecs({ ...sweet, thickness });
        expect(at(0.2).mailerTabDepth.value).toBeCloseTo(1.5); // art 200 g
        expect(at(0.2).mailerLidRelief.value).toBeCloseTo(0.6);
        expect(at(0.27).mailerLidRelief.value).toBeCloseTo(0.5); // white 210 g
        expect(at(0.42).mailerTabClearance.value).toBeCloseTo(2); // white 300 g
        expect(at(0.42).mailerFrontChamfer.value).toBeCloseTo(0.5);
        expect(at(0.46).mailerTabClearance.value).toBeCloseTo(2); // kraft 350 g
        expect(at(3).mailerInnerSetback.value).toBeCloseTo(2); // B-flute
        expect(at(4).mailerInnerSetback.value).toBeCloseTo(2.5); // C/BE-flute
        expect(at(5).mailerInnerSetback.value).toBeCloseTo(3); // A-flute
    });

    it('matches recorded R, CR and SX at white 400 g and art 350 g', () => {
        const white = mailerFlapSpecs({ ...sweet, thickness: 0.55, construction: 'folding' });
        expect(white.mailerCornerRadius.value).toBeCloseTo(0.55); // R
        expect(white.mailerLidRelief.value).toBeCloseTo(0.75); // CR
        expect(white.mailerInnerSetback.value).toBeCloseTo(0.6); // SX
        const art = mailerFlapSpecs({ ...sweet, thickness: 0.32, construction: 'folding' });
        expect(art.mailerCornerRadius.value).toBeCloseTo(0.3); // R
        expect(art.mailerLidRelief.value).toBeCloseTo(0.5); // CR
        expect(art.mailerInnerSetback.value).toBeCloseTo(0.3); // SX
    });

    it('offers every Pacdora family and disables kraft 120 g and multiwall', () => {
        for (const slug of [
            'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
            'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', 'corrugated-custom',
        ]) {
            expect(boxStock(sweet, slug), slug).toBe('on');
        }
        for (const slug of [
            'kraft-120g',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
            'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa',
        ]) {
            expect(boxStock(sweet, slug), slug).toBe('greyed');
        }
        expect(boxStock(sweet, 'art-157g')).toBe('none');
    });

    it('keeps the Pacdora thickness ranges per flute and custom board', () => {
        expect(FLUTE_RANGE.e).toEqual([1.1, 2]);
        expect(FLUTE_RANGE.a).toEqual([4.5, 5]);
        expect(thicknessRange(sweet, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-a')).toEqual({ min: 4.5, max: 5, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-f')).toEqual({ min: 1, max: 1.2, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-c')).toEqual({ min: 3.5, max: 4, fixed: false });
        expect(thicknessRange(sweet, 'corrugated-be')).toEqual({ min: 4, max: 5, fixed: false });
        // Custom corrugated runs from N-flute up to the box's thickest (A).
        expect(boxMaxThickness(sweet)).toBe(5);
        expect(thicknessRange(sweet, 'corrugated-custom')).toEqual({ min: 0.8, max: 5, fixed: false });
        expect(PAPER_RANGE).toEqual({
            'white-custom': [0.2, 0.8],
            'kraft-custom': [0.2, 0.8],
            'art-custom': [0.2, 0.5],
        });
        expect(thicknessRange(sweet, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(sweet, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    });

    it('keeps the manufacture floor when the board thickness changes', () => {
        for (const thickness of [0.5, 1.2, 3]) {
            const { box } = panelBounds({ ...sweet, thickness }, 'base');
            expect(box.width).toBeCloseTo(315);
            expect(box.height).toBeCloseTo(202);
        }
    });

    it('generates a custom size from L, W and H', () => {
        const params = { ...sweet, length: 200, width: 150, depth: 60 };
        const { result, box } = panelBounds(params, 'base');
        expect(box.width).toBeCloseTo(200);
        expect(box.height).toBeCloseTo(150);
        // Side stack 60 + rim 5 + inner 61.5 a side; height chain
        // 60 + 150 + 60 + lid 151.5 + closure 58.5.
        expect(result.overallSize.width).toBeCloseTo(453);
        expect(result.overallSize.height).toBeCloseTo(480);
    });

    it('has the roll-end panels, hinges, cut, crease and bleed', () => {
        const result = generateDieline(sweet);
        const ids = result.panels.map((panel) => panel.id);
        for (const id of ['base', 'back', 'front', 'side-left', 'side-left-inner', 'side-right', 'side-right-inner', 'lid', 'lid-front']) {
            expect(ids).toContain(id);
        }
        for (const panel of result.panels) {
            if (panel.parentId) expect(panel.hinge).toBeTruthy();
        }
        expect(result.cutPath.startsWith('M')).toBe(true);
        expect(result.creasePaths.length).toBeGreaterThan(0);
        expect(result.bleedPath).toContain('Z');
    });

    it('is crease-sized (manufacture dimensions) like Pacdora', () => {
        expect(isCreaseSized(sweet)).toBe(true);
        expect(isCreaseSized({ style: 'mailer', options: {} })).toBe(false);
    });

    it('picker lists every grade with kraft 120 g and multiwall disabled', () => {
        const items = pickerMaterialGroups(sweet).flatMap((g) => g.items);
        const state = (slug: string) => items.find((i) => i.value === slug)?.disabled;
        expect(state('white-custom')).toBe(false);
        expect(state('kraft-120g')).toBe(true);
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom'])
            expect(state(slug), slug).toBe(false);
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa', 'corrugated-aaa'])
            expect(state(slug), slug).toBe(true);
    });

    it('picker shows the White, Kraft, Art and Corrugated groups', () => {
        // The menu itself opens below its trigger (MaterialPicker
        // positions it at the trigger's bottom edge, tall enough for
        // every group); the groups it lists are these four, in order.
        expect(pickerMaterialGroups(sweet).map((g) => g.group)).toEqual([
            'White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board',
        ]);
    });

    it('defaults to E-flute at the catalogue size as a measured preset', () => {
        const preset = catalogueMeasurement(sweet, 'sweet-box');
        expect(preset?.material).toBe('corrugated-e');
        expect(preset?.params).toMatchObject({ measuredPaperPreset: true });
        // Manufacture labelling does not depend on the preset flag: a
        // resized or reloaded sweet box is still entered that way.
        expect(isManufactureTemplate(sweet, 'corrugated-e')).toBe(true);
        expect(isManufactureTemplate({ ...sweet, length: 200 }, 'white-350g')).toBe(true);
    });

    it('opens fresh at E-flute 1.5 even when the catalogue row drifted', () => {
        // Drawer White210-vs-350 lesson: row drift must not inherit the
        // previous board. Size/thickness/construction drift forces the
        // Pacdora default; flapSizes or a missing sweetBox flag stays out
        // (saved/customer designs are never rewritten).
        for (const drifted of [
            { ...sweet, thickness: 0.5 },
            { ...sweet, construction: 'folding' as const },
            { ...sweet, length: 300, width: 200, depth: 75 },
        ]) {
            const preset = catalogueMeasurement(drifted, 'sweet-box');
            expect(preset?.material).toBe('corrugated-e');
            expect(preset?.params).toMatchObject({
                length: 315, width: 202, depth: 80, thickness: 1.5,
                construction: 'corrugated', measuredPaperPreset: true,
            });
        }
        expect(catalogueMeasurement({ ...sweet, flapSizes: { bleed: 5 } }, 'sweet-box')).toBeUndefined();
        expect(catalogueMeasurement({ ...sweet, options: {} }, 'sweet-box')).toBeUndefined();
    });

    it('shows manufacture inner arrows and overall arrows at the Pacdora sizes', () => {
        const result = generateDieline(sweet);
        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(result, side, sweet);
            expect(specs.map((s) => [s.orientation, s.valueMm])).toEqual([
                ['horizontal', 315], ['vertical', 202], ['vertical', 80],
            ]);
        }
        expect(buildOverallDimensionSpecs(result).map((s) => s.valueMm)).toEqual([648, 644]);
        const white = generateDieline({ ...sweet, thickness: 0.55, construction: 'folding' });
        const whiteOverall = buildOverallDimensionSpecs(white).map((s) => s.valueMm);
        expect(whiteOverall[0]).toBeCloseTo(638);
        expect(whiteOverall[1]).toBeCloseTo(644.05);
    });

    it('shows manufacture only, with no inner/outer, at every board', () => {
        // Pacdora 15001002 Info shows Manufacture only, no inner/outer
        // dimensions (unlike 150011), so no derived inner/outer is
        // exposed: inner/outer carry the manufacture size itself and
        // manufacture never moves with thickness.
        const e = generateDieline(sweet);
        expect(e.sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
        expect(e.sizes?.inner).toEqual({ length: 315, width: 202, depth: 80 });
        expect(e.sizes?.outer).toEqual({ length: 315, width: 202, depth: 80 });
        expect(formatSheetStatSize('sweet-box', e.overallSize)).toBe('648 × 644');
        const a = generateDieline({ ...sweet, thickness: 5 });
        expect(a.sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
        expect(a.sizes?.inner).toEqual({ length: 315, width: 202, depth: 80 });
        expect(a.sizes?.outer).toEqual({ length: 315, width: 202, depth: 80 });
        expect(a.overallSize.width).toBeCloseTo(669);
        expect(a.overallSize.height).toBeCloseTo(644);
    });

    it('keeps every flap default inside its min/max at paper, E and A grades', () => {
        // Pacdora advanced flap min/max are locked on the free plan, so
        // these bounds are ours; only the defaults above are Pacdora's.
        for (const thickness of [0.32, 0.55, 1.5, 5]) {
            for (const [key, spec] of Object.entries(mailerFlapSpecs({ ...sweet, thickness }))) {
                expect(spec.min, `${thickness} ${key}`).toBeLessThanOrEqual(spec.value);
                expect(spec.value, `${thickness} ${key}`).toBeLessThanOrEqual(spec.max);
            }
        }
    });

    it('keeps 0.8 mm custom paperboard on the paper profile, not N-flute', () => {
        // White/kraft custom paperboard tops out at 0.8 mm, where custom
        // corrugated starts; the stock decides, not the caliper alone.
        // Paper at 0.8 mm is extrapolated from the paper formulas, not a
        // separate Pacdora reading.
        const paper = generateDieline({ ...sweet, thickness: 0.8, construction: 'folding', measuredEditorStock: 'white-custom' });
        expect(paper.overallSize.width).toBeCloseTo(638);
        expect(paper.overallSize.height).toBeCloseTo(644.3);
        const specs = mailerFlapSpecs({ ...sweet, thickness: 0.8, construction: 'folding', measuredEditorStock: 'white-custom' });
        expect(specs.mailerSlotWidth.value).toBeCloseTo(1.5);
        expect(specs.mailerFront.value).toBeCloseTo(46);
        const flute = generateDieline({ ...sweet, thickness: 0.8, measuredEditorStock: 'corrugated-custom' });
        expect(flute.overallSize.width).toBeCloseTo(645);
    });

    it('exports the 5 mm bleed on the DXF BLEED layer', () => {
        const result = generateDieline(sweet);
        expect(result.bleed).toBeCloseTo(5);
        expect(result.dxfBleed).toBe(true);
        expect(result.bleedPath).toContain('Z');
        expect(result.safePath).toContain('Z');
    });

    it('steps overall and flaps at the E and A thickness limits', () => {
        // Only the default calipers are Pacdora readings; inside a grade
        // the rim/TRH step by thickness here, which is not separately
        // measured on 15001002. Manufacture never moves.
        const at = (thickness: number) => generateDieline({ ...sweet, thickness });
        expect(at(1.1).overallSize.width).toBeCloseTo(645); // E low: N/F rim
        expect(at(1.1).overallSize.height).toBeCloseTo(644.1);
        expect(mailerFlapSpecs({ ...sweet, thickness: 1.1 }).mailerFront.value).toBeCloseTo(46);
        expect(at(2).overallSize.width).toBeCloseTo(648); // E high
        expect(mailerFlapSpecs({ ...sweet, thickness: 2 }).mailerLidSide.value).toBeCloseTo(78);
        expect(at(4.5).overallSize.width).toBeCloseTo(669); // A low
        expect(mailerFlapSpecs({ ...sweet, thickness: 4.5 }).mailerLidSide.value).toBeCloseTo(75.5);
        for (const thickness of [1.1, 2, 4.5, 5]) {
            expect(at(thickness).sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
        }
    });

    it('places the inner arrows on the base and back wall', () => {
        // E-flute sheet 648 x 644: base x 166.5-481.5, y 78.5-280.5; back
        // wall below it y 280.5-360.5. Length across the base at 75% height,
        // width down it at 75% width, depth down the back at 10% width;
        // the inside view mirrors x. Positions are ours (generic tray
        // placement), values are the manufacture sizes.
        const result = generateDieline(sweet);
        const outside = pickBasicDimensions(result, 'outside', sweet);
        expect(outside.map((s) => [s.x1, s.y1, s.x2, s.y2])).toEqual([
            [166.5, 230, 481.5, 230],
            [402.75, 78.5, 402.75, 280.5],
            [198, 280.5, 198, 360.5],
        ]);
        const inside = pickBasicDimensions(result, 'inside', sweet);
        expect(inside.map((s) => [s.x1, s.y1, s.x2, s.y2])).toEqual([
            [166.5, 230, 481.5, 230],
            [245.25, 78.5, 245.25, 280.5],
            [450, 280.5, 450, 360.5],
        ]);
    });

    it('ignores a stale inner/outer size mode in the arrows', () => {
        // Pacdora shows no inner/outer for 15001002 and there is no
        // size-mode selector; a sweetBoxSizeMode left in a saved design
        // must not change the arrows from Manufacture 315 x 202 x 80
        // on the base (x 166.5-481.5, y 78.5-280.5) and back wall
        // (y 280.5-360.5).
        const result = generateDieline(sweet);
        for (const mode of ['inside', 'outer'] as const) {
            const specs = pickBasicDimensions(result, 'outside', { ...sweet, sweetBoxSizeMode: mode });
            expect(specs.map((s) => [s.orientation, s.valueMm])).toEqual([
                ['horizontal', 315], ['vertical', 202], ['vertical', 80],
            ]);
            expect(specs.map((s) => [s.x1, s.y1, s.x2, s.y2])).toEqual([
                [166.5, 230, 481.5, 230],
                [402.75, 78.5, 402.75, 280.5],
                [198, 280.5, 198, 360.5],
            ]);
        }
    });

    it('starts a new custom selection at the Pacdora custom defaults', () => {
        // Not clamped from the previous board to the range maximum:
        // from the E-flute default, white/kraft custom used to start at
        // 0.8 mm and art custom at 0.5 mm. Starts follow Pacdora's
        // custom selectors on the other measured boxes; the ranges
        // above are the recorded ones.
        expect(catalogueCaliper(sweet, 'white-custom')).toBe(0.5);
        expect(catalogueCaliper(sweet, 'kraft-custom')).toBe(0.5);
        expect(catalogueCaliper(sweet, 'art-custom')).toBe(0.2);
        expect(catalogueCaliper(sweet, 'corrugated-custom')).toBe(1.5);
        expect(catalogueCaliper({ ...sweet, thickness: 5 }, 'corrugated-custom')).toBe(1.5);
    });

    it('carries the stock slug without the catalogue preset flag', () => {
        // A resized or reloaded sweet box may not carry
        // measuredPaperPreset; the stock still decides paper vs
        // corrugated at 0.8 mm, so 0.8 mm custom paperboard stays on
        // the paper profile (638 wide) and custom corrugated on the
        // N-flute profile (645 wide), with manufacture unchanged.
        const paper = generateDieline(drawingForMaterial({ ...sweet, thickness: 0.8 }, 'white-custom'));
        expect(paper.overallSize.width).toBeCloseTo(638);
        expect(paper.overallSize.height).toBeCloseTo(644.3);
        expect(paper.sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
        const flute = generateDieline(drawingForMaterial({ ...sweet, thickness: 0.8 }, 'corrugated-custom'));
        expect(flute.overallSize.width).toBeCloseTo(645);
        const specs = mailerFlapSpecs(drawingForMaterial({ ...sweet, thickness: 0.8 }, 'kraft-custom'));
        expect(specs.mailerSlotWidth.value).toBeCloseTo(1.5);
    });

    it('labels the SVG export Manufacture and keeps the DXF bleed layer', () => {
        // Pacdora shows Manufacture only for 15001002, so the export
        // dimension label must not read Inside; the PDF sheet takes
        // the same branch (isCreaseSized) for its Manufacture box
        // size caption, which is code-traced, not asserted here.
        const result = generateDieline(sweet);
        const svg = dielineToSvg(result, { params: sweet });
        expect(svg).toContain('Manufacture L 315 × W 202 × H 80 mm');
        expect(svg).not.toContain('Inside L');
        for (const layer of ['Bleed', 'Safe', 'Crease', 'CutContour', 'Dimensions']) {
            expect(svg, layer).toContain(`id="${layer}"`);
        }
        const dxf = dielineToDxf(result);
        for (const layer of ['CUT', 'FOLD', 'BLEED']) {
            expect(dxf, layer).toContain(`\n8\n${layer}\n`);
        }
    });

    it('keeps a clean die at the thinnest and thickest boards', () => {
        // No arc-notch or bleed-bridging geometry: at art 200 g
        // (0.2 mm) and A-flute (5 mm) every panel point is finite,
        // the bleed/safe outlines close, and manufacture is unmoved.
        for (const params of [
            { ...sweet, thickness: 0.2, construction: 'folding' as const },
            { ...sweet, thickness: 5 },
        ]) {
            const result = generateDieline(params);
            for (const panel of result.panels) {
                for (const point of panel.polygon) {
                    expect(Number.isFinite(point.x)).toBe(true);
                    expect(Number.isFinite(point.y)).toBe(true);
                }
            }
            expect(result.cutPath.startsWith('M')).toBe(true);
            expect(result.bleedPath).toContain('Z');
            expect(result.safePath).toContain('Z');
            expect(result.sizes?.knife).toEqual({ length: 315, width: 202, depth: 80 });
        }
    });

    it('lays the lid below the base (half-turn orientation)', () => {
        const result = generateDieline(sweet);
        const base = bounds([result.panels.find((panel) => panel.id === 'base')!.polygon]);
        const lid = bounds([result.panels.find((panel) => panel.id === 'lid')!.polygon]);
        expect(lid.minY).toBeGreaterThan(base.maxY);
    });

    it.fails('pending parity: E 1.6/2 mm design areas match settled Pacdora Info', () => {
        // The local 648 x 644 at both points is a known mismatch. Keep an
        // expected-failure regression until nondefault die geometry is read.
        const at = (thickness: number) => generateDieline({ ...sweet, thickness }).overallSize;
        expect([at(1.6), at(2)]).toEqual([
            { width: 649, height: 644.1 }, { width: 651, height: 644 },
        ]);
    });
});
