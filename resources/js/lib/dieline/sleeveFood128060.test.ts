import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { flapFields, flapGroups, generateDieline } from './index';
import { catalogueCaliper } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { materialGroupsFor, thicknessRange, withMaterialBoard } from '../three/materials';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';

const params = products.find(p => p.slug === 'sleeve-food-box')!.params as BoxParams;

function pieceSize(thickness: number, part: string) {
    const panels = generateDieline({ ...params, thickness }).panels.filter(p => p.part === part);
    const xs = panels.flatMap(p => p.polygon.map(q => q.x));
    const ys = panels.flatMap(p => p.polygon.map(q => q.y));
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

describe('Sleeve food box (128060)', () => {
    // Pacdora readings 2026-12-24, 201.6 x 100.6 x 50.6 mm manufacture dimensions.
    // [thickness, sleeve W, sleeve H, tray W, tray H]
    it.each([
        [0.27, 203.37, 325.21, 443.46, 201.8],
        [0.35, 203.45, 325.45, 443.3, 201.8],
        [0.5, 203.6, 325.9, 443, 201.8],
        [0.55, 203.65, 326.05, 442.9, 201.8],
        [0.26, 203.36, 325.18, 443.48, 201.8], // kraft 190g
        [0.46, 203.56, 325.78, 443.08, 201.8], // kraft 350g
        [0.2, 203.3, 325, 443.6, 201.8], // art 200g
        [0.8, 203.9, 326.8, 442.4, 201.8], // N-flute
        [0.42, 203.52, 325.66, 443.16, 201.8], // white 300g
        [0.14, 203.24, 324.82, 443.72, 201.8], // kraft 120g
        [0.33, 203.43, 325.39, 443.34, 201.8], // kraft 250g
        [0.32, 203.42, 325.36, 443.36, 201.8], // art 350g
    ])('matches Pacdora piece sizes at %s mm board', (t, sw, sh, tw, th) => {
        const [sleeveW, sleeveH] = pieceSize(t, 'sleeve');
        const [trayW, trayH] = pieceSize(t, 'drawer');
        expect(sleeveW).toBeCloseTo(sw, 2);
        expect(sleeveH).toBeCloseTo(sh, 2);
        expect(trayW).toBeCloseTo(tw, 2);
        expect(trayH).toBeCloseTo(th, 2);
    });

    it('has DXF tray shape: 6x14 crescent finger flaps, W+6 end walls, gusset wings on long walls, sleeve rows 52.1/102.6/52.6/102.6', () => {
        const panels = generateDieline(params).panels;
        const base = panels.find(p => p.id === 'base')!;
        // DXF: fold line 20.5 from base end; r5 bulges toward the end, r1 caps toward centre.
        // Base x0=120.7, y0=50.6, centre y=100.9 at default size.
        // Open arc cuts (slits), NOT closed hole polygons: a hole adds a straight closing
        // edge x=cx between the free ends and renders as a filled D-shaped cut-out.
        expect(base.holes).toBeUndefined();
        const pts = base.slits!.flatMap(s => [s.a, s.b]);
        const left = pts.filter(q => q.x < 200);
        const right = pts.filter(q => q.x > 200);
        const bounds = (hole: typeof left) => [Math.min(...hole.map(q => q.x)), Math.max(...hole.map(q => q.x)), Math.min(...hole.map(q => q.y)), Math.max(...hole.map(q => q.y))];
        expect(bounds(left)).toEqual([136.2, 142.2, 93.9, 107.9].map(v => expect.closeTo(v, 2)));
        expect(bounds(right)).toEqual([300.8, 306.8, 93.9, 107.9].map(v => expect.closeTo(v, 2)));
        // r5 apex toward the nearest end, r1 cap apex toward centre (not a D hole).
        expect(Math.min(...left.map(q => q.x))).toBeCloseTo(141.2 - 5, 2);
        expect(Math.max(...left.map(q => q.x))).toBeCloseTo(141.2 + 1, 2);
        expect(Math.max(...right.map(q => q.x))).toBeCloseTo(301.8 + 5, 2);
        expect(Math.min(...right.map(q => q.x))).toBeCloseTo(301.8 - 1, 2);
        // No straight cut along the fold line x=cx outside the 10 mm crease (cy+-5).
        for (const s of base.slits!) {
            const verticalOnFold = Math.abs(s.a.x - s.b.x) < 1e-9 && [141.2, 301.8].some(cx => Math.abs(s.a.x - cx) < 1e-9);
            expect(verticalOnFold).toBe(false);
        }
        expect(base.creases).toHaveLength(2);
        const height = (id: string) => { const ys = panels.find(p => p.id === id)!.polygon.map(q => q.y); return Math.max(...ys) - Math.min(...ys); };
        // DXF end wall y=110.6..217.2 (W+6, 3 mm past each base edge), not W-1.
        expect(height('wall-left')).toBeCloseTo(106.6, 2);
        expect(height('wall-right')).toBeCloseTo(106.6, 2);
        // Gussets are wings of the long wall panels (DXF x=101.2..401.8 -> local 71.2..371.8),
        // no separate gusset panels with a slant cut / extra hinge crease.
        expect(panels.some(p => p.id.startsWith('gusset-'))).toBe(false);
        for (const id of ['wall-back', 'wall-front']) {
            const xs = panels.find(p => p.id === id)!.polygon.map(q => q.x);
            expect(Math.min(...xs)).toBeCloseTo(71.2, 2);
            expect(Math.max(...xs)).toBeCloseTo(371.8, 2);
        }
        // Base-edge extensions are cuts (DXF cuts layer, Pacdora blue cut), not creases:
        // left x=70.1..120.2, right x=322.8..372.9 at y=50.6/151.2, ending 0.5 short
        // of the base creases x=120.7/322.3 so the gusset notch cut stays separated.
        for (const id of ['wall-left', 'wall-right']) {
            const wall = panels.find(p => p.id === id)!;
            expect(wall.slits).toHaveLength(2);
            expect(wall.creases).toBeUndefined();
            const xs = wall.slits!.flatMap(s => [s.a.x, s.b.x]);
            const ys = wall.slits!.flatMap(s => [s.a.y, s.b.y]);
            expect(Math.min(...ys)).toBeCloseTo(50.6, 2);
            expect(Math.max(...ys)).toBeCloseTo(151.2, 2);
            if (id === 'wall-left') { expect(Math.min(...xs)).toBeCloseTo(70.1, 2); expect(Math.max(...xs)).toBeCloseTo(120.2, 2); }
            else { expect(Math.min(...xs)).toBeCloseTo(322.8, 2); expect(Math.max(...xs)).toBeCloseTo(372.9, 2); }
            // No small vertical cut at the end of the horizontal slits (Pacdora):
            // the end-wall outline runs diagonally into the fold crease.
            const poly = wall.polygon;
            for (let i = 0; i < poly.length; i++) {
                const a = poly[i], b = poly[(i + 1) % poly.length];
                const shortVertical = Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) > 0 && Math.abs(a.y - b.y) <= 3.1;
                expect(shortVertical).toBe(false);
            }
        }
        expect(height('sleeve-back')).toBeCloseTo(52.1, 2);
        expect(height('sleeve-top')).toBeCloseTo(102.6, 2);
        expect(height('sleeve-front')).toBeCloseTo(52.6, 2);
        expect(height('sleeve-bottom')).toBeCloseTo(102.6, 2);
    });

    // Thinnest (kraft 120g) and thickest (N-flute/custom corrugated) boards
    // as well as the default: the bend diagonal scales with t (dx 2.2t,
    // dy 6t), so a t=0.5-only check could miss it reappearing at the ends.
    it.each([0.14, 0.5, 0.8])('generated cut segments have no small vertical line at the end of the four g/i horizontal slits at t=%s', (t) => {
        const result = generateDieline({ ...params, thickness: t });
        // Parse cutPath (and the crease paths) into segment lists (M/L polylines).
        const parse = (path: string) => {
            const segs: [{ x: number; y: number }, { x: number; y: number }][] = [];
            let prev: { x: number; y: number } | null = null;
            for (const m of path.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)/g)) {
                const p = { x: Number(m[2]), y: Number(m[3]) };
                if (m[1] === 'L' && prev) segs.push([prev, p]);
                prev = p;
            }
            return segs;
        };
        const segments = parse(result.cutPath);
        const creaseSegments = result.creasePaths.flatMap(parse);
        expect(segments.length).toBeGreaterThan(0);
        // The end-wall polygon closing diagonals at the foldX ends of the slits
        // (local (70.1,50.6)-(71.2,47.6) etc.) are artificial panel boundaries:
        // board is continuous there, Pacdora draws no line. They must not be in
        // the cut segment list, in either direction, at any of the four corners.
        for (const id of ['wall-left', 'wall-right']) {
            const wall = result.panels.find(p => p.id === id)!;
            expect(wall.bends).toHaveLength(2);
            for (const bend of wall.bends!) {
                for (const [a, b] of [...segments, ...creaseSegments]) {
                    const same = (p: typeof a, q: typeof a) => Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) < 0.01;
                    const isBend = (same(a, bend.a) && same(b, bend.b)) || (same(a, bend.b) && same(b, bend.a));
                    expect(isBend, `${id} bend ${JSON.stringify(bend)} emitted at t=${t}`).toBe(false);
                }
                // No near-vertical emitted segment at the g/i junction itself,
                // however it is drawn (not only the exact bend endpoints):
                // midpoint within 2 mm of the bend midpoint, steeper than 45
                // degrees. The legit gusset outer edge and inner-wall chamfer
                // at this corner are horizontal-ish / far-midpoint, so pass.
                const mid = { x: (bend.a.x + bend.b.x) / 2, y: (bend.a.y + bend.b.y) / 2 };
                const verticals = segments.filter(([a, b]) => Math.abs(a.x - b.x) < Math.abs(a.y - b.y)
                    && Math.hypot((a.x + b.x) / 2 - mid.x, (a.y + b.y) / 2 - mid.y) < 2);
                expect(verticals, `${id} vertical at g/i junction t=${t}`).toEqual([]);
            }
        }
        // And at the default board no near-vertical strip-height segment
        // anywhere in the tray cuts: the removed diagonals were the only
        // |dy|=3, |dx|=1.1 segments. (At t=0.14/0.8 that size window would
        // catch legit arc segments, so the junction check above covers them.)
        if (t === 0.5) {
            const stripVerticals = segments.filter(([a, b]) => Math.abs(a.y - b.y) > 2.5 && Math.abs(a.y - b.y) < 3.5 && Math.abs(a.x - b.x) < 1.5);
            expect(stripVerticals).toEqual([]);
        }
    });

    it('material availability matches Pacdora sequence', () => {
        const on = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', 'corrugated-n', 'corrugated-custom'];
        const greyed = ['white-custom', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a'];
        for (const slug of on) expect(boxStock(params, slug), slug).toBe('on');
        for (const slug of greyed) expect(boxStock(params, slug), slug).toBe('greyed');
        // The picker itself shows every greyed subcategory disabled (not
        // hidden, not selectable) and every on subcategory enabled, in
        // sequence across all four families.
        const picker = materialGroupsFor(params).flatMap(g => g.items);
        for (const slug of on) {
            const item = picker.find(i => i.value === slug);
            expect(item, slug).toBeDefined();
            expect(item!.disabled, slug).toBe(false);
        }
        for (const slug of [...greyed, 'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            const item = picker.find(i => i.value === slug);
            expect(item, slug).toBeDefined();
            expect(item!.disabled, slug).toBe(true);
        }
        // Neighbour plain gift-sleeve (128022, no sleeveFoodBox flag) keeps
        // its own list: custom white and flutes to BE on, A greyed.
        const plain = { ...params, options: undefined };
        expect(boxStock(plain, 'white-custom')).toBe('on');
        expect(boxStock(plain, 'kraft-120g')).toBe('greyed');
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-custom'])
            expect(boxStock(plain, slug), slug).toBe('on');
        expect(boxStock(plain, 'corrugated-a')).toBe('greyed');
    });

    it('BB/BC/AB greyed but visible in the picker, sleeve only', () => {
        for (const flute of ['bb', 'bc', 'ab']) expect(boxStock(params, `corrugated-${flute}`)).toBe('greyed');
        const plain = { ...params, options: undefined };
        for (const flute of ['bb', 'bc', 'ab']) expect(boxStock(plain, `corrugated-${flute}`)).toBe('none');
        const corrugated = materialGroupsFor(params).find(g => g.group === 'Corrugated Board')!.items;
        for (const flute of ['bb', 'bc', 'ab']) {
            const item = corrugated.find(i => i.value === `corrugated-${flute}`);
            expect(item, flute).toBeDefined();
            expect(item!.disabled).toBe(true);
        }
        expect(corrugated.some(i => i.value === 'corrugated-ac')).toBe(false);
    });

    it('N-flute and custom corrugated picker/catalogue default is 0.8 mm, custom ranges and defaults', () => {
        const corrugated = materialGroupsFor(params).find(g => g.group === 'Corrugated Board')!.items;
        expect(corrugated.find(i => i.value === 'corrugated-n')!.thicknessMm).toBe(0.8);
        // Explicit 0.8 default for custom corrugated too, in the picker and
        // the catalogue, not only via clamping into its range.
        expect(corrugated.find(i => i.value === 'corrugated-custom')!.thicknessMm).toBe(0.8);
        expect(corrugated.find(i => i.value === 'corrugated-custom')!.disabled).toBe(false);
        expect(catalogueCaliper(params, 'corrugated-n', 1)).toBe(0.8);
        expect(catalogueCaliper(params, 'corrugated-custom', null)).toBe(0.8);
        expect(withMaterialBoard(params, 'corrugated-n').thickness).toBe(0.8);
        expect(withMaterialBoard({ ...params, thickness: 0.14 }, 'corrugated-custom').thickness).toBe(0.8);
        expect(withMaterialBoard({ ...params, thickness: 1.2 }, 'corrugated-custom').thickness).toBe(0.8);
        expect(thicknessRange(params, 'kraft-custom')).toEqual({ min: 0.1, max: 0.8, fixed: false });
        expect(thicknessRange(params, 'art-custom')).toEqual({ min: 0.1, max: 0.5, fixed: false });
        expect(thicknessRange(params, 'corrugated-custom')).toEqual({ min: 0.8, max: 0.8, fixed: false });
        const thick = { ...params, thickness: 1.2 };
        expect(catalogueCaliper(params, 'kraft-custom', null)).toBe(0.5);
        expect(catalogueCaliper(params, 'art-custom', null)).toBe(0.2);
        expect(withMaterialBoard(thick, 'kraft-custom').thickness).toBe(0.5);
        expect(withMaterialBoard(thick, 'art-custom').thickness).toBe(0.2);
        // Neighbour plain gift-sleeve regression: no flag, no 0.8 forcing.
        // N-flute picker stays the built-in 1.0, custom corrugated has no
        // picker/catalogue default and keeps a typed 1.2 inside its range.
        const plain = { ...params, options: undefined };
        expect(thicknessRange(plain, 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(plain, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        expect(thicknessRange(plain, 'corrugated-custom')).toEqual({ min: 0.8, max: 4, fixed: false });
        const plainCorrugated = materialGroupsFor(plain).find(g => g.group === 'Corrugated Board')!.items;
        expect(plainCorrugated.find(i => i.value === 'corrugated-n')!.thicknessMm).toBe(1);
        expect(plainCorrugated.find(i => i.value === 'corrugated-custom')!.thicknessMm).toBeUndefined();
        expect(catalogueCaliper(plain, 'corrugated-custom', null)).toBeNull();
        expect(withMaterialBoard({ ...plain, thickness: 1.2 }, 'corrugated-custom').thickness).toBe(1.2);
    });

    it('Flap Details are sleeve-specific DXF values and boxFlapPlaces does not crash', () => {
        expect(flapGroups(params).map(g => g.key)).toEqual(['endFlap', 'outerLength', 'glue', 'bleed']);
        const fields = flapFields(params);
        expect(fields.endFlap.value).toBe(20);
        expect(fields.innerWall.value).toBe(50.1);
        expect(fields.holeSize.value).toBe(14);
        expect(fields.slotWidth.value).toBe(6);
        expect(fields.foldOffset.value).toBe(0.5);
        expect(fields.outerLength.value).toBe(203.6);
        expect(fields.outerWidth.value).toBe(102.6);
        expect(fields.outerHeight.value).toBe(52.6);
        expect(fields.glue.value).toBe(16);
        expect(fields.glueAngle.value).toBe(15);
        expect(fields.bleed.value).toBe(3);
        const result = generateDieline(params);
        const places = boxFlapPlaces(result, params, 10, () => 20);
        for (const group of flapGroups(params)) {
            for (const key of [group.size, ...group.more.map(f => f.key)]) {
                const place = places[key]?.();
                expect(place, key).toBeTruthy();
                expect(Number.isFinite(place!.at.x) && Number.isFinite(place!.at.y), key).toBe(true);
            }
        }
        expect(boxFlapPlaces({ ...result, panels: [] }, params, 10, () => 20)).toEqual({});
    });
});
