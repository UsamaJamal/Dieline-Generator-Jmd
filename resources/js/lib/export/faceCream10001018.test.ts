import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { flapFields, flapGroups, generateDieline } from '../dieline';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { buildPrintPdf } from './pdf';
import { dielineToSvg } from './svg';
import { catalogueCaliper } from '../dieline/catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { materialGroupsFor, withMaterialBoard } from '../three/materials'; 

const params = products.find(p => p.slug === 'face-cream-open-tuck-end-box')!.params as BoxParams;

describe('Farukh’s Face Cream Open Tuck End Box (10001018)', () => {
    it('exports the reference trim at physical size in SVG and PDF', async () => {
        const result = generateDieline(params);
        const svg = dielineToSvg(result, { params });
        expect(svg).toContain('275.5 mm');
        expect(svg).toContain('224 mm');
        for (const id of ['CutContour', 'Crease', 'Bleed']) expect(svg).toContain(`id="${id}"`);
        const pdf = await PDFDocument.load(await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: 'Face Cream', params }));
        const trim = pdf.getPage(0).getTrimBox();
        expect(trim.width * 25.4 / 72).toBeCloseTo(275.5, 2);
        expect(trim.height * 25.4 / 72).toBeCloseTo(224, 2);
    });

    // Pacdora material sweep, 2026-12-24, 65 x 65 x 69 mm manufacture dimensions.
    it.each([
        [0.2, 275.5, 224.4], [0.26, 275.5, 224.2], [0.27, 275.5, 224.2],
        [0.32, 275.5, 224], [0.33, 275.5, 224], [0.35, 275.5, 224.35],
        [0.42, 275.5, 224.12], [0.46, 275.5, 224.06], [0.5, 275.5, 224],
        [0.55, 275.5, 224.45], [1, 275, 224], [1.2, 275, 223.8],
        [1.5, 275, 223.5], [3, 275, 221],
    ])('matches Pacdora overall size at %s mm board', (thickness, width, height) => {
        const result = generateDieline({ ...params, thickness });
        expect(result.overallSize.width).toBeCloseTo(width, 2);
        expect(result.overallSize.height).toBeCloseTo(height, 2);
    });

    it('shows Pacdora overall arrows from flag-only editor params (no flapSizes)', () => {
        const editorParams = { ...params };
        delete editorParams.flapSizes;
        const result = generateDieline(editorParams);
        expect(result.overallSize.width).toBeCloseTo(275.5, 2);
        expect(result.overallSize.height).toBeCloseTo(224, 2);
        const overall = buildOverallDimensionSpecs(result);
        expect(overall.map(a => a.valueMm)).toEqual([275.5, 224]);
    });

    // DXF dust flaps: lid-end foot 3.5 mm up, free edge 4.5 mm in (these were swapped),
    // r0.65 relief arcs at the 3 lid-adjacent corners dipping 0.15 mm past the dust crease,
    // wall creases 69 mm and bottom-dust-2 foot on the trimmed edge (gap 0, not 0.3).
    // Result coordinates are the DXF net shifted by (+16, +77.75): glue flap and top tuck.
    it('matches the DXF dust flaps, relief arcs and crease hinges', () => {
        expect(params.flapSizes?.dustLidTop).toBe(4.5);
        expect(params.flapSizes?.dustLidFoot).toBe(3.5);
        const editorParams = { ...params };
        delete editorParams.flapSizes;
        for (const p of [params, editorParams]) {
            const result = generateDieline(p);
            const panel = (id: string) => result.panels.find(q => q.id === id)!;
            const has = (id: string, x: number, y: number) =>
                panel(id).polygon.some(q => Math.hypot(q.x - x, q.y - y) < 0.02);
            // Top dust 1 lid foot (68.5, -3.5) and free edge (69.5, -32) in net coordinates.
            expect(has('top-dust-1', 84.5, 74.25)).toBe(true);
            expect(has('top-dust-1', 85.5, 45.75)).toBe(true);
            // Relief arcs attach at the lid-wall corners and dip past the crease (y 77.75 / 146.25).
            expect(has('side-1', 81, 77.25)).toBe(true);
            expect(Math.max(...panel('side-1').polygon.filter(q => q.x < 83 && q.y < 80).map(q => q.y))).toBeCloseTo(77.9, 1);
            expect(has('side-1', 146, 146.75)).toBe(true);
            expect(has('side-2', 211, 146.75)).toBe(true);
            expect(Math.min(...panel('side-2').polygon.filter(q => q.x < 213 && q.y > 144).map(q => q.y))).toBeCloseTo(146.1, 1);
            // Bottom dust 2 far foot on the trimmed edge x 275.5, crease to the same edge.
            expect(Math.max(...panel('bottom-dust-2').polygon.map(q => q.x))).toBeCloseTo(275.5, 3);
            expect(panel('bottom-dust-2').hinge!.b.x).toBeCloseTo(275.5, 3);
            const hingeLen = (id: string) => {
                const h = panel(id).hinge!;
                return Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y);
            };
            expect(hingeLen('back')).toBeCloseTo(69, 3);
            expect(hingeLen('side-1')).toBeCloseTo(69, 3);
            expect(hingeLen('side-2')).toBeCloseTo(69, 3);
            expect(hingeLen('glue')).toBeCloseTo(68.5, 3);
            expect(hingeLen('top-dust-1')).toBeCloseTo(63.635, 3);
            expect(hingeLen('top-dust-2')).toBeCloseTo(64.2, 3);
            expect(hingeLen('bottom-dust-1')).toBeCloseTo(63.635, 3);
            expect(hingeLen('bottom-dust-2')).toBeCloseTo(63.435, 3);
            const total = result.panels.reduce((sum, q) => sum + (q.hinge ? Math.hypot(q.hinge.b.x - q.hinge.a.x, q.hinge.b.y - q.hinge.a.y) : 0), 0);
            expect(total).toBeCloseTo(758.404, 2);
            // Bleed stays 3 mm from the DXF, although Pacdora Details shows 5 mm.
            expect(result.bleed).toBe(3);
        }
    });

    it('shows custom white and BB/BC/AB greyed, and forces custom defaults on select', () => {
        // Pacdora 10001018: custom white paperboard is greyed/not selectable on this box only.
        expect(boxStock(params, 'white-custom')).toBe('greyed');
        const white = materialGroupsFor(params).find(g => g.group === 'White Paperboard')!.items;
        expect(white.find(i => i.value === 'white-custom')!.disabled).toBe(true);
        expect(white.filter(i => i.value !== 'white-custom').map(i => i.disabled)).not.toContain(true);
        // Neighbour regression: plain reverse tuck keeps custom white selectable.
        const plainStock = products.find(p => p.slug === 'reverse-tuck')!.params as BoxParams;
        expect(boxStock(plainStock, 'white-custom')).toBe('on');
        expect(materialGroupsFor(plainStock).find(g => g.group === 'White Paperboard')!.items
            .find(i => i.value === 'white-custom')!.disabled).toBeFalsy();
        // Rest of the sequence is unchanged: kraft 120g and C/BE/A greyed, N/F/E/B on.
        expect(boxStock(params, 'kraft-120g')).toBe('greyed');
        for (const slug of ['corrugated-c', 'corrugated-be', 'corrugated-a']) expect(boxStock(params, slug)).toBe('greyed');
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom', 'kraft-custom', 'art-custom']) {
            expect(boxStock(params, slug)).toBe('on');
        }
        for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(boxStock(params, slug)).toBe('greyed');
        }
        for (const slug of ['corrugated-ac', 'corrugated-aa']) {
            expect(boxStock(params, slug)).toBe('none');
        }
        const corrugated = materialGroupsFor(params).find(g => g.group === 'Corrugated Board')!.items;
        expect(corrugated.filter(i => ['corrugated-bb', 'corrugated-bc', 'corrugated-ab'].includes(i.value)).map(i => i.disabled))
            .toEqual([true, true, true]);
        expect(corrugated.map(i => i.value)).not.toContain('corrugated-ac');
        // Other reverse-tuck boxes keep BB/BC/AB hidden.
        const plain = products.find(p => p.slug === 'reverse-tuck')!.params as BoxParams;
        expect(boxStock(plain, 'corrugated-bb')).toBe('none');
        expect(catalogueCaliper(params, 'art-custom', null)).toBe(0.2);
        expect(catalogueCaliper({ ...params, thickness: 3 }, 'art-custom', null)).toBe(0.2);
        expect(catalogueCaliper({ ...params, thickness: 3 }, 'kraft-custom', null)).toBe(0.5);
        expect(catalogueCaliper({ ...params, thickness: 0.2 }, 'corrugated-custom', null)).toBe(1.5);
        expect(withMaterialBoard({ ...params, thickness: 0.2 }, 'corrugated-custom').thickness).toBe(1.5);
        expect(catalogueCaliper(plain, 'kraft-custom', null)).toBeNull();
        expect(catalogueCaliper(plain, 'corrugated-custom', null)).toBeNull();
        expect(catalogueCaliper(plain, 'art-custom', null)).toBeNull();
    });

    it('shows Flap Details G16 C13 A32 from flag-only editor params, with codes', () => {
        const editorParams = { ...params };
        delete editorParams.flapSizes;
        const fields = flapFields(editorParams);
        expect(fields.glue.value).toBe(16);
        expect(fields.tuck.value).toBe(13);
        expect(fields.dust.value).toBe(32);
        expect(fields.bleed.value).toBe(3);
        expect(fields.dustLidTop.value).toBe(4.5);
        expect(fields.dustLidFoot.value).toBe(3.5);
        expect(flapGroups(editorParams).map(g => g.label)).toEqual(['G · Glue flap', 'C · Tuck flap', 'A · Dust flap', 'Bleed']);
        const plain = products.find(p => p.slug === 'reverse-tuck')!.params as BoxParams;
        expect(flapGroups(plain).map(g => g.label)).toEqual(['Glue flap', 'Tuck flap', 'Dust flap', 'Bleed']);
    });

    it('emits Pacdora cut length 1223.33 and a 3 mm bleed outline', () => {
        const editorParams = { ...params };
        delete editorParams.flapSizes;
        const result = generateDieline(editorParams);
        const pathLength = (path: string) => {
            let total = 0;
            for (const sub of path.split('M').filter(Boolean)) {
                const pts = [...sub.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
                for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            }
            return total;
        };
        expect(pathLength(result.cutPath)).toBeCloseTo(1223.33, 2);
        // Bleed outline is 3 mm past the printable net (glue flap excluded):
        // x 13 to 278.5, y -3 to 227 on the 275.5 x 224 sheet. Pacdora Details
        // shows 5 mm, but the DXF bleed offset is 3 mm on every side.
        const bleedPts = [...result.bleedPath.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
        expect(Math.min(...bleedPts.map(p => p[0]))).toBeCloseTo(13, 2);
        expect(Math.max(...bleedPts.map(p => p[0]))).toBeCloseTo(278.5, 2);
        expect(Math.min(...bleedPts.map(p => p[1]))).toBeCloseTo(-3, 2);
        expect(Math.max(...bleedPts.map(p => p[1]))).toBeCloseTo(227, 2);
        expect(result.bleed).toBe(3);
    });

    it('measures both 65 mm wall spans and the 69 mm height on both views', () => {
        const result = generateDieline(params);
        for (const side of ['inside', 'outside'] as const) {
            const arrows = pickBasicDimensions(result, side, params);
            expect(arrows.map(a => a.valueMm)).toEqual([65, 65, 69]);
            for (const a of arrows) expect(Math.hypot(a.x2 - a.x1, a.y2 - a.y1)).toBeCloseTo(a.valueMm, 4);
            expect(arrows[0].x2).toBe(arrows[1].x1);
        }
    });
});
