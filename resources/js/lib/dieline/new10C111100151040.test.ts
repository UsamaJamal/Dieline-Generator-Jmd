import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { boxStock, paperRange } from '../three/boxStock';
import { MATERIAL_COLORS, registerMaterials, thicknessRange, withMaterialBoard } from '../three/materials';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { hasWidth } from './size';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { svgPathToPolylines } from './svgPath';
import { generateDieline } from './index';
import { MAGNET_151040_REFERENCE } from './styles/magnet-flip-top-151040';
import { RHOMBUS_111100_REFERENCE } from './styles/rhombus-lid-base-111100';

/**
 * New10 Group C (2026-12-29): 111100 rhombus lid & base and 151040 magnet
 * flip top, built from the Pacdora DXFs downloaded signed-in on 2026-12-28
 * (sess-4090179603; fixtures below). Each DXF holds the blank twice offset
 * (30,60); the single blank is the design area. Expected numbers are the
 * DXF readings, never local output. Live material list, intermediate
 * thickness steps, other sizes and 3D were NOT read on Pacdora: those
 * checks below are local-only (formula/sweep), named as such in
 * docs/pacdora-new10-c-111100-151040.md.
 */

const rhombus = (thickness: number, length = 80, depth = 60): BoxParams => ({
    style: 'rhombus-lid-base-111100', length, width: length, depth, thickness,
    unit: 'mm', construction: 'folding', flapSizes: { standard: true },
});
const magnet = (thickness: number, length = 200.6, width = 100.9, depth = 50.45): BoxParams => ({
    style: 'magnet-flip-top-151040', length, width, depth, thickness,
    unit: 'mm', construction: 'folding', flapSizes: { standard: true },
});

/** Single-blank cut bounds + cut/crease lengths from a fixture DXF. */
function dxf(file: string, maxX: number, maxY: number): { width: number; height: number; cuts: number; folds: number } {
    const lines = readFileSync(`tests/fixtures/${file}`, 'utf8').split(/\r?\n/);
    type Ent = { type: string; codes: Record<string, string[]> };
    const ents: Ent[] = [];
    let cur: Ent | null = null;
    for (let i = 0; i + 1 < lines.length; i += 2) {
        const code = lines[i].trim();
        const value = lines[i + 1].trim();
        if (code === '0') {
            if (cur) ents.push(cur);
            cur = { type: value, codes: {} };
        } else if (cur) (cur.codes[code] ??= []).push(value);
    }
    if (cur) ents.push(cur);
    let minX = Infinity, minY = Infinity, hiX = -Infinity, hiY = -Infinity;
    const lengths: Record<string, number> = { cuts: 0, folds: 0 };
    const seen = new Set<string>();
    for (const e of ents) {
        const layer = e.codes['8']?.[0];
        if (layer !== 'cuts' && layer !== 'folds') continue;
        const x1 = Number(e.codes['10']?.[0]), y1 = Number(e.codes['20']?.[0]);
        if (x1 > maxX || y1 > maxY) continue;
        // Drop the duplicate blank offset by (30,60): its entities repeat
        // the first blank's, shifted.
        const num = (v: string | number | undefined) => v === undefined ? '' : Number(v).toFixed(3);
        const key = [layer, e.type, num(x1), num(y1), num(e.codes['11']?.[0]), num(e.codes['21']?.[0]),
            num(e.codes['40']?.[0])].join('|');
        const shifted = [layer, e.type, num(x1 - 30), num(y1 - 60),
            num(e.codes['11'] ? Number(e.codes['11'][0]) - 30 : undefined),
            num(e.codes['21'] ? Number(e.codes['21'][0]) - 60 : undefined),
            num(e.codes['40']?.[0])].join('|');
        if (seen.has(shifted)) continue;
        seen.add(key);
        if (e.type === 'LINE') {
            const x2 = Number(e.codes['11'][0]), y2 = Number(e.codes['21'][0]);
            lengths[layer] += Math.hypot(x2 - x1, y2 - y1);
            if (layer === 'cuts') {
                minX = Math.min(minX, x1, x2); hiX = Math.max(hiX, x1, x2);
                minY = Math.min(minY, y1, y2); hiY = Math.max(hiY, y1, y2);
            }
        } else if (e.type === 'ARC') {
            const r = Number(e.codes['40'][0]);
            let sweep = (Number(e.codes['51'][0]) - Number(e.codes['50'][0])) % 360;
            if (sweep < 0) sweep += 360;
            lengths[layer] += r * sweep * Math.PI / 180;
        }
    }
    return { width: hiX - minX, height: hiY - minY, cuts: lengths.cuts, folds: lengths.folds };
}

/** Total length of an SVG path made of M/L segments (our cut/crease paths). */
function pathLength(path: string): number {
    const tokens = path.match(/[MLZ]|-?\d+\.?\d*/g) ?? [];
    let total = 0;
    let prev: [number, number] | null = null;
    let start: [number, number] | null = null;
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === 'Z') {
            if (prev && start) total += Math.hypot(start[0] - prev[0], start[1] - prev[1]);
            prev = start;
        } else if (tokens[i] === 'M' || tokens[i] === 'L') {
            const point: [number, number] = [Number(tokens[i + 1]), Number(tokens[i + 2])];
            if (tokens[i] === 'L' && prev) total += Math.hypot(point[0] - prev[0], point[1] - prev[1]);
            if (tokens[i] === 'M') start = point;
            prev = point;
            i += 2;
        }
    }
    return total;
}

const GRADES: [string, number][] = [
    ['white-210g', 0.27], ['white-250g', 0.35], ['white-300g', 0.42],
    ['white-350g', 0.5], ['white-400g', 0.55],
    ['kraft-120g', 0.14], ['kraft-190g', 0.26], ['kraft-250g', 0.33], ['kraft-350g', 0.46],
    ['art-200g', 0.2], ['art-350g', 0.32],
];
const FLUTES = ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
    'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
    'corrugated-bb', 'corrugated-bc', 'corrugated-ab'];

describe('111100 rhombus lid and base (DXF-measured)', () => {
    it('has no width: no field, and only the length and height arrows', () => {
        const p = { ...rhombus(0.6, 250), width: 80 };
        expect(hasWidth(p)).toBe(false);
        expect(pickBasicDimensions(generateDieline(p), 'outside', p).map((s) => [s.orientation, Math.round(s.valueMm)]))
            .toEqual([['horizontal', 250], ['vertical', 60]]);
    });

    it.each(RHOMBUS_111100_REFERENCE.points.map((p) => [...p]))(
        'overall exact at t=%s', (t, w, h) => {
            const r = generateDieline(rhombus(t));
            expect(r.overallSize.width).toBeCloseTo(w, 2);
            expect(r.overallSize.height).toBeCloseTo(h, 2);
        });

    it.each([0.2, 0.5, 0.8])('cut/crease lengths match the t=%s DXF blank', (t) => {
        const ref = dxf(`pacdora-111100-80x60-white-${t}mm.dxf`, 360, 280);
        const r = generateDieline(rhombus(t));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(0.5);
        const creases = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
        expect(Math.abs(creases - ref.folds)).toBeLessThan(0.5);
        expect(r.bleed).toBe(3);
        expect(r.bleedPath).not.toBe('');
    });

    it('lid and base pieces, panels and labels', () => {
        const r = generateDieline(rhombus(0.5));
        expect(r.parts).toEqual(['lid', 'base']);
        expect(r.panels).toHaveLength(18);
        expect(r.panels.map((p) => p.name)).toContain('Lid Top');
        expect(r.panels.map((p) => p.name)).toContain('Base Bottom');
        // Lid side 83.5, base side 80 at t=0.5 (DXF wall creases).
        const lidWall = r.panels.find((p) => p.id === 'lid-wall-2')!;
        const xs = lidWall.polygon.map((p) => p.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(83.5, 3);
    });

    it('material list: art on, kraft-120 greyed, corrugated N/F on, E+ greyed', () => {
        // User check against Pacdora 2026-12-29: art paper options are
        // selectable; greyed = kraft-120g, corrugated E/B and thicker.
        for (const [slug] of GRADES) {
            const greyed = slug === 'kraft-120g';
            expect(boxStock(rhombus(0.5), slug)).toBe(greyed ? 'greyed' : 'on');
        }
        expect(boxStock(rhombus(0.5), 'white-custom')).toBe('on');
        expect(boxStock(rhombus(0.5), 'kraft-custom')).toBe('on');
        expect(boxStock(rhombus(0.5), 'art-custom')).toBe('on');
        for (const slug of FLUTES) {
            const on = ['corrugated-n', 'corrugated-f', 'corrugated-custom'].includes(slug);
            expect(boxStock(rhombus(0.5), slug)).toBe(on ? 'on' : 'greyed');
        }
        // Grades Pacdora does not list must not show at all.
        expect(boxStock(rhombus(0.5), 'kraft-200g')).toBe('none');
        expect(paperRange(rhombus(0.5), 'white-custom')).toEqual([0.2, 0.8]);
        expect(paperRange(rhombus(0.5), 'kraft-custom')).toEqual([0.2, 0.8]);
        expect(paperRange(rhombus(0.5), 'art-custom')).toEqual([0.2, 0.5]);
    });

    it('custom kraft t=0.5 DXF is the white t=0.5 blank (same geometry)', () => {
        const ref = dxf('pacdora-111100-80x60-kraft-custom-0.5mm.dxf', 360, 280);
        const r = generateDieline(rhombus(0.5));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(0.5);
        expect(r.bleed).toBe(3);
    });

    it('corrugated stock takes bleed 5, paper bleed 3 (corrugated unverified)', () => {
        const corr = generateDieline({ ...rhombus(1), construction: 'corrugated', measuredEditorStock: 'corrugated-n' });
        expect(corr.bleed).toBe(5);
        expect(Number.isFinite(corr.overallSize.width + corr.overallSize.height)).toBe(true);
    });

    it('every grade caliper and custom 0.1 steps generate finite, growing sheets (local formula)', () => {
        let prev = -Infinity;
        for (const [, t] of [...GRADES].sort((a, b) => a[1] - b[1])) {
            const r = generateDieline(rhombus(t));
            expect(Number.isFinite(r.overallSize.width + r.overallSize.height)).toBe(true);
            expect(r.overallSize.width).toBeGreaterThan(prev);
            prev = r.overallSize.width;
        }
        prev = -Infinity;
        for (let t = 0.2; t <= 0.801; t += 0.1) {
            const r = generateDieline(rhombus(Number(t.toFixed(2))));
            expect(r.overallSize.height).toBeGreaterThan(prev);
            prev = r.overallSize.height;
        }
    });

    it('size sweep stays finite and monotone (local only, not Pacdora-read)', () => {
        for (const L of [31, 47, 69.5, 80, 120, 160, 240]) {
            const r = generateDieline(rhombus(0.5, L, 60));
            expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
            expect(r.overallSize.width).toBeGreaterThan(4 * L);
        }
        for (const D of [20, 47, 60, 90, 180]) {
            const r = generateDieline(rhombus(0.5, 80, D));
            expect(Number.isFinite(r.overallSize.height)).toBe(true);
        }
    });

    it('catalogue preset opens at the DXF defaults', () => {
        const fresh = catalogueMeasurement(
            { ...rhombus(0.5), flapSizes: undefined }, 'rhombus-lid-and-base-box-111100');
        expect(fresh?.material).toBe('white-350g');
        expect(fresh?.params.length).toBe(80);
        expect(fresh?.params.depth).toBe(60);
    });
});

describe('151040 magnet flip top (DXF-measured)', () => {
    it.each(MAGNET_151040_REFERENCE.points.map((p) => [...p]))(
        'overall exact at t=%s', (t, w, h) => {
            const r = generateDieline(magnet(t));
            expect(r.overallSize.width).toBeCloseTo(w, 2);
            expect(r.overallSize.height).toBeCloseTo(h, 2);
            // Pacdora's overall label adds the rows up (flap D-t):
            // 352.75 / 352.15 / 351.55 at t=0.2/0.5/0.8, 0.157 over the
            // cut bounds (Manufacture knife, 2026-12-30).
            expect(r.editorHeight?.labelMm).toBeCloseTo(h + 0.157, 2);
        });

    // The files saved as 0.2 and 0.8 hold each other's drawing: the Manufacture
    // knife (2026-12-30) gives the 352.593 high blank at 0.2 and the 351.393
    // one at 0.8, with its board written in the drawing's own Details.
    it.each([[0.2, 0.8], [0.5, 0.5], [0.8, 0.2]])('cut/crease lengths at t=%s match the DXF blank filed as %s', (t, filed) => {
        const ref = dxf(`pacdora-151040-200.6x100.9x50.45-white-${filed}mm.dxf`, 302, 356);
        const r = generateDieline(magnet(t));
        expect(r.overallSize.width).toBeCloseTo(ref.width, 2);
        expect(r.overallSize.height).toBeCloseTo(ref.height, 2);
        // Arcs are sampled as polylines locally; allow the sampling loss.
        expect(Math.abs(pathLength(r.cutPath) - ref.cuts)).toBeLessThan(2);
        const creases = r.creasePaths.reduce((s, p) => s + pathLength(p), 0);
        expect(Math.abs(creases - ref.folds)).toBeLessThan(1);
        expect(r.bleed).toBe(3);
    });

    it('panels: lid with notch, ears, gusset wings, front face, magnet flap', () => {
        const r = generateDieline(magnet(0.5));
        expect(r.panels.map((p) => p.id)).toEqual(expect.arrayContaining([
            'base', 'lid', 'lid-ear-left', 'lid-ear-right', 'front-wall',
            'front-ear-left', 'front-ear-right', 'front-face', 'magnet-flap',
            'wing-left', 'wing-right',
        ]));
        const wing = r.panels.find((p) => p.id === 'wing-left')!;
        expect(wing.creases).toHaveLength(2);
        // DXF wing: hinge corners one board inside the base corners, outer
        // corners a further 1.321 in.
        const ys = wing.polygon.map((p) => p.y);
        expect(Math.min(...ys)).toBeCloseTo(50.45 + 0.5, 3);
        expect(wing.polygon[1].y).toBeCloseTo(50.45 + 0.5 + 1.321, 3);
    });

    it('every paper grade selectable, flutes to E by the size, custom 0.2-0.8', () => {
        for (const [slug] of GRADES) expect(boxStock(magnet(0.5), slug)).toBe('on');
        // Pacdora's limit for the size: 2 mm here, 1 mm to 60 mm of length, 0.5 mm to 40 (69 sizes, 2026-12-30).
        const on = (params: BoxParams) => FLUTES.filter((slug) => boxStock(params, slug) === 'on');
        expect(on(magnet(0.5))).toEqual(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom']);
        expect(on(magnet(0.5, 40.1, 40.1, 20.05))).toEqual(['corrugated-n', 'corrugated-f', 'corrugated-custom']);
        expect(on(magnet(0.5, 40, 40, 20))).toEqual([]);
        expect(paperRange(magnet(0.5), 'white-custom')).toEqual([0.2, 0.8]);
    });

    it('every grade caliper and custom 0.1 steps: width constant, height -2t (Manufacture knife 2026-12-30)', () => {
        for (const [, t] of GRADES) {
            const r = generateDieline(magnet(t));
            expect(r.overallSize.width).toBeCloseTo(301.5, 2);
            expect(r.overallSize.height).toBeCloseTo(352.993 - 2 * t, 2);
        }
        for (let t = 0.2; t <= 0.801; t += 0.1) {
            const tt = Number(t.toFixed(2));
            const r = generateDieline(magnet(tt));
            expect(r.overallSize.height).toBeCloseTo(352.993 - 2 * tt, 2);
        }
    });

    it('size sweep stays finite (local only, not Pacdora-read)', () => {
        // Depth stays at most half the width (Pacdora limit, read live
        // 2026-12-29); sizes past it are refused, not drawn.
        const sizes: [number, number, number][] = [
            [69.5, 94, 31], [120, 80, 40], [200.6, 100.9, 50.45],
            [300, 170, 80], [47, 62, 20], [400, 200, 100],
        ];
        for (const [L, W, D] of sizes) {
            const r = generateDieline(magnet(0.5, L, W, D));
            expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
            expect(r.overallSize.width).toBeCloseTo(L + 2 * D, 1);
        }
    });

    it('catalogue preset opens at the DXF defaults', () => {
        const fresh = catalogueMeasurement(
            { ...magnet(0.5), flapSizes: undefined }, 'magnet-flip-top-box-151040');
        expect(fresh?.material).toBe('white-350g');
        expect(fresh?.params.length).toBe(200.6);
    });
    it('SVG/DXF exports carry the sheet size, no NaN', () => {
        for (const [params, w] of [[rhombus(0.5), '349.5'], [magnet(0.5), '301.5']] as const) {
            const sheet = generateDieline(params);
            const svg = dielineToSvg(sheet);
            expect(svg).toContain(w);
            expect(svg).not.toMatch(/NaN|Infinity/);
            const dxf = dielineToDxf(sheet);
            expect(dxf).toContain('SECTION');
            expect(dxf).not.toMatch(/NaN|Infinity/);
        }
    });
});

describe('2026-12-29 lessons applied to 111100 + 151040', () => {
    const boxes = [
        ['111100', rhombus(0.5), 'rhombus-lid-and-base-box-111100'],
        ['151040', magnet(0.5), 'magnet-flip-top-box-151040'],
    ] as const;

    it('material list always shows every Pacdora category, even if the library omits grades', () => {
        // 156410/311030 pattern: greyed categories must not vanish when
        // the admin library lacks those grades.
        for (const [id, params] of boxes) {
            const check = () => {
                const groups = pickerMaterialGroups(params);
                const byGroup = Object.fromEntries(groups.map((g) => [g.group, g.items]));
                expect(byGroup['White Paperboard'].map((i) => i.value), id).toEqual(expect.arrayContaining(
                    ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom']));
                expect(byGroup['Kraft Paperboard'].map((i) => i.value), id).toEqual(expect.arrayContaining(
                    ['kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom']));
                expect(byGroup['Art Paper'].map((i) => i.value), id).toEqual(expect.arrayContaining(
                    ['art-200g', 'art-350g', 'art-custom']));
                const corr = byGroup['Corrugated Board'];
                expect(corr.map((i) => i.value), id).toEqual(expect.arrayContaining(
                    ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
                        'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
                        'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac',
                        'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa',
                        'corrugated-aca', 'corrugated-aaa']));
                // Nothing Pacdora does not list (admin extras stay hidden).
                const all = groups.flatMap((g) => g.items.map((i) => i.value));
                expect(all, id).not.toContain('kraft-200g');
                expect(all, id).not.toContain('art-157g');
                return byGroup;
            };
            check();
            registerMaterials([{ slug: 'white-350g', ...MATERIAL_COLORS['white-350g'] }]);
            try { check(); } finally { registerMaterials([]); }
        }
        // Greyed visible + unselectable, exactly as evidenced: 111100
        // kraft-120 + E and thicker greyed, art selectable (user check
        // against Pacdora 2026-12-29); 151040 to E-flute, the 2 mm
        // Pacdora answers as the limit at this size (2026-12-30).
        const g111 = Object.fromEntries(pickerMaterialGroups(rhombus(0.5)).map((g) => [g.group, g.items]));
        for (const greyed of ['kraft-120g']) {
            expect(g111['Kraft Paperboard'].find((i) => i.value === greyed)?.disabled).toBe(true);
        }
        for (const item of g111['Art Paper']) expect(item.disabled, item.value).toBeFalsy();
        for (const slug of ['corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be',
            'corrugated-a', 'corrugated-bb', 'corrugated-aaa']) {
            expect(g111['Corrugated Board'].find((i) => i.value === slug)?.disabled, slug).toBe(true);
        }
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-custom']) {
            expect(g111['Corrugated Board'].find((i) => i.value === slug)?.disabled, slug).toBeFalsy();
        }
        const g151 = Object.fromEntries(pickerMaterialGroups(magnet(0.5)).map((g) => [g.group, g.items]));
        for (const item of g151['Corrugated Board'])
            expect(!item.disabled, item.value).toBe(['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'].includes(item.value));
        for (const group of ['White Paperboard', 'Kraft Paperboard', 'Art Paper']) {
            for (const item of g151[group]) expect(item.disabled, item.value).toBeFalsy();
        }
    });

    it('111100 art category shows even when the library files art under no/other group', () => {
        // User 2026-12-29: "art paper pa sab options gaib ha". The admin
        // library registers over the built-in specs; a library art row
        // with no group (or another group name) used to file the grade
        // under Other, so the Art Paper category vanished. Art grades
        // and custom are selectable (user check 2026-12-29).
        const artSlugs = ['art-200g', 'art-350g', 'art-custom'];
        const restore = artSlugs.map((slug) => ({ slug, ...MATERIAL_COLORS[slug] }));
        registerMaterials([
            { slug: 'white-350g', ...MATERIAL_COLORS['white-350g'] },
            { slug: 'art-200g', ...MATERIAL_COLORS['art-200g'], label: '', group: null },
            { slug: 'art-350g', ...MATERIAL_COLORS['art-350g'], group: 'Other' },
            { slug: 'art-custom', ...MATERIAL_COLORS['art-custom'], group: undefined, customizable: undefined },
        ]);
        try {
            const groups = pickerMaterialGroups(rhombus(0.5));
            const art = groups.find((g) => g.group === 'Art Paper');
            expect(art?.items.map((i) => i.value)).toEqual(['art-200g', 'art-350g', 'art-custom']);
            expect(art?.items.every((i) => !i.disabled && i.label)).toBe(true);
            expect(groups.map((g) => g.group)).toEqual(
                ['White Paperboard', 'Kraft Paperboard', 'Art Paper', 'Corrugated Board']);
        } finally {
            registerMaterials(restore);
            registerMaterials([]);
        }
    });

    it('overall label keeps Pacdora fractions on every stock', () => {
        expect(formatSheetStatSize('rhombus-lid-and-base-box-111100', { width: 349.5, height: 271.02 }))
            .toBe('349.5 × 271.02');
        expect(formatSheetStatSize('magnet-flip-top-box-151040', { width: 301.5, height: 352.15 }))
            .toBe('301.5 × 352.15');
        const r111 = generateDieline(rhombus(0.2));
        expect(formatSheetStatSize('rhombus-lid-and-base-box-111100', r111.overallSize)).toBe('345.9 × 270.13');
        const r151 = generateDieline(magnet(0.8));
        expect(formatSheetStatSize('magnet-flip-top-box-151040',
            { width: r151.overallSize.width, height: r151.editorHeight!.labelMm })).toBe('301.5 × 351.55');
    });

    it('custom starts + calipers pinned on saved designs (no flapSizes.standard leak)', () => {
        for (const [id, params] of boxes) {
            const saved = { ...params, flapSizes: undefined };
            for (const [stock, t] of [
                ['white-210g', .27], ['white-250g', .35], ['white-300g', .42],
                ['white-350g', .5], ['white-400g', .55], ['kraft-120g', .14],
                ['kraft-190g', .26], ['kraft-250g', .33], ['kraft-350g', .46],
                ['art-200g', .2], ['art-350g', .32],
                ['white-custom', .5], ['kraft-custom', .5], ['art-custom', .2],
            ] as const) {
                // A wrong library caliper must not leak into the board.
                expect(catalogueCaliper(saved, stock, 9.9), `${id} ${stock}`).toBe(t);
                // Greyed stocks (111100 kraft-120g) are unselectable,
                // so withMaterialBoard rightly leaves the board alone.
                if (boxStock(saved, stock) === 'on') {
                    expect(withMaterialBoard(saved, stock).thickness, `${id} ${stock}`).toBe(t);
                }
            }
            // Stock reaches the generator on saved designs too.
            expect(drawingForMaterial(saved, 'white-350g').measuredEditorStock).toBe('white-350g');
        }
        // 111100 corrugated starts at the 1 mm box cap (range unverified
        // live; see doc). Art-custom starts at 0.2, not clamped to 0.5.
        const saved111 = { ...rhombus(0.5), flapSizes: undefined };
        for (const stock of ['corrugated-n', 'corrugated-f', 'corrugated-custom']) {
            expect(withMaterialBoard(saved111, stock).thickness, stock).toBe(1);
        }
        expect(thicknessRange(saved111, 'corrugated-n')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(saved111, 'corrugated-custom')).toEqual({ min: 0.8, max: 1, fixed: false });
        expect(thicknessRange(saved111, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(saved111, 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(saved111, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        const saved151 = { ...magnet(0.5), flapSizes: undefined };
        expect(thicknessRange(saved151, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(saved151, 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(saved151, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
    });

    it('thickness kam/zyada end tak: overall + crease + bleed change per material, every 0.1', () => {
        // Measured anchors stay exact; darmiyan steps are the derived
        // formula (not Pacdora-read: named not checked in the doc).
        for (const [stock, max] of [['white-custom', 0.8], ['kraft-custom', 0.8], ['art-custom', 0.5]] as const) {
            let prevW = -Infinity; let prevCrease = '';
            for (let t = 0.2; t <= max + 0.001; t += 0.1) {
                const tt = Number(t.toFixed(2));
                const r = generateDieline({ ...rhombus(tt), measuredEditorStock: stock });
                expect(r.bleed, `${stock} t=${tt}`).toBe(3);
                expect(r.overallSize.width, `${stock} t=${tt}`).toBeGreaterThan(prevW);
                expect(r.creasePaths.join('|'), `${stock} t=${tt}`).not.toBe(prevCrease);
                prevW = r.overallSize.width; prevCrease = r.creasePaths.join('|');
            }
        }
        // 111100 corrugated N/custom 0.8-1 and F at the cap: bleed 5
        // through the editor path (drawingForMaterial), saved design.
        const saved111 = { ...rhombus(0.5), flapSizes: undefined };
        for (const [stock, ts] of [
            ['corrugated-n', [0.8, 0.9, 1]], ['corrugated-custom', [1, 0.9, 0.8]],
            ['corrugated-f', [1]],
        ] as const) {
            for (const t of ts) {
                const r = generateDieline(drawingForMaterial({ ...saved111, thickness: t }, stock));
                expect(r.bleed, `${stock} t=${t}`).toBe(5);
                expect(Number.isFinite(r.overallSize.width + r.overallSize.height)).toBe(true);
            }
        }
        expect(generateDieline(drawingForMaterial({ ...saved111, thickness: 1 }, 'corrugated-n')).overallSize)
            .toEqual({ width: 355, height: 272.493 });
        // 151040 every paper category, up and back down.
        for (const [stock, ts] of [
            ['white-custom', [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]],
            ['kraft-custom', [0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2]],
            ['art-custom', [0.2, 0.3, 0.4, 0.5]],
        ] as const) {
            let prevCrease = '';
            for (const t of ts) {
                const r = generateDieline({ ...magnet(t), measuredEditorStock: stock });
                expect(r.bleed, `${stock} t=${t}`).toBe(3);
                expect(r.overallSize.height, `${stock} t=${t}`).toBeCloseTo(352.993 - 2 * t, 3);
                expect(r.editorHeight?.labelMm, `${stock} t=${t}`).toBeCloseTo(353.15 - 2 * t, 3);
                expect(r.creasePaths.join('|'), `${stock} t=${t}`).not.toBe(prevCrease);
                prevCrease = r.creasePaths.join('|');
            }
        }
    });

    it('random dimensions one side alone + odd values stay finite, drivers correct (local only)', () => {
        // 111100: width driven by side L (+thickness), not depth;
        // height driven by L and D. Pacdora random sizes not read.
        let prev = -Infinity;
        for (const L of [31, 47, 69.5, 80, 113, 160, 240]) {
            const r = generateDieline(rhombus(0.5, L, 60));
            expect(r.cutPath, `L=${L}`).not.toMatch(/NaN|Infinity/);
            expect(r.overallSize.width, `L=${L}`).toBeGreaterThan(prev);
            prev = r.overallSize.width;
        }
        prev = -Infinity;
        for (const D of [20, 31, 47, 60, 83, 120, 180]) {
            const r = generateDieline(rhombus(0.5, 80, D));
            expect(r.overallSize.width, `D=${D}`).toBeCloseTo(349.5, 2);
            expect(r.overallSize.height, `D=${D}`).toBeGreaterThan(prev);
            prev = r.overallSize.height;
        }
        // 151040: width = L + 2D, label height = 3D + 2W - 2t.
        for (const [L, W, D] of [
            [69.5, 100.9, 50.45], [200.6, 47, 23.5], [200.6, 100.9, 31],
            [313, 100.9, 50.45], [200.6, 167, 50.45], [200.6, 200.9, 97],
            [47, 62, 20], [401, 203, 101], [120, 80, 40], [300, 170, 80],
        ] as const) {
            const r = generateDieline(magnet(0.5, L, W, D));
            expect(r.cutPath, `${L}x${W}x${D}`).not.toMatch(/NaN|Infinity/);
            expect(r.overallSize.width, `${L}x${W}x${D}`).toBeCloseTo(L + 2 * D, 1);
            expect(r.editorHeight?.labelMm, `${L}x${W}x${D}`).toBeCloseTo(3 * D + 2 * W - 1, 2);
            expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
        }
    });

    it('blue cut complete, white cover to the blue line, full labels, no panel letters', () => {
        for (const [id, params] of boxes) {
            for (const t of [0.2, 0.5, 0.8]) {
                const sheet = generateDieline({ ...params, thickness: t });
                expect(sheet.cutPath, `${id} t=${t}`).not.toBe('');
                expect(sheet.cutPath, `${id} t=${t}`).not.toMatch(/NaN|Infinity/);
                expect(sheet.bleedPath, `${id} t=${t}`).not.toBe('');
                const pts = svgPathToPolylines(sheet.bleedPath, { precise: true }).flatMap((p) => p.pts);
                const panelPts = sheet.panels
                    .filter((p) => !p.id.endsWith('-glue'))
                    .flatMap((p) => p.polygon);
                expect(Math.min(...pts.map((q) => q.x)), `${id} t=${t}`)
                    .toBeLessThanOrEqual(Math.min(...panelPts.map((q) => q.x)) + 0.01);
                expect(Math.max(...pts.map((q) => q.x)), `${id} t=${t}`)
                    .toBeGreaterThanOrEqual(Math.max(...panelPts.map((q) => q.x)) - 0.01);
                expect(Math.min(...pts.map((q) => q.y)), `${id} t=${t}`)
                    .toBeLessThanOrEqual(Math.min(...panelPts.map((q) => q.y)) + 0.01);
                expect(Math.max(...pts.map((q) => q.y)), `${id} t=${t}`)
                    .toBeGreaterThanOrEqual(Math.max(...panelPts.map((q) => q.y)) - 0.01);
            }
            // Full panel names, never single panel letters.
            for (const panel of generateDieline(params).panels) {
                expect(panel.name.length, `${id} ${panel.id}`).toBeGreaterThan(1);
            }
        }
        expect(generateDieline(rhombus(0.5)).sheetLabels).toBeUndefined(); // Pacdora: no Lid/Base text
        expect(generateDieline(rhombus(0.5)).parts).toEqual(['lid', 'base']);
    });
});
