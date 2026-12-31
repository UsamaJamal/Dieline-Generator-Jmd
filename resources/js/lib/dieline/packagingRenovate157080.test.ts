import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { foldShape, foldedBounds } from '../three/foldShape';
import { clampThickness, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups } from './flaps';
import { area, extractPart, generateDieline, union, validateParams } from './index';
import { RENOVATE_157080_CALIBRATION } from './styles/flip-top-renovate';

/**
 * Pacdora 157080 Packaging Renovate Box, public page + free DXF download
 * 2026-12-23 (no login): Manufacture 150 x 60 x 60 mm, 350g white t=0.5,
 * design area (= cut bounds in the DXF) 385.0 x 399.35 mm. Authoritative
 * sweep 2026-12-23 recorded exact design areas for every enabled grade
 * (see packagingRenovate157080Sweep.test.ts); window options not checked.
 */
const seed: BoxParams = {
    style: 'flip-top-renovate', length: 150, width: 60, depth: 60,
    thickness: 0.5, unit: 'mm', construction: 'folding',
};
const fresh = catalogueMeasurement(seed, 'packaging-renovate-box')!.params;
registerMaterials(snapshot.materials.map((m) => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);

/** Every grade offered locally for 157080, with this template's caliper. */
const GRADES: Record<string, number> = {
    'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'white-custom': 0.5,
    'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'kraft-custom': 0.5,
    'art-200g': 0.2, 'art-350g': 0.32, 'art-custom': 0.2,
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3,
    'corrugated-custom': 1.5,
};
const signature = (p: BoxParams) => {
    const r = generateDieline(p);
    return `${r.overallSize.width}x${r.overallSize.height}:${r.cutPath}:${r.creasePaths.join('|')}:${r.bleedPath}`;
};

describe('157080 packaging renovate', () => {
    it('catalogue preset is the recorded Manufacture factory size on 350g white', () => {
        const preset = catalogueMeasurement(seed, 'packaging-renovate-box')!;
        expect(preset.material).toBe('white-350g');
        expect(preset.params).toMatchObject({ length: 150, width: 60, depth: 60, thickness: 0.5, measuredPaperPreset: true });
        expect(isManufactureTemplate(fresh, 'white-350g')).toBe(true);
        const saved = { ...seed, length: 120, flapSizes: { renovateWing: 40 } };
        expect(catalogueMeasurement(saved, 'packaging-renovate-box')).toBeUndefined();
        expect(signature(saved)).not.toBe(signature(fresh));
    });

    it('matches every recorded exact design area', () => {
        for (const [t, width, height] of RENOVATE_157080_CALIBRATION.points) {
            const r = generateDieline({ ...fresh, thickness: t });
            expect(r.overallSize.width, `t=${t} width`).toBeCloseTo(width, 6);
            expect(r.overallSize.height, `t=${t} height`).toBeCloseTo(height, 2); // sweep display precision
        }
        const r = generateDieline(fresh);
        expect(r.sizes!.inner).toEqual({ length: 148.9, width: 58.9, depth: 58.9 });
        expect(r.sizes!.outer.length).toBeCloseTo(150.9, 6);
    }, 60000);

    it('every category, changed one by one, changes the dieline; kraft-120 greyed', () => {
        const offered = pickerMaterialGroups(fresh).flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
        const byValue = new Map(offered.map((item) => [item.value, item]));
        // Pacdora lists kraft-120g (0.17mm) greyed out for this template.
        expect(byValue.get('kraft-120g')?.disabled).toBe(true);
        // Cloud-verified 2026-12-23: corrugated past B-flute is greyed out.
        for (const greyed of ['corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-bb',
            'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
            'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']) {
            expect(byValue.get(greyed)?.disabled, greyed).toBe(true);
        }
        expect(catalogueCaliper(fresh, 'kraft-120g')).toBe(0.17);

        const seen = new Map<number, string>();
        const byCategory = new Map<string, Set<string>>();
        for (const [stock, t] of Object.entries(GRADES)) {
            const item = byValue.get(stock);
            expect(item, stock).toBeDefined();
            expect(item!.disabled, stock).not.toBe(true);
            const caliper = catalogueCaliper(fresh, stock, item!.thicknessMm) ?? item!.thicknessMm;
            expect(caliper, stock).toBeCloseTo(t, 6);
            const params = drawingForMaterial({ ...fresh, thickness: caliper! }, stock);
            expect(validateParams(params), stock).toEqual([]);
            const sig = signature(params);
            // Same thickness may share a sheet; every distinct thickness differs.
            if (seen.has(caliper!)) expect(sig, stock).toBe(seen.get(caliper!));
            else {
                expect([...seen.values()], stock).not.toContain(sig);
                seen.set(caliper!, sig);
            }
            const cat = item!.group;
            byCategory.set(cat, (byCategory.get(cat) ?? new Set()).add(sig));
        }
        // Each selectable category produces multiple distinct dielines.
        for (const cat of ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']) {
            expect(byCategory.get(cat)?.size, cat).toBeGreaterThan(1);
        }
        // Switching category at a different caliper changes geometry + inner size.
        const white = generateDieline(drawingForMaterial({ ...fresh, thickness: 0.5 }, 'white-350g'));
        const art = generateDieline(drawingForMaterial({ ...fresh, thickness: 0.32 }, 'art-350g'));
        const kraft = generateDieline(drawingForMaterial({ ...fresh, thickness: 0.26 }, 'kraft-190g'));
        const flute = generateDieline(drawingForMaterial({ ...fresh, thickness: 1.2 }, 'corrugated-f'));
        const sigs = [white, art, kraft, flute].map((r) => r.cutPath);
        expect(new Set(sigs).size).toBe(4);
        expect(art.sizes!.inner.length).not.toBe(white.sizes!.inner.length);
        // Creasing lines update per category/thickness too.
        const creases = [white, art, kraft, flute].map((r) => r.creasePaths.join('|'));
        expect(new Set(creases).size).toBe(4);
        expect(white.creasePaths.length).toBeGreaterThan(10);
    }, 60000);

    it('is a two-piece sheet (box + sleeve) with oval holes and sound panels', () => {
        const result = generateDieline(fresh);
        expect(result.parts).toEqual(['tray', 'sleeve']);
        expect(result.combinedSheet).toBe(true);
        expect(result.bleed).toBe(3);
        const ids = result.panels.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toEqual(expect.arrayContaining([
            'base', 'wing-left', 'wing-right', 'wall-front', 'bottom-flap',
            'wall-back', 'wall-top', 'lid', 'lid-flap-left', 'lid-flap-right', 'tip-flap',
            'sleeve-glue', 'sleeve-1', 'sleeve-2', 'sleeve-3', 'sleeve-4',
        ]));
        expect(result.panels.find((p) => p.id === 'lid')!.holes).toHaveLength(3);
        const total = result.panels.reduce((s, p) => s + area(p.polygon), 0);
        const merged = union(result.panels.map((p) => p.polygon)).reduce((s, p) => s + area(p), 0);
        expect(merged).toBeCloseTo(total, 0);
        for (const part of ['tray', 'sleeve']) {
            const piece = extractPart(result, part);
            expect(piece.panels.length).toBeGreaterThan(0);
            expect(piece.panels.every((p) => p.part === part)).toBe(true);
            expect(piece.creasePaths.length).toBeGreaterThan(0);
        }
    });

    it('blue flap labels on the dieline match the Details fields, Pacdora style', () => {
        const r = generateDieline(fresh);
        const main = flapMarks(r, fresh, 'outside', null);
        expect(main.map((m) => [m.key, m.text])).toEqual([
            ['renovateWing', '69.5'], ['renovateLid', '84.9'], ['renovateSleeve', '90'],
            ['partGap', '6'], ['bleed', '3'],
        ]);
        expect(main.every((m) => m.reference)).toBe(true); // plain blue, no chip
        // Each arrow spans its flap: wing/sleeve/gap horizontal, lid vertical.
        const span = (key: string) => {
            const m = main.find((q) => q.key === key)!;
            return Math.hypot(m.line!.b.x - m.line!.a.x, m.line!.b.y - m.line!.a.y);
        };
        expect(span('renovateWing')).toBeCloseTo(69.5, 6);
        expect(span('renovateLid')).toBeCloseTo(84.853, 3);
        expect(span('renovateSleeve')).toBeCloseTo(90, 6);
        expect(span('partGap')).toBeCloseTo(6, 6);
        // Sub-fields appear when their group is open; values follow edits.
        const edited = { ...fresh, flapSizes: { standard: true, renovateTip: 23, renovateGlue: 23 } };
        const lidMarks = flapMarks(generateDieline(edited), edited, 'outside', 'renovateLid');
        expect(lidMarks.map((m) => [m.key, m.text])).toEqual([['renovateLid', '84.9'], ['renovateTip', '23']]);
        const sleeveMarks = flapMarks(generateDieline(edited), edited, 'outside', 'renovateSleeve');
        expect(sleeveMarks.map((m) => [m.key, m.text])).toEqual([['renovateSleeve', '90'], ['renovateGlue', '23']]);
        // Inside view mirrors onto the same flaps.
        const inside = flapMarks(r, fresh, 'inside', null);
        expect(inside.map((m) => m.key)).toEqual(main.map((m) => m.key));
        expect(inside[0].at.x).toBeCloseTo(r.overallSize.width - main[0].at.x, 6);
    });

    it('every flap field, changed one by one from default, changes the dieline', () => {
        const fields = flapFields(fresh);
        expect(flapGroups(fresh).map((g) => g.key)).toEqual([
            'renovateWing', 'renovateLid', 'renovateSleeve', 'partGap', 'bleed',
        ]);
        expect(fields.renovateWing.value).toBe(69.5);
        expect(fields.renovateLid.value).toBe(84.9); // display rounds 84.85; geometry is exact
        expect(fields.renovateTip.value).toBe(13);
        expect(fields.renovateSleeve.value).toBe(90);
        expect(fields.renovateGlue.value).toBe(13);
        expect(fields.partGap.value).toBe(6);
        expect(fields.bleed.value).toBe(3);
        const base = generateDieline(fresh);
        const baseSig = signature(fresh);
        const edits: [FlapKey, number][] = [
            ['renovateWing', 59.5], ['renovateLid', 94.85], ['renovateTip', 23],
            ['renovateSleeve', 80], ['renovateGlue', 23], ['partGap', 16], ['bleed', 5],
        ];
        for (const [key, value] of edits) {
            const changed = { ...fresh, flapSizes: { standard: true, [key]: value } };
            expect(signature(changed), key).not.toBe(baseSig);
            const r = generateDieline(changed);
            // Creasing lines move with every geometry flap; bleed alone must
            // move only the bleed outline, never cut/crease.
            if (key === 'bleed') {
                expect(r.bleed).toBe(5);
                expect(r.creasePaths).toEqual(base.creasePaths);
                expect(r.cutPath).toBe(base.cutPath);
                expect(r.bleedPath).not.toBe(base.bleedPath);
            } else {
                // The sleeve's glue strip hangs below its fold: a longer one moves no fold.
                if (key !== 'renovateGlue') expect(r.creasePaths.join('|'), `${key} creases`).not.toBe(base.creasePaths.join('|'));
                expect(r.cutPath, `${key} cut`).not.toBe(base.cutPath);
            }
            if (key === 'renovateGlue') expect(r.panels.find((q) => q.id === 'sleeve-glue')!.polygon).not.toEqual(base.panels.find((q) => q.id === 'sleeve-glue')!.polygon); // geometry changes; centred sleeve keeps overall
            else if (key !== 'bleed') expect(
                r.overallSize.width !== base.overallSize.width || r.overallSize.height !== base.overallSize.height,
                `${key} design area`,
            ).toBe(true);
        }
    });


    it('matches the DXF fixture point by point at defaults', () => {
        // DXF transformed: x' = x - 30, y' = 462.353 - y (mm).
        const r = generateDieline(fresh);
        expect(r.overallSize.width).toBeCloseTo(385, 3);
        expect(r.overallSize.height).toBeCloseTo(399.353, 3);
        const panel = (id: string) => r.panels.find((q) => q.id === id)!;
        const has = (id: string, x: number, y: number) =>
            panel(id).polygon.some((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.y - y) < 0.01);
        // Sleeve x0..90, panels 62/62.5/62/62, glue trapezoid inset 3.483.
        expect(has('sleeve-1', 0, 34.603)).toBe(true);
        expect(has('sleeve-2', 90, 96.603)).toBe(true);
        expect(has('sleeve-4', 0, 283.103)).toBe(true);
        expect(has('sleeve-glue', 3.483, 296.103)).toBe(true);
        expect(has('sleeve-glue', 86.517, 296.103)).toBe(true);
        // Tip trapezoid + lid row + diamond flap tip/notches.
        expect(has('tip-flap', 168.983, 0)).toBe(true);
        expect(has('tip-flap', 312.017, 0)).toBe(true);
        expect(has('lid', 165.5, 13)).toBe(true);
        expect(has('lid', 315.5, 97.853)).toBe(true);
        expect(has('lid-flap-left', 123.074, 55.427)).toBe(true);
        expect(has('lid-flap-right', 357.926, 55.427)).toBe(true);
        expect(has('lid-flap-left', 151.594, 26.907)).toBe(true);
        // Diamond r3 corners follow the DXF arcs (centres 144.374,85.92 /
        // 135.007,76.552 / 135.007,34.301 / 144.374,24.933): the arc
        // midpoints are polygon points, not cut across by a chord.
        for (const [x, y] of [[144.028, 88.9], [132.027, 76.898], [132.027, 33.955], [144.029, 21.953]]) {
            expect(has('lid-flap-left', x, y), `arc midpoint ${x},${y}`).toBe(true);
        }
        // Oval holes: centres 195.5/240.5/285.5, rx15 ry18.371.
        const holes = panel('lid').holes!;
        expect(holes).toHaveLength(3);
        [195.5, 240.5, 285.5].forEach((cx, i) => {
            const xs = holes[i].map((q) => q.x), ys = holes[i].map((q) => q.y);
            expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(cx, 2);
            expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(30, 2);
            expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(36.742, 2);
            expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(55.427, 2);
        });
        // Walls 149 wide (x166..315) inside the 150 column; side tabs
        // 10 wide hinged at x166/315, outer edge x156/325, diagonals and
        // the r0.5 relief arc at the wall junction exactly as the DXF.
        expect(has('wall-top', 166, 97.853)).toBe(true);
        expect(has('wall-top', 315, 157.853)).toBe(true);
        expect(has('wall-back', 166, 217.853)).toBe(true);
        expect(has('lid', 165.5, 97.853)).toBe(true); // lid stays 150 wide
        expect(has('wall-top-tab-left', 166, 98.353)).toBe(true);
        expect(has('wall-top-tab-left', 156, 108.353)).toBe(true);
        expect(has('wall-top-tab-left', 156, 147.646)).toBe(true);
        expect(has('wall-top-tab-left', 165.854, 157.499)).toBe(true);
        expect(has('wall-back-tab-left', 165.854, 158.207)).toBe(true);
        expect(has('wall-back-tab-left', 156, 168.06)).toBe(true);
        expect(has('wall-back-tab-left', 156, 207.853)).toBe(true);
        expect(has('wall-back-tab-left', 166, 217.853)).toBe(true);
        expect(has('wall-back-tab-right', 325, 207.853)).toBe(true);
        // Base row 61 with diagonal steps at the wall fold; wing outline.
        expect(has('base', 166, 217.853)).toBe(true);
        expect(has('base', 165.5, 218.853)).toBe(true);
        expect(has('base', 315.5, 278.853)).toBe(true);
        expect(has('wing-left', 96, 218.853)).toBe(true);
        expect(has('wing-left', 96, 276.802)).toBe(true);
        expect(has('wing-left', 106, 279.353)).toBe(true);
        expect(has('wing-left', 165, 338.353)).toBe(true);
        expect(has('wing-right', 385, 218.853)).toBe(true);
        const wingCreases = panel('wing-left').creases!;
        expect(wingCreases).toHaveLength(5); // 3 gusset diagonals/horizontal + 2 notch-line verticals
        expect(wingCreases[0].a.x).toBeCloseTo(106, 2);
        expect(wingCreases[0].a.y).toBeCloseTo(277.353, 2);
        expect(wingCreases[2].a.x).toBeCloseTo(135.25, 2);
        expect(wingCreases[2].a.y).toBeCloseTo(308.603, 2);
        // Stepped bottom flap exact points.
        expect(has('bottom-flap', 169.118, 399.353)).toBe(true);
        expect(has('bottom-flap', 311.882, 399.353)).toBe(true);
        expect(has('bottom-flap', 166, 376.603)).toBe(true);
        expect(has('bottom-flap', 167.218, 363.103)).toBe(true);
        // Bleed 3mm: DXF bleeds bounds -3..388 x -3..402.353.
        expect(r.bleed).toBe(3);
        expect(r.bleedPath).toContain('-3');
    });

    it('custom sizes, inches and the window option generate', () => {
        const custom = generateDieline({ ...fresh, length: 200, width: 80, depth: 40, thickness: 0.42 });
        expect(custom.overallSize.width).not.toBe(generateDieline(fresh).overallSize.width);
        const inches = generateDieline({
            ...fresh, unit: 'in', length: 150 / 25.4, width: 60 / 25.4, depth: 60 / 25.4, thickness: 0.5 / 25.4,
        });
        expect(inches.overallSize.width).toBeCloseTo(385, 3);
        expect(inches.overallSize.height).toBeCloseTo(399.353, 3);
        const windowed = generateDieline({ ...fresh, options: { window: true } });
        expect(windowed.panels.find((p) => p.id === 'lid')!.holes).toHaveLength(4);
        expect(signature({ ...fresh, options: { window: true } })).not.toBe(signature(fresh));
    });

    it('exports SVG, DXF and PDF with cut and crease layers', async () => {
        const result = generateDieline(fresh);
        const svg = dielineToSvg(result);
        expect(svg).toContain('<svg');
        expect(svg.toLowerCase()).toContain('cut');
        expect(svg.toLowerCase()).toContain('crease');
        const dxf = dielineToDxf(result);
        expect(dxf).toContain('SECTION');
        expect(dxf.toUpperCase()).toContain('CUT');
        expect(dxf.toUpperCase()).toContain('FOLD'); // crease layer
        expect(dxf.toUpperCase()).toContain('BLEED');
        expect(svg.toLowerCase()).toContain('bleed');
        const pdf = await buildPrintPdf([{ name: 'Outside', result, artwork: null }],
            { title: '157080', params: fresh, material: 'white-350g' });
        expect(pdf.length).toBeGreaterThan(1000);
        expect(new TextDecoder().decode(pdf.slice(0, 4))).toBe('%PDF');
    });

    it('builds a two-piece 3D assembly', () => {
        const result = generateDieline(fresh);
        // Lid carries the three oval holes into 3D; wings carry gusset creases.
        expect(result.panels.find((p) => p.id === 'lid')!.holes).toHaveLength(3);
        expect(result.panels.filter((p) => p.id.startsWith('wing-') && p.creases?.length)).toHaveLength(2);
        const sleeveX: number[] = [];
        for (const progress of [0, 0.5, 1]) {
            const pieces = buildAssembly('flip-top-renovate', result, progress, 0.5);
            expect(pieces.map((p) => p.key).sort()).toEqual(['sleeve', 'tray']);
            for (const piece of pieces) {
                // Progress folds BOTH pieces (not the generic always-folded drawer).
                expect(piece.fold).toBe(progress);
                expect(piece.position.every(Number.isFinite)).toBe(true);
                expect(Number.isFinite(piece.orientation.w)).toBe(true);
            }
            sleeveX.push(pieces.find((p) => p.key === 'sleeve')!.position[0]);
        }
        // Sleeve slides in along the box length as it closes.
        expect(sleeveX[0]).toBeGreaterThan(sleeveX[1]);
        expect(sleeveX[1]).toBeGreaterThan(sleeveX[2]);
        // Closed (Pacdora 3D): horizontal long prism 150 x 60 x 60, sleeve
        // flush at one end covering the majority of the length, short
        // exposed end, oval holes concealed under the sleeve / at the back.
        const closed = buildAssembly('flip-top-renovate', result, 1, 0.5);
        const tray = closed.find((p) => p.key === 'tray')!;
        const sleeve = closed.find((p) => p.key === 'sleeve')!;
        const worldBox = (piece: typeof tray) => {
            const b = foldedBounds(piece.result.panels, 1, piece.orientation);
            return {
                min: [b.min.x + piece.position[0], b.min.y + piece.position[1], b.min.z + piece.position[2]],
                max: [b.max.x + piece.position[0], b.max.y + piece.position[1], b.max.z + piece.position[2]],
            };
        };
        const tb = worldBox(tray), sb = worldBox(sleeve);
        const size = (b: typeof tb) => b.max.map((v, i) => v - b.min[i]);
        // Tray is the 150-long prism with a ~60 x 60 cross-section (was
        // 150 x 94.4 x 120.5 with rigid wing/lid plates sticking out).
        expect(size(tb)[0]).toBeCloseTo(150, 1);
        expect(size(tb)[1]).toBeCloseTo(60, 1);
        expect(size(tb)[2]).toBeCloseTo(61, 1);
        // Whole closed assembly stays within the sleeve cross-section.
        const overall = [0, 1, 2].map((i) =>
            Math.max(tb.max[i], sb.max[i]) - Math.min(tb.min[i], sb.min[i]));
        expect(overall[0]).toBeCloseTo(150, 1);
        expect(overall[1]).toBeLessThan(63);
        expect(overall[2]).toBeLessThan(63);
        expect(Math.min(tb.min[1], sb.min[1])).toBeGreaterThanOrEqual(0);
        // Sleeve flush with the left end, covering 90 of the 150 length;
        // centres align in y/z so the band wraps the box body.
        expect(sb.min[0]).toBeCloseTo(tb.min[0], 1);
        expect(size(sb)[0]).toBeCloseTo(90, 1);
        expect(size(sb)[0] / size(tb)[0]).toBeGreaterThan(0.5);
        expect(tb.max[0] - sb.max[0]).toBeCloseTo(60, 1); // exposed short end
        // Exposed-end diagonal seams are OUTSIDE the end/top faces, not
        // buried in the wing core's board: gusset tails stack two layers
        // out over the end face, wing top strips one layer over the top.
        for (const id of ['wing-left-tail', 'wing-right-tail']) {
            expect(tray.result.panels.find((p) => p.id === id)!.stackLayer, id).toBe(2);
        }
        for (const id of ['wing-left-top', 'wing-right-top']) {
            expect(tray.result.panels.find((p) => p.id === id)!.stackLayer, id).toBe(-1);
        }
        expect(Math.abs((sb.min[1] + sb.max[1]) / 2 - (tb.min[1] + tb.max[1]) / 2)).toBeLessThan(1);
        expect(Math.abs((sb.min[2] + sb.max[2]) / 2 - (tb.min[2] + tb.max[2]) / 2)).toBeLessThan(1);
        // Oval holes sit on the back face (z < 0), never on the exposed
        // front; the two under the sleeve's x-range are covered by it.
        const shape = foldShape(tray.result.panels, 1);
        const lid = tray.result.panels.find((p) => p.id === 'lid')!;
        expect(lid.holes).toHaveLength(3);
        let covered = 0;
        for (const hole of lid.holes!) {
            const pts = hole.map((q) => shape.place('lid', q).point
                .applyQuaternion(tray.orientation)
                .add(new Vector3(...tray.position)));
            expect(Math.max(...pts.map((v) => v.z))).toBeLessThan(0);
            expect(Math.min(...pts.map((v) => v.y))).toBeGreaterThanOrEqual(tb.min[1] - 0.01);
            // The second oval's edge is exactly flush with the sleeve edge.
            if (Math.min(...pts.map((v) => v.x)) >= sb.min[0] - 0.01
                && Math.max(...pts.map((v) => v.x)) <= sb.max[0] + 0.01) covered++;
        }
        expect(covered).toBe(2);
        // Nothing dips below the floor while folding either.
        for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
            for (const piece of buildAssembly('flip-top-renovate', result, progress, 0.5)) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect(b.min.y + piece.position[1]).toBeGreaterThanOrEqual(-0.01);
            }
        }
    });

    it('thickness is editable inside Pacdora range per grade and regenerates dieline + labels', () => {
        const ranges: Record<string, [number, number]> = {
            'corrugated-n': [0.8, 1], 'corrugated-f': [1, 1.2], 'corrugated-e': [1.1, 2],
            'corrugated-b': [2.5, 3], 'corrugated-custom': [0.8, 3],
            'white-custom': [0.2, 0.8], 'kraft-custom': [0.2, 0.8], 'art-custom': [0.2, 0.5],
            // Deployed-library slug variants must not lock the stepper.
            'corrugated-b-275': [2.5, 3], 'b-flute': [2.5, 3],
        };
        for (const [slug, [min, max]] of Object.entries(ranges)) {
            const range = thicknessRange(fresh, slug);
            expect(range, slug).toEqual({ min, max, fixed: false });
            expect(clampThickness(min - 1, range, slug)).toBeGreaterThanOrEqual(min);
            expect(clampThickness(max + 1, range, slug)).toBe(max);
            // Editing thickness inside the range regenerates geometry/labels.
            const thin = generateDieline(drawingForMaterial({ ...fresh, thickness: min }, slug.startsWith('corrugated') || slug.includes('flute') ? 'corrugated-b' : slug));
            const thick = generateDieline(drawingForMaterial({ ...fresh, thickness: max }, slug.startsWith('corrugated') || slug.includes('flute') ? 'corrugated-b' : slug));
            expect(thick.overallSize, slug).not.toEqual(thin.overallSize);
            expect(signature({ ...fresh, thickness: max })).not.toBe(signature({ ...fresh, thickness: min }));
        }
        // B-flute at Pacdora's 2.5 mm floor vs 3 mm top: overall labels move.
        const b25 = generateDieline({ ...fresh, thickness: 2.5 });
        const b30 = generateDieline({ ...fresh, thickness: 3 });
        expect(b30.overallSize.width).toBeCloseTo(384, 6); // sweep: B width drops below E
        expect(b30.overallSize.height).toBeGreaterThan(b25.overallSize.height);
    }, 30000);

    it('final audit: flap defaults/min/max clamp, bleed/safe, glue/slots, export dims, 3D board', () => {
        const fields = flapFields(fresh);
        const expectField = (k: string, v: number, min: number, max: number) => {
            const f = (fields as Record<string, {value:number;min:number;max:number}>)[k];
            expect(f, k).toBeTruthy();
            expect(f.value).toBeCloseTo(v, 3); expect(f.min).toBeCloseTo(min, 3); expect(f.max).toBeCloseTo(max, 3);
        };
        expectField('renovateWing', 69.5, 5, 90);
        expectField('renovateLid', 84.9, 30, 160);
        expectField('renovateTip', 13, 0, 60);
        expectField('renovateSleeve', 90, 10, 150);
        expectField('renovateGlue', 13, 0, 40);
        expectField('partGap', 6, 0, 80);
        expectField('bleed', 3, 0, 10);
        // Out-of-range flap values clamp to min/max geometry.
        const over = signature({ ...fresh, flapSizes: { renovateWing: 9999 } });
        const atMax = signature({ ...fresh, flapSizes: { renovateWing: 90 } });
        expect(over).toBe(atMax);
        const r = generateDieline(fresh);
        expect(r.bleed).toBe(3);
        expect(r.bleedPath).toBeTruthy();
        expect(r.safePath).toBeTruthy();
        expect(r.cutPath).toBeTruthy();
        expect(r.creasePaths.length).toBeGreaterThan(5);
        // Glue trapezoid + edge slots + oval lock holes present.
        expect(r.panels.some((p) => /glue/i.test(p.id + p.name))).toBe(true);
        expect(r.panels.find((p) => p.id === 'lid')!.holes).toHaveLength(3);
        expect(r.panels.filter((p) => p.id.includes('-tab-'))).toHaveLength(4); // 10-wide side tabs w/ edge slots in outline
        // Export dimensions carry the design area.
        const svg = dielineToSvg(r);
        expect(svg).toContain('385');
        const dxf = dielineToDxf(r);
        expect(dxf).toContain('385');
        // 3D board thickness lifts pieces; animation progress folds both.
        const thin = buildAssembly('flip-top-renovate', r, 1, 0.5);
        const thick = buildAssembly('flip-top-renovate', r, 1, 3);
        expect(thick[0].position[1]).not.toBeCloseTo(thin[0].position[1], 6);
        expect(buildAssembly('flip-top-renovate', r, 0.5, 0.5).every((x) => x.fold === 0.5)).toBe(true);
    }, 30000);
});

describe('157080 checklist 2026-12-28 (stepped thickness, DXF edges, bleed, labels)', () => {
    const at = (stock: string, t: number, extra: Partial<BoxParams> = {}) =>
        generateDieline(drawingForMaterial({ ...fresh, thickness: t, ...extra }, stock));
    const sleeveH = (stock: string, t: number, extra: Partial<BoxParams> = {}) =>
        extractPart(at(stock, t, extra), 'sleeve').overallSize.height;
    // Cut paths are M/L polylines, creases single M-L segments; parse both.
    const pathSegs = (d: string) => {
        const segs: number[][] = [];
        let cur: number[] | null = null, start: number[] | null = null;
        for (const m of d.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)|Z/g)) {
            if (m[0] === 'Z') {
                if (cur && start) segs.push([...cur, ...start]);
                cur = start;
                continue;
            }
            const p = [Number(m[2]), Number(m[3])];
            if (m[1] === 'M') start = p;
            else if (cur) segs.push([...cur, ...p]);
            cur = p;
        }
        return segs;
    };
    const hasSeg = (segs: number[][], x1: number, y1: number, x2: number, y2: number) =>
        segs.some(([a, b, c, d]) =>
            (Math.abs(a - x1) < 0.01 && Math.abs(b - y1) < 0.01
                && Math.abs(c - x2) < 0.01 && Math.abs(d - y2) < 0.01)
            || (Math.abs(a - x2) < 0.01 && Math.abs(b - y2) < 0.01
                && Math.abs(c - x1) < 0.01 && Math.abs(d - y1) < 0.01));

    it('custom thickness min/mid/max follows the stepped formula in every category', { timeout: 120_000 }, () => {
        // Overall 386-2t wide (gap 6). The sleeve goes by the board alone, 14 a mm (Pacdora's drawings of 2026-12-30 at
        // 0.2 to 0.9 mm): the 259.5+4t assumed for paper before was right at 0.5 only.
        for (const [stock, ts] of [['white-custom', [0.2, 0.5, 0.8]], ['kraft-custom', [0.2, 0.5, 0.8]],
            ['art-custom', [0.2, 0.35, 0.5]]] as const) {
            for (const t of ts) {
                const r = at(stock, t);
                expect(r.overallSize.width, `${stock} t=${t}`).toBeCloseTo(386 - 2 * t, 6);
                expect(r.overallSize.height, `${stock} t=${t}`).toBeCloseTo(397.853 + 3 * t, 3);
                expect(sleeveH(stock, t), `${stock} sleeve t=${t}`).toBeCloseTo((t < 0.575 ? 254.5 : 254) + 14 * t, 6);
                expect(r.bleed, `${stock} bleed t=${t}`).toBe(3);
            }
        }
        // Corrugated: sleeve 254+14t; spacing steps 6 -> 10 between 1.1 and
        // 1.2 mm (both read 2026-12-30), so E-flute at its 1.1 floor is
        // 383.8 wide (wing 68.9), not the 387.8 assumed before.
        for (const [stock, t, width, sleeve] of [
            ['corrugated-custom', 0.8, 384.4, 265.2], ['corrugated-n', 0.8, 384.4, 265.2],
            ['corrugated-n', 1, 384, 268], ['corrugated-f', 1.1, 383.8, 269.4],
            ['corrugated-e', 1.1, 383.8, 269.4], ['corrugated-e', 2, 386, 282],
            ['corrugated-b', 2.5, 385, 289], ['corrugated-b', 2.75, 384.5, 292.5],
            ['corrugated-custom', 3, 384, 296],
        ] as const) {
            const r = at(stock, t);
            expect(r.overallSize.width, `${stock} t=${t}`).toBeCloseTo(width, 6);
            expect(r.overallSize.height, `${stock} t=${t}`).toBeCloseTo(397.853 + 3 * t, 3);
            expect(sleeveH(stock, t), `${stock} sleeve t=${t}`).toBeCloseTo(sleeve, 6);
            expect(r.bleed, `${stock} bleed t=${t}`).toBe(5);
        }
        const eFloor = drawingForMaterial({ ...fresh, thickness: 1.1 }, 'corrugated-e');
        const fields = flapFields(eFloor);
        expect(fields.partGap.value).toBe(6);
        expect(fields.renovateWing.value).toBe(68.9);
        // The lid label/field is the drawn lid height at every thickness
        // (it used to stay 84.9 while the panel grew to 92.353 on B-flute).
        const bFlute = drawingForMaterial({ ...fresh, thickness: 3 }, 'corrugated-b');
        const lid = at('corrugated-b', 3).panels.find((q) => q.id === 'lid')!;
        const lidH = Math.max(...lid.polygon.map((q) => q.y)) - Math.min(...lid.polygon.map((q) => q.y));
        expect(lidH).toBeCloseTo(84.853, 3);
        expect(flapFields(bFlute).renovateLid.value).toBe(84.9);
        const mark = flapMarks(at('corrugated-b', 3), bFlute, 'outside', null)
            .find((m) => m.key === 'renovateLid')!;
        expect(Math.hypot(mark.line!.b.x - mark.line!.a.x, mark.line!.b.y - mark.line!.a.y)).toBeCloseTo(lidH, 3);
    });

    it('DXF edge details: slit directions, gusset fold, tab hinge gaps, stub cuts', () => {
        const r = generateDieline(fresh);
        const panel = (id: string) => r.panels.find((q) => q.id === id)!;
        // Wing slit opens inward from x106 (was mirrored to x105.25) at
        // the DXF height y241.353..256.353 (was 1 mm high).
        const slit = panel('wing-left').slits!.filter((q) => q.a.y > 230);
        expect(Math.min(...slit.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(106, 6);
        expect(Math.max(...slit.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(106.75, 6);
        expect(Math.min(...slit.flatMap((q) => [q.a.y, q.b.y]))).toBeCloseTo(241.353, 3);
        expect(Math.max(...slit.flatMap((q) => [q.a.y, q.b.y]))).toBeCloseTo(256.353, 3);
        // Wall slot x165.25..166.5 (was mirrored across the column edge).
        const slot = panel('wall-top').slits!.filter((q) => q.a.x < 200);
        expect(Math.min(...slot.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(165.25, 6);
        expect(Math.max(...slot.flatMap((q) => [q.a.x, q.b.x]))).toBeCloseTo(166.5, 6);
        // The wing edge below the base is a fold (DXF), never a cut; the
        // wing diagonal crease ends at x164.5 (was 166.5).
        const creases = r.creasePaths.flatMap(pathSegs);
        const cuts = pathSegs(r.cutPath);
        expect(hasSeg(creases, 165.5, 218.853, 165.5, 338.353)).toBe(true);
        expect(hasSeg(cuts, 165.5, 278.853, 165.5, 338.353)).toBe(false);
        expect(hasSeg(creases, 106, 277.353, 164.5, 218.853)).toBe(true);
        expect(hasSeg(creases, 165.5, 218.853, 315.5, 218.853)).toBe(true); // base fold
        expect(hasSeg(creases, 166, 339.853, 315, 339.853)).toBe(true); // bottom flap fold
        expect(hasSeg(creases, 166, 97.853, 315, 97.853)).toBe(true); // lid fold inset
        // Tab folds sit on the 149 wall edge x166 (not the 150 column
        // edge x165.5) and stop either side of the slot, exactly the DXF
        // fold segments; the lid-flap fold stays at x165.5.
        expect(hasSeg(creases, 166, 98.353, 166, 117.053)).toBe(true);
        // The two DXF segments either side of y157.853 merge into one
        // collinear crease here; coverage is the same.
        expect(hasSeg(creases, 166, 138.653, 166, 177.053)).toBe(true);
        expect(hasSeg(creases, 166, 198.653, 166, 217.853)).toBe(true);
        expect(hasSeg(creases, 315, 98.353, 315, 117.053)).toBe(true);
        expect(hasSeg(creases, 165.5, 13, 165.5, 97.853)).toBe(true);
        expect(creases.some(([a, b, c, d]) => a === 166 && c === 166
            && Math.min(b, d) < 120 && Math.max(b, d) > 120 && Math.max(b, d) < 130)).toBe(false);
        // Step cuts where the 149 walls meet the 150 column: at the lid,
        // the base diagonal, and the bottom-flap diagonals.
        expect(hasSeg(cuts, 165.5, 97.853, 166, 97.853)).toBe(true);
        expect(hasSeg(cuts, 166, 97.853, 166, 98.353)).toBe(true);
        expect(hasSeg(cuts, 166, 98.353, 156, 108.353)).toBe(true); // tab diagonal
        expect(hasSeg(cuts, 156, 207.853, 166, 217.853)).toBe(true); // tab diagonal
        expect(hasSeg(cuts, 166, 217.853, 165.5, 218.853)).toBe(true);
        expect(hasSeg(cuts, 165.5, 338.853, 166, 339.853)).toBe(true);
        expect(hasSeg(cuts, 315.5, 338.853, 315, 339.853)).toBe(true);
        expect(panel('lid-flap-left').slits).toHaveLength(8);
        expect(panel('bottom-flap').polygon).toContainEqual({ x: 166, y: 339.853 });
    });

    it('every DXF fixture cut/fold line is covered by the generated sheet', () => {
        // Parse the reference DXF (ENTITIES only; x' = x-30, y' = 462.353-y)
        // and check each cuts/folds LINE against the generated cut/crease
        // segments. ARC/ELLIPSE entities are asserted by their centres,
        // endpoints and midpoints in the tests above.
        const raw = readFileSync(
            'resources/js/fixtures/dielines/packaging-renovate-157080-150x60x60-white-350g-0.5mm-reference.dxf', 'utf8');
        const lines = raw.split(/\r?\n/);
        const fixture: Record<string, number[][]> = { cuts: [], folds: [] };
        let inEntities = false, type = '', layer = '', vals: Record<string, number> = {};
        const flush = () => {
            if (type === 'LINE' && fixture[layer]) {
                fixture[layer].push([vals[10] - 30, 462.353 - vals[20], vals[11] - 30, 462.353 - vals[21]]);
            }
        };
        for (let i = 0; i + 1 < lines.length; i += 2) {
            const code = lines[i].trim(), value = lines[i + 1].trim();
            if (code === '2' && value === 'ENTITIES') inEntities = true;
            else if (inEntities && code === '0' && value === 'ENDSEC') { flush(); break; }
            else if (!inEntities) continue;
            else if (code === '0') { flush(); type = value; layer = ''; vals = {}; }
            else if (code === '8') layer = value;
            else if (['10', '20', '11', '21'].includes(code)) vals[Number(code)] = Number(value);
        }
        expect(fixture.cuts.length).toBeGreaterThan(100);
        expect(fixture.folds.length).toBeGreaterThan(35);
        const r = generateDieline(fresh);
        const distToSeg = (x: number, y: number, s: number[]) => {
            const dx = s[2] - s[0], dy = s[3] - s[1];
            const len2 = dx * dx + dy * dy;
            const u = len2 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / len2)) : 0;
            return Math.hypot(x - (s[0] + u * dx), y - (s[1] + u * dy));
        };
        const check = (want: number[][], got: number[][], label: string) => {
            for (const s of want) {
                if (Math.hypot(s[2] - s[0], s[3] - s[1]) < 0.01) continue;
                for (const u of [0, 0.25, 0.5, 0.75, 1]) {
                    const x = s[0] + (s[2] - s[0]) * u, y = s[1] + (s[3] - s[1]) * u;
                    const d = Math.min(...got.map((g) => distToSeg(x, y, g)));
                    expect(d, `${label} ${s.join(',')} @${u}`).toBeLessThan(0.02);
                }
            }
        };
        check(fixture.cuts, pathSegs(r.cutPath), 'cut');
        check(fixture.folds, r.creasePaths.flatMap(pathSegs), 'fold');
    });

    it('sleeve panel dimensions top-down D/W/D/W in every category and thickness', { timeout: 120_000 }, () => {
        const heights = (stock: string, t: number) => [1, 2, 3, 4].map((i) => {
            const poly = at(stock, t).panels.find((q) => q.id === `sleeve-${i}`)!.polygon;
            return Math.max(...poly.map((q) => q.y)) - Math.min(...poly.map((q) => q.y));
        });
        // [62,62.5,62,62] at t=0.5, largest panel second. Thinner or thicker paper goes by the same 3 and 4 boards as
        // corrugated (Pacdora's drawings of 2026-12-30), not by one board a panel as assumed before.
        for (const [stock, t] of [['white-210g', 0.27], ['white-400g', 0.55], ['kraft-190g', 0.26],
            ['kraft-350g', 0.46], ['art-200g', 0.2], ['art-350g', 0.32],
            ['white-custom', 0.8], ['kraft-custom', 0.2], ['art-custom', 0.35]] as const) {
            const h = heights(stock, t);
            const trim = t < 0.575 ? 0 : 0.5;
            [60.5 + 3 * t, 60.5 + 4 * t, 60.5 + 3 * t, 60 + 4 * t - trim].forEach((v, i) =>
                expect(h[i], `${stock} t=${t} panel${i + 1}`).toBeCloseTo(v, 6));
            expect(sleeveH(stock, t), `${stock} sleeve total`).toBeCloseTo(254.5 - trim + 14 * t, 6);
        }
        // Corrugated DXF folds top-down: N 63.5/64.5/63.5/63.5,
        // F 64.1/65.3/64.1/64.3, E 65/66.5/65/65.5, B2.5 68/70.5/68/69.5,
        // B3 69.5/72.5/69.5/71.5; custom extremes follow the same order.
        for (const [stock, t, want] of [
            ['corrugated-n', 1, [63.5, 64.5, 63.5, 63.5]],
            ['corrugated-f', 1.2, [64.1, 65.3, 64.1, 64.3]],
            ['corrugated-e', 1.5, [65, 66.5, 65, 65.5]],
            ['corrugated-b', 2.5, [68, 70.5, 68, 69.5]],
            ['corrugated-b', 2.9, [69.2, 72.1, 69.2, 71.1]],
            ['corrugated-b', 3, [69.5, 72.5, 69.5, 71.5]],
            ['corrugated-custom', 0.8, [62.9, 63.7, 62.9, 62.7]],
        ] as const) {
            heights(stock, t).forEach((h, i) =>
                expect(h, `${stock} t=${t} panel${i + 1}`).toBeCloseTo(want[i], 6));
            expect(sleeveH(stock, t), `${stock} sleeve total`).toBeCloseTo(254 + 14 * t, 6);
        }
    });

    it('bleed is one outline per piece wrapping the sleeve glue, paper 3 / corrugated 5', () => {
        const r = generateDieline(fresh);
        expect((r.bleedPath.match(/M/g) || []).length).toBe(2);
        expect(r.bleedPath).toContain('299.103'); // sleeve glue bottom + 3 (DXF 299.103)
        const sleeve = extractPart(r, 'sleeve');
        const ys = [...sleeve.bleedPath.matchAll(/-?\d+\.?\d*/g)].map((m) => Number(m[0]));
        expect(Math.max(...ys.filter((_, i) => i % 2 === 1))).toBeCloseTo(261.5 + 3, 3);
        // N-flute: gap 6 with bleed 5, the two outlines overlap in the gap
        // as separate subpaths, bounds -5..389.
        const n = at('corrugated-n', 1);
        expect(n.bleed).toBe(5);
        expect((n.bleedPath.match(/M/g) || []).length).toBe(2);
        expect(n.bleedPath).toContain('-5');
        expect(n.bleedPath).toContain('389');
        // No stock at the paper-custom top still bleeds 3.
        expect(generateDieline({ ...fresh, thickness: 0.8 }).bleed).toBe(3);
    });

    it('no piece names; inside and overall dims follow the pieces', () => {
        const r = generateDieline(fresh);
        expect(r.sheetLabels).toBeUndefined(); // no names on the sheet
        expect(pickBasicDimensions(r, 'outside', fresh).map((s) => s.valueMm)).toEqual([150, 60, 60]);
        expect(buildOverallDimensionSpecs(r).map((s) => Math.round(s.valueMm * 100) / 100))
            .toEqual([90, 261.5, 289, 399.35]);
        // No turn-in panels, so no orange shading can appear for this box.
        expect(r.panels.some((p) => p.id.includes('turnin-'))).toBe(false);
    });

    it('odd size sweep stays finite with sound counts and no piece overlap', { timeout: 120_000 }, () => {
        const sizes: [number, number, number][] = [
            [61, 37, 43], [97, 53, 71], [213, 89, 47], [301, 121, 133],
            [83, 199, 59], [401, 67, 181], [57, 41, 29], [173, 131, 97],
        ];
        for (const [length, width, depth] of sizes) {
            for (const [stock, t] of [['white-350g', 0.5], ['corrugated-b', 3]] as const) {
                const p = drawingForMaterial({ ...fresh, length, width, depth, thickness: t }, stock);
                const r = generateDieline(p);
                const tag = `${length}x${width}x${depth} ${stock}`;
                expect(r.panels, tag).toHaveLength(20);
                // As many ovals, half the width wide, as leave 8 mm between them (Pacdora's drawings: 1 to 11).
                expect(r.panels.find((q) => q.id === 'lid')!.holes, tag).toHaveLength(Math.max(1, Math.floor(length / (width / 2 + 8))));
                expect(r.panels.every((q) => q.polygon.every((pt) =>
                    Number.isFinite(pt.x) && Number.isFinite(pt.y))), tag).toBe(true);
                expect(r.cutPath, tag).not.toContain('NaN');
                expect(validateParams(p), tag).toEqual([]);
                const sleeve = r.panels.filter((q) => q.part === 'sleeve');
                // Pacdora measures the space from the wing: on a wide, low box its lid flap reaches over the sleeve.
                const tray = r.panels.filter((q) => q.id === 'wing-left');
                const sleeveRight = Math.max(...sleeve.flatMap((q) => q.polygon.map((pt) => pt.x)));
                const trayLeft = Math.min(...tray.flatMap((q) => q.polygon.map((pt) => pt.x)));
                expect(trayLeft - sleeveRight, `${tag} piece gap`).toBeGreaterThanOrEqual(5.99);
            }
        }
        // Sleeve panels alternate the D/W cross-section allowances (largest second).
        const odd = at('white-350g', 0.5, { length: 83, width: 199, depth: 59 });
        const heights = [1, 2, 3, 4].map((i) => {
            const poly = odd.panels.find((q) => q.id === `sleeve-${i}`)!.polygon;
            return Math.max(...poly.map((q) => q.y)) - Math.min(...poly.map((q) => q.y));
        });
        heights.forEach((h, i) => expect(h).toBeCloseTo([61, 201.5, 61, 201][i], 6));
    });

    it('3D open/mid/close: both pieces fold, nothing below the floor, band conceals ovals', { timeout: 120_000 }, () => {
        const r = generateDieline(fresh);
        for (const progress of [0, 0.25, 0.5, 0.75, 0.9, 1]) {
            const pieces = buildAssembly('flip-top-renovate', r, progress, 0.5);
            expect(pieces.map((q) => q.key).sort()).toEqual(['sleeve', 'tray']);
            for (const piece of pieces) {
                const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                expect([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite),
                    `${progress} ${piece.key}`).toBe(true);
                expect(b.min.y + piece.position[1], `${progress} ${piece.key} floor`)
                    .toBeGreaterThanOrEqual(-0.01);
            }
        }
        // Closed band state is asserted in detail above (sleeve flush,
        // 90 of 150 covered, ovals on the back face, two under the band).
        const closed = buildAssembly('flip-top-renovate', r, 1, 0.5);
        const sleeve = closed.find((q) => q.key === 'sleeve')!;
        const sb = foldedBounds(sleeve.result.panels, 1, sleeve.orientation);
        expect(sb.max.x - sb.min.x).toBeCloseTo(90, 1);
        expect(sb.max.y - sb.min.y).toBeCloseTo(62.5, 1);
        expect(sb.max.z - sb.min.z).toBeCloseTo(62, 1);
    });
});
