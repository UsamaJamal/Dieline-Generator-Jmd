import { describe, expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { buildPrintPdf } from '../export/pdf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups } from './flaps';
import { area, extractPart, generateDieline, union, validateParams } from './index';
import { SLEEVE_TUCK_FRONT_CALIBRATION } from './styles/sleeve-tuck-front';

/**
 * Pacdora 150120 Sleeve box (tuck front), Manufacture 300 x 200 x 60 mm.
 * Measured overall cut: t0.2 white-custom DXF 763x583.4 (box 543x580.2,
 * sleeve 200x548.5, bleed 5), t0.32 art-350 763x583.94, t0.5 white-350
 * 763x584.75 (sleeve 200x551.5), t1.5 E-flute 773x588.75, t5 A-flute DXF
 * 794x603.5 (box 574x580, sleeve 200x595, bleed 5). Between measured
 * points the calibration interpolates; that is not claimed as verified.
 */
const seed: BoxParams = {
    style: 'sleeve-tuck-front', length: 300, width: 200, depth: 60,
    thickness: 0.5, unit: 'mm', construction: 'folding',
};
const fresh = catalogueMeasurement(seed, 'sleeve-tuck-front')!.params;
// The full grade list comes from the admin material library, as in the editor.
registerMaterials(snapshot.materials.map((m) => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const designArea = (t: number) => {
    const r = generateDieline({ ...fresh, thickness: t });
    return { width: r.overallSize.width, height: r.overallSize.height, result: r };
};

/** Every grade Pacdora lists for 150120, with its board thickness (mm). */
const GRADES: Record<string, number> = {
    'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'white-custom': 0.5,
    'kraft-120g': 0.14, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'kraft-custom': 0.5,
    'art-200g': 0.2, 'art-350g': 0.32, 'art-custom': 0.2,
    'corrugated-n': 1, 'corrugated-f': 1.2, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4,
    'corrugated-be': 4, 'corrugated-a': 5, 'corrugated-custom': 1.5,
};

describe('150120 sleeve tuck front', () => {
    it('catalogue preset is the recorded Manufacture factory size on 350g white', () => {
        const preset = catalogueMeasurement(seed, 'sleeve-tuck-front')!;
        expect(preset.material).toBe('white-350g');
        expect(preset.params).toMatchObject({ length: 300, width: 200, depth: 60, thickness: 0.5, measuredPaperPreset: true });
        expect(isManufactureTemplate(fresh, 'white-350g')).toBe(true);
        // A saved design with its own size/flaps is not rewritten to the preset.
        const saved = { ...seed, length: 250, flapSizes: { sleeveGlue: 25 } };
        expect(catalogueMeasurement(saved, 'sleeve-tuck-front')).toBeUndefined();
        expect(generateDieline(saved).overallSize.width).not.toBe(generateDieline(fresh).overallSize.width);
    });

    it('matches every measured Pacdora overall exactly (white0.2/art/white350/E/A5)', () => {
        for (const [t, width, height] of SLEEVE_TUCK_FRONT_CALIBRATION.points) {
            const area150120 = designArea(t);
            expect(area150120.width, `t=${t} width`).toBeCloseTo(width, 6);
            expect(area150120.height, `t=${t} height`).toBeCloseTo(height, 6);
        }
    });

    it('offers every listed grade and the dieline changes with every thickness', () => {
        const offered = pickerMaterialGroups(fresh).flatMap((g) => g.items);
        const byValue = new Map(offered.map((item) => [item.value, item]));
        const seen = new Map<number, string>();
        for (const [stock, t] of Object.entries(GRADES)) {
            const item = byValue.get(stock);
            expect(item, stock).toBeDefined();
            expect(item!.disabled, stock).not.toBe(true);
            const caliper = catalogueCaliper(fresh, stock, item!.thicknessMm) ?? item!.thicknessMm;
            expect(caliper, stock).toBeCloseTo(t, 6);
            const params = drawingForMaterial({ ...fresh, thickness: caliper! }, stock);
            expect(validateParams(params), stock).toEqual([]);
            const { result } = designArea(caliper!);
            // Same thickness (e.g. C and BE, both 4 mm) may share a sheet;
            // every distinct thickness must give a distinct dieline.
            const signature = `${result.overallSize.width}x${result.overallSize.height}:${result.cutPath.length}`;
            if (seen.has(caliper!)) expect(signature, stock).toBe(seen.get(caliper!));
            else {
                expect([...seen.values()], stock).not.toContain(signature);
                seen.set(caliper!, signature);
            }
        }
        // Height grows monotonically with thickness across all grades.
        const heights = [...seen.keys()].sort((a, b) => a - b).map((t) => designArea(t).height);
        expect(heights).toEqual([...heights].sort((a, b) => a - b));
        expect(new Set(heights).size).toBe(heights.length);
        // Multiwall greyed visible, A-flute enabled (live 2026-12-28).
        for (const slug of ['corrugated-bb','corrugated-bc','corrugated-ab','corrugated-ac','corrugated-aa','corrugated-bcb','corrugated-bac','corrugated-baa','corrugated-aca','corrugated-aaa']) {
            const item = byValue.get(slug);
            if (item) expect(item.disabled, slug).toBe(true);
        }
        expect(byValue.get('corrugated-a')!.disabled).not.toBe(true);
    });

    it('box and sleeve piece dimensions at every grade and custom 0.1 step (local sweep)', () => {
        const bounds = (part: string, t: number) => {
            const r = generateDieline({ ...fresh, thickness: t });
            const pts = r.panels.filter((q) => q.part === part).flatMap((q) => q.polygon);
            return { w: Math.max(...pts.map((q) => q.x)) - Math.min(...pts.map((q) => q.x)), h: Math.max(...pts.map((q) => q.y)) - Math.min(...pts.map((q) => q.y)), r };
        };
        for (const t of [...new Set(Object.values(GRADES)), ...Array.from({length: 8}, (_,i)=>0.2+i*0.1), 0.8,0.9,1,1.1,1.2,1.5,2,2.5,3,4,5]) {
            const tray = bounds('tray', t), sleeve = bounds('sleeve', t);
            // Sleeve DXF panels: large W+2+3t, sideA D+2+2t, sideB
            // D+1.5+2t (to t2, then +1.5/mm), glue 19.
            expect(sleeve.w, `sleeve w t=${t}`).toBeCloseTo(200, 6);
            const tc = Math.min(t, 5);
            expect(sleeve.h, `sleeve h t=${t}`).toBeCloseTo(
                2*(202+3*tc) + (62+2*tc) + (61.5+2*Math.min(t,2)+1.5*Math.max(0,tc-2)) + 19
                + SLEEVE_TUCK_FRONT_CALIBRATION.sleeveDelta(t), 6);
            expect(tray.w + 20 + sleeve.w, `overall w t=${t}`).toBeCloseTo(tray.r.overallSize.width, 6);
            expect(tray.r.overallSize.height, `overall h t=${t}`).toBeGreaterThanOrEqual(tray.h);
            expect(tray.r.bleed).toBe(5);
        }
        // Measured DXF piece sizes exact.
        expect(bounds('tray', 0.2).w).toBeCloseTo(543, 6);
        expect(bounds('tray', 0.2).h).toBeCloseTo(580.2, 6);
        expect(bounds('sleeve', 0.2).h).toBeCloseTo(548.5, 6);
        expect(bounds('sleeve', 0.5).h).toBeCloseTo(551.5, 6);
        expect(bounds('tray', 5).w).toBeCloseTo(574, 6);
        expect(bounds('sleeve', 5).h).toBeCloseTo(595, 6);
        // Live screenshot 2026-12-28 white-400 t0.55: tray 543x580.55,
        // sleeve 200x552 (width does not grow on paper grades).
        expect(bounds('tray', 0.55).w).toBeCloseTo(543, 6);
        expect(bounds('tray', 0.55).h).toBeCloseTo(580.55, 6);
        expect(bounds('sleeve', 0.55).h).toBeCloseTo(552, 6);
        // Live custom-kraft screenshots 2026-12-28: sleeve stepped 0.5
        // shorter from t0.6 (t0.6 552 not 552.5, t0.7 Pacdora 553 not
        // 553.5, t0.8 554); corrugated sleeve anchors exact.
        for (const [t,h] of [[0.6,552],[0.7,553],[0.8,554],[1,556],[1.2,558],[1.5,561],[2,566],[3,576],[4,586],[4.5,590],[5,595]] as const) {
            expect(bounds('sleeve', t).h, `sleeve h t=${t}`).toBeCloseTo(h, 6);
            expect(bounds('tray', t).h, `tray h t=${t}`).toBeCloseTo(580 + t, 6);
        }
        // Live corrugated anchors: tray width/height, sleeve height.
        for (const [t,w,h] of [[0.8,543,580.8],[1,549,581],[1.2,550,581.2],[1.5,553,581.5],[2,554,582],[3,562,583],[4,568,584],[5,574,585]] as const) {
            expect(bounds('tray', t).w, `tray w t=${t}`).toBeCloseTo(w, 6);
            expect(bounds('tray', t).h, `tray h t=${t}`).toBeCloseTo(h, 6);
        }
        // Material list exactly Pacdora's: admin extra grades never show.
        const offered = pickerMaterialGroups(fresh).flatMap((g) => g.items.map((i) => i.value));
        for (const extra of ['kraft-200g','kraft-300g','kraft-400g','white-100g','art-157g']) expect(offered).not.toContain(extra);
    });

    it('is a two-piece sheet (tray + sleeve) with sound panels', () => {
        const result = generateDieline(fresh);
        expect(result.parts).toEqual(['tray', 'sleeve']);
        expect(result.combinedSheet).toBe(true);
        expect(result.bleed).toBe(5);
        const ids = result.panels.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toEqual(expect.arrayContaining([
            'base', 'back', 'front', 'lid', 'front-tuck', 'lid-side-left', 'lid-side-right',
            'corner-back-left', 'corner-front-right', 'side-left', 'inner-left', 'side-right', 'inner-right',
            'front-side-left', 'front-side-right',
            'sleeve-bottom', 'sleeve-side-a', 'sleeve-top', 'sleeve-side-b', 'sleeve-glue',
        ]));
        expect(result.panels.filter((p) => !p.parentId).map((p) => p.id).sort()).toEqual(['base', 'sleeve-bottom']);
        const total = result.panels.reduce((s, p) => s + area(p.polygon), 0);
        const merged = union(result.panels.map((p) => p.polygon)).reduce((s, p) => s + area(p), 0);
        expect(merged).toBeCloseTo(total, 0);
        for (const part of ['tray', 'sleeve']) {
            const piece = extractPart(result, part);
            expect(piece.panels.length).toBeGreaterThan(0);
            expect(piece.panels.every((p) => p.part === part)).toBe(true);
            expect(piece.cutPath).toContain('M');
            expect(piece.creasePaths.length).toBeGreaterThan(0);
        }
        // 20 mm tray-to-sleeve spacing between the two pieces.
        const trayRight = Math.max(...result.panels.filter((p) => p.part === 'tray').flatMap((p) => p.polygon.map((q) => q.x)));
        const sleeveLeft = Math.min(...result.panels.filter((p) => p.part === 'sleeve').flatMap((p) => p.polygon.map((q) => q.x)));
        expect(sleeveLeft - trayRight).toBeCloseTo(20, 6);
    });

    it('flap defaults are the recorded detail values and edits change the sheet', () => {
        const fields = flapFields(fresh);
        expect(flapGroups(fresh).map((g) => g.key)).toEqual([
            'sleeveCorner', 'sleeveLock', 'sleeveInner', 'sleeveLidSide', 'sleeveFrontSide', 'sleeveBand', 'partGap', 'bleed',
        ]);
        expect(fields.sleeveCorner.value).toBe(80);
        expect(fields.sleeveLock.value).toBe(50.8);
        expect(fields.sleeveInner.value).toBe(61.5);
        expect(fields.sleeveLidSide.value).toBe(59.5);
        expect(fields.sleeveFrontSide.value).toBe(52);
        expect(fields.sleeveBand.value).toBe(200);
        expect(fields.sleeveGlue.value).toBe(19);
        expect(fields.partGap.value).toBe(20);
        expect(fields.bleed.value).toBe(5);
        const wider = generateDieline({ ...fresh, flapSizes: { standard: true, sleeveBand: 150 } });
        expect(wider.overallSize.width).toBeCloseTo(generateDieline(fresh).overallSize.width - 50, 6);
    });

    it('custom sizes, inches and the window option generate', () => {
        const custom = generateDieline({ ...fresh, length: 200, width: 150, depth: 40, thickness: 0.42 });
        expect(custom.overallSize.width).toBeLessThan(generateDieline(fresh).overallSize.width);
        const inches = generateDieline({
            ...fresh, unit: 'in', length: 300 / 25.4, width: 200 / 25.4, depth: 60 / 25.4, thickness: 0.5 / 25.4,
        });
        expect(inches.overallSize.width).toBeCloseTo(generateDieline(fresh).overallSize.width, 3);
        expect(inches.overallSize.height).toBeCloseTo(generateDieline(fresh).overallSize.height, 3);
        const windowed = generateDieline({ ...fresh, options: { window: true } });
        expect(windowed.panels.find((p) => p.id === 'lid')!.holes).toHaveLength(1);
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
        const pdf = await buildPrintPdf([{ name: 'Outside', result, artwork: null }], { title: '150120', params: fresh, material: 'white-350g' });
        expect(pdf.length).toBeGreaterThan(1000);
        expect(new TextDecoder().decode(pdf.slice(0, 4))).toBe('%PDF');
    });

    it('custom thickness at both range ends of every category and flute generates (local-only, unverified vs Pacdora)', () => {
        // Ranges are the editor's generic Pacdora-family ranges; 150120's own
        // per-grade ranges and greyed states were not swept live.
        for (const stock of Object.keys(GRADES)) {
            const range = thicknessRange(fresh, stock);
            expect(range, stock).not.toBeNull();
            for (const t of [range!.min, range!.max]) {
                const params = drawingForMaterial({ ...fresh, thickness: t }, stock);
                expect(validateParams(params), `${stock} t=${t}`).toEqual([]);
                const { width, height } = designArea(t);
                expect(Number.isFinite(width) && width > 0, `${stock} t=${t}`).toBe(true);
                expect(Number.isFinite(height) && height > 0, `${stock} t=${t}`).toBe(true);
            }
            // Overall height never shrinks as board thickens inside a range.
            expect(designArea(range!.max).height, stock).toBeGreaterThanOrEqual(designArea(range!.min).height);
        }
    });

    it('parametric sizes at 60% and 150% generate with flap defaults held (local-only)', () => {
        for (const k of [0.6, 1.5]) {
            const r = generateDieline({ ...fresh, length: 300 * k, width: 200 * k, depth: 60 * k });
            expect(r.panels.length).toBe(generateDieline(fresh).panels.length);
            expect(r.overallSize.width).toBeGreaterThan(0);
            expect(r.bleed).toBe(5);
        }
    });

    it('blue flap labels are placed for every Details group', () => {
        const result = generateDieline(fresh);
        const labels = flapMarks(result, fresh, 'outside', null);
        expect(labels.map((l) => l.key).sort()).toEqual(
            ['bleed', 'partGap', 'sleeveBand', 'sleeveCorner', 'sleeveFrontSide', 'sleeveInner', 'sleeveLidSide', 'sleeveLock'].sort());
        expect(labels.map((l) => l.text)).toEqual(expect.arrayContaining(['80', '50.8', '61.5', '59.5', '52', '200', '20', '5']));
    });

    it('builds a two-piece 3D assembly', () => {
        const result = generateDieline(fresh);
        for (const progress of [0, 0.5, 1]) {
            const pieces = buildAssembly('sleeve-tuck-front', result, progress, 0.5);
            expect(pieces.map((p) => p.key).sort()).toEqual(['sleeve', 'tray']);
        }
        // Thinnest paper and A-flute still assemble open/mid/closed.
        for (const t of [0.2, 5]) {
            const thick = generateDieline({ ...fresh, thickness: t });
            for (const progress of [0, 0.5, 1]) {
                const pieces = buildAssembly('sleeve-tuck-front', thick, progress, t);
                expect(pieces.map((p) => p.key).sort(), `t=${t} progress=${progress}`).toEqual(['sleeve', 'tray']);
            }
        }
    });
});
