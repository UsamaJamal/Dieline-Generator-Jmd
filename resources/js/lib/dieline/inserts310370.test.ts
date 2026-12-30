import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { boxStock } from '../three/boxStock';
import { materialGroupsFor, registerMaterials, thicknessRange, withMaterialBoard } from '../three/materials'; 
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { generateDieline } from './index';

// Cut length: Pacdora Info reads 3711.07 mm, the DXF cut entities sum to
// 3712.69 mm. Documented in docs/pacdora-reverse-engineering/
// inserts-dividers-310370.md; the geometry is not distorted to match it.

const slug = 'custom-dimensions-inserts-dividers-310370';
const base = products.find(p => p.slug === slug)!.params as BoxParams;
const at = (t: number) => generateDieline({ ...base, thickness: t } as BoxParams);
type XY = { x: number; y: number };
const parsePts = (path: string): XY[] => [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)]
    .map(m => ({ x: Number(m[1]), y: Number(m[2]) }));
const cross = (o: XY, a: XY, b: XY) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const onSeg = (a: XY, p: XY, b: XY) => Math.abs(cross(a, b, p)) < 1e-9
    && p.x >= Math.min(a.x, b.x) - 1e-9 && p.x <= Math.max(a.x, b.x) + 1e-9
    && p.y >= Math.min(a.y, b.y) - 1e-9 && p.y <= Math.max(a.y, b.y) + 1e-9;
const segInt = (p1: XY, p2: XY, p3: XY, p4: XY) => {
    const d1 = cross(p3, p4, p1), d2 = cross(p3, p4, p2), d3 = cross(p1, p2, p3), d4 = cross(p1, p2, p4);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    return onSeg(p3, p1, p4) || onSeg(p3, p2, p4) || onSeg(p1, p3, p2) || onSeg(p1, p4, p2);
};
const selfIntersects = (poly: XY[]) => {
    const n = poly.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue; // closing edge shares the first point
        if (segInt(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return true;
    }
    return false;
};
const inside = (p: XY, poly: XY[]) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
};

describe('Custom dimensions inserts/dividers (310370)', () => {
    it('editor flag-only default t=0.5 matches DXF/Pacdora 683.2x501.4', () => {
        const r = at(0.5);
        expect(r.overallSize?.width).toBeCloseTo(683.2, 2);
        expect(r.overallSize?.height).toBeCloseTo(501.4, 2);
        expect(r.panels.length).toBeGreaterThanOrEqual(17);
        expect(r.creasePaths.length).toBe(22);
    });
    it('matches the supplied cutter drawing, including all six reliefs and the round opening', () => {
        const reference = readFileSync(new URL(
            '../../fixtures/dielines/inserts-dividers-310370-200.6x200.6x40.6-reference.dxf', import.meta.url,
        ), 'utf8');
        const result = compareDielineDxf(reference, dielineToDxf(at(.5)), .02);
        expect(result.layers).toMatchObject({
            cut: { status: 'sampled match' },
            crease: { status: 'sampled match' },
            bleed: { status: 'sampled match' },
        });
    });
    it('opens the reference paperboard and Manufacture settings for a fresh catalogue selection', () => {
        const selection = editorCatalogueMeasurement(base, slug);
        expect(selection).toMatchObject({ material: 'white-350g', params: { length: 200.6, width: 200.6, depth: 40.6, thickness: .5 } });
        expect(isManufactureTemplate(selection!.params, selection!.material)).toBe(true);
    });
    it('hex spokes join inner vertices to matching outer vertices (DXF cuts 38-43)', () => {
        const r = at(0.5);
        const pts = [...r.cutPath.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)/g)]
            .map(m => ({ cmd: m[1], x: Number(m[2]), y: Number(m[3]) }));
        const segs: string[] = [];
        pts.forEach((p, i) => {
            if (p.cmd === 'L' && i > 0) {
                const q = pts[i - 1];
                segs.push([`${q.x},${q.y}->${p.x},${p.y}`, `${p.x},${p.y}->${q.x},${q.y}`].join('|'));
            }
        });
        const has = (a: string, b: string) => segs.some(s => s.includes(`${a}->${b}`));
        // Inner hex vertex -> outer hex vertex, DXF normalised coordinates.
        expect(has('311.518,143.013', '271.418,120.15')).toBe(true);
        expect(has('341.2,125.876', '341.2,80.15')).toBe(true);
        expect(has('370.882,143.013', '410.482,120.15')).toBe(true);
        expect(has('370.882,177.287', '410.482,200.15')).toBe(true);
        expect(has('341.2,194.424', '341.2,240.15')).toBe(true);
        expect(has('311.518,177.287', '271.918,200.15')).toBe(true);
        // The swapped endpoints that drew the extra bottom-left triangle.
        expect(has('341.2,194.424', '271.918,200.15')).toBe(false);
        expect(has('311.518,177.287', '341.2,240.15')).toBe(false);
    });
    // Editor flag-only params: catalogue base params, only thickness changes
    // per material subcategory. C/BE/A/BB/BC/AB flutes are greyed on Pacdora
    // and Kraft 120g is not selectable: not checked, no rows for them.
    it.each([
        ['White 210g', 0.27, 683.35, 501.63], ['White 250g', 0.35, 683.3, 501.55],
        ['White 300g', 0.42, 683.25, 501.48], ['White 350g', 0.5, 683.2, 501.4],
        ['White 400g', 0.55, 683.15, 501.35],
        ['Kraft 190g', 0.26, 683.35, 501.64], ['Kraft 250g', 0.33, 683.3, 501.57],
        ['Kraft 350g', 0.46, 683.2, 501.44],
        ['Art 200g', 0.2, 682.9, 502.7], ['Art 350g', 0.32, 683.3, 501.58],
        ['Custom art t=0.2', 0.2, 682.9, 502.7],
        ['Corrugated N-flute', 1, 683.5, 500.4], ['Corrugated F-flute', 1.2, 683.5, 500.2],
        ['Corrugated E-flute', 1.5, 683.5, 498.9], ['Corrugated B-flute', 3, 684, 494.4],
        ['Custom corrugated t=1.5', 1.5, 683.5, 498.9],
    ] as const)('Pacdora overall: %s (t=%s)', (_label, t, w, h) => {
        const r = at(t);
        expect(r.overallSize?.width).toBeCloseTo(w, 2);
        expect(r.overallSize?.height).toBeCloseTo(h, 2);
    });
    it('custom art between t=0.2 and 0.26 interpolates linearly (assumption, no Pacdora reading)', () => {
        // Midpoint of the 682.9x502.7 (t=0.2) and 683.35x501.64 (t=0.26) anchors.
        const r = at(0.23);
        expect(r.overallSize?.width).toBeCloseTo(683.125, 3);
        expect(r.overallSize?.height).toBeCloseTo(502.17, 2);
    });
    // Strip-absorbs-dy invariants at editor flag-only params (only thickness
    // changes). DXF junction: tab bottom 297.3, stripTop 300.8 (gap 3.5),
    // relief tab-side start 298.5 (tab bottom + 1.2), bottom flap 40.1 high.
    // dy must land in the strip height alone, at Art 200 (dy +1.3) and paper
    // thicknesses as well as N/F/E/B flutes, or the outline self-intersects.
    it.each([
        [0.2, 682.9, 502.7, 201.9], [0.5, 683.2, 501.4, 200.6],
        [1, 683.5, 500.4, 199.6], [1.2, 683.5, 500.2, 199.4],
        [1.5, 683.5, 498.9, 198.1], [3, 684, 494.4, 193.6],
    ] as const)('junction invariants hold at t=%s', (t, w, h, stripH) => {
        const r = at(t), reference = at(0.5);
        expect(r.overallSize?.width).toBeCloseTo(w, 2);
        expect(r.overallSize?.height).toBeCloseTo(h, 2);
        expect(r.panels.length).toBe(reference.panels.length);
        expect(r.creasePaths.length).toBe(reference.creasePaths.length);
        const panel = (id: string) => r.panels.find(p => p.id === id)!;
        const yRange = (id: string) => {
            const ys = panel(id).polygon.map(p => p.y);
            return [Math.min(...ys), Math.max(...ys)] as const;
        };
        const [stripTop, stripBottom] = yRange('strip-1');
        expect(stripTop).toBeCloseTo(300.8, 3);
        expect(stripBottom - stripTop).toBeCloseTo(stripH, 3);
        expect(stripBottom).toBeCloseTo(h, 3);
        for (const id of ['tab-left-1', 'tab-right-1']) {
            const [, tabBottom] = yRange(id);
            expect(tabBottom).toBeCloseTo(297.3, 3);
            expect(stripTop - tabBottom).toBeCloseTo(3.5, 3); // gap, and no tab/strip overlap
            expect(tabBottom).toBeLessThan(stripTop);
        }
        const [flapTop, flapBottom] = yRange('flap-bottom');
        expect(flapBottom - flapTop).toBeCloseTo(40.1, 3);
        expect(flapBottom).toBeCloseTo(stripTop, 3);
        const outline = parsePts(r.cutPath.split('Z')[0]);
        expect(selfIntersects(outline)).toBe(false);
        // Relief tab-side starts: tab bottom + 1.2, either side of the centre.
        for (const rx of [241.409, 440.991]) {
            expect(outline.some(p => Math.abs(p.x - rx) < 0.01 && Math.abs(p.y - 298.5) < 0.01)).toBe(true);
        }
        // Bleed: 3 mm outside the cut, strip-top edge fixed at stripTop-3,
        // only right/bottom edges move with the overall size; contains the cut.
        const bleed = parsePts(r.bleedPath);
        expect(bleed.length).toBeGreaterThan(0);
        expect(Math.min(...bleed.map(p => p.x))).toBeCloseTo(-3, 3);
        expect(Math.max(...bleed.map(p => p.x))).toBeCloseTo(w + 3, 3);
        expect(Math.min(...bleed.map(p => p.y))).toBeCloseTo(-3, 3);
        expect(Math.max(...bleed.map(p => p.y))).toBeCloseTo(h + 3, 3);
        expect(bleed.some(p => Math.abs(p.y - 297.8) < 0.001)).toBe(true);
        for (const p of parsePts(r.cutPath)) expect(inside(p, bleed)).toBe(true);
    });
    it('t=0.2 keeps the same cut/crease topology as the t=0.5 reference', () => {
        const thin = at(0.2), reference = at(0.5);
        expect(thin.panels.length).toBe(reference.panels.length);
        expect(thin.creasePaths.length).toBe(reference.creasePaths.length);
        expect(thin.cutPath.match(/[ML]/g)?.length).toBe(reference.cutPath.match(/[ML]/g)?.length);
    });
    it('greyed materials are visible but not selectable, on this box only', () => {
        const p = { ...base, thickness: 0.5 } as BoxParams;
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(boxStock(p, slug), slug).toBe('greyed');
        }
        for (const slug of ['white-210g', 'white-400g', 'kraft-190g', 'kraft-350g', 'art-200g',
            'art-350g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-e',
            'corrugated-b', 'corrugated-custom']) {
            expect(boxStock(p, slug), slug).toBe('on');
        }
        // The picker shows the greyed rows (disabled), it does not hide them.
        const items = materialGroupsFor(p).flatMap(g => g.items);
        for (const slug of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(items.find(i => i.value === slug)?.disabled, slug).toBe(true);
        }
        // Generic inserts-dividers (310260) is unchanged: every kraft/flute to A.
        const generic = { ...p, options: undefined } as BoxParams;
        expect(boxStock(generic, 'kraft-120g')).toBe('on');
        expect(boxStock(generic, 'corrugated-a')).toBe('on');
        expect(boxStock(generic, 'corrugated-bb')).toBe('none');
    });
    it('custom art starts at 0.2 mm and custom corrugated runs 0.8-3 mm', () => {
        // Custom art comes from the admin material library, as in the editor.
        registerMaterials([{ slug: 'art-custom', label: 'Custom art paper', group: 'Art Paper',
            outside: '#fcfcfd', inside: '#f1f5f9', roughness: 0.42, bumpScale: 0, customizable: true }]);
        const p = { ...base, thickness: 0.5 } as BoxParams;
        expect(withMaterialBoard(p, 'art-custom').thickness).toBeCloseTo(0.2, 6);
        expect(thicknessRange(p, 'art-custom')).toMatchObject({ min: 0.2, max: 0.5 });
        expect(thicknessRange(p, 'corrugated-custom')).toMatchObject({ min: 0.8, max: 3 });
        // Picking custom corrugated from the 0.5 mm paperboard lands in range.
        const custom = withMaterialBoard(p, 'corrugated-custom').thickness;
        expect(custom).toBeGreaterThanOrEqual(0.8);
        expect(custom).toBeLessThanOrEqual(3);
    });
    it('Flap Details: W2=160 C=20 W4=40.5 r=60 offset=0.5 bleed=3, no crash', () => {
        const p = { ...base, thickness: 0.5 } as BoxParams;
        const groups = flapGroups(p);
        expect(groups.map(g => g.label)).toEqual(['W2 Divider width', 'r Round opening radius', 'Bleed']);
        expect(groups.flatMap(g => g.more.map(f => f.code ?? f.label))).toEqual(['C', 'W4', 'Offset']);
        const fields = flapFields(p);
        expect(fields.linerHeight.value).toBe(160);
        expect(fields.endFlap.value).toBe(20);
        expect(fields.innerWall.value).toBe(40.5);
        expect(fields.holeRadius.value).toBe(60);
        expect(fields.foldOffset.value).toBe(0.5);
        expect(fields.bleed.value).toBe(3);
        expect(resolveFlaps(p).bleed).toBe(3);
        // Every label places on the sheet, both sides, focused or not.
        const r = at(0.5);
        for (const side of ['outside', 'inside'] as const) {
            for (const focus of [null, ...groups.map(g => g.key)]) {
                const marks = flapMarks(r, p, side, focus);
                const group = groups.find(g => g.key === focus);
                expect(marks.map(m => m.key)).toEqual(
                    group ? [group.size, ...group.more.map(f => f.key)] : groups.map(g => g.size));
                for (const m of marks) expect(Number.isFinite(m.at.x) && Number.isFinite(m.at.y), m.key).toBe(true);
            }
        }
        // Geometry/material sizes unchanged by the flap spec.
        expect(r.overallSize).toMatchObject({ width: 683.2, height: 501.4 });
    });
});
