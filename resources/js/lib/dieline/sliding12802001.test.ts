import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { generateDieline } from './index';
import { catalogueCaliper, catalogueMeasurement } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { materialGroupsFor, thicknessRange, withMaterialBoard } from '../three/materials';
import { drawerDetails } from '../../components/editor/drawerMeasurements';

const params = products.find(p => p.slug === 'sliding-surprise-gift-box')!.params as BoxParams;
// The editor/DB params for this box: flag only, Pacdora default size/board.
const slidingEditor: BoxParams = {
    style: 'drawer', length: 240, width: 166, depth: 30, thickness: 0.5,
    unit: 'mm', construction: 'folding', options: { slidingSurprise: true },
};

function pieceSize(thickness: number, part: string) {
    const panels = generateDieline({ ...params, thickness }).panels.filter(p => p.part === part);
    const xs = panels.flatMap(p => p.polygon.map(q => q.x));
    const ys = panels.flatMap(p => p.polygon.map(q => q.y));
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

describe('Sliding surprise gift box (12802001)', () => {
    // Editor/DB params carry only the variant flag; without it the generic
    // drawer net (242 x 412.5 sleeve, 387 x 313 tray) was shown instead.
    it('editor flag-only params give Pacdora default pieces', () => {
        const editor: BoxParams = {
            style: 'drawer', length: 240, width: 166, depth: 30, thickness: 0.5,
            unit: 'mm', construction: 'folding', options: { slidingSurprise: true },
        };
        const size = (part: string) => {
            const panels = generateDieline(editor).panels.filter(p => p.part === part);
            const xs = panels.flatMap(p => p.polygon.map(q => q.x));
            const ys = panels.flatMap(p => p.polygon.map(q => q.y));
            return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
        };
        expect(size('sleeve')[0]).toBeCloseTo(240.9, 2);
        expect(size('sleeve')[1]).toBeCloseTo(418, 2);
        expect(size('drawer')[0]).toBeCloseTo(423, 2);
        expect(size('drawer')[1]).toBeCloseTo(349, 2);
    });

    // Tray shape from the supplied DXF: ears, gussets, inset strip/tip, radii.
    it('tray has DXF ears, gussets and inset bands', () => {
        const panels = generateDieline({ ...params, thickness: 0.5 }).panels;
        const size = (id: string) => {
            const p = panels.find(q => q.id === id)!;
            const xs = p.polygon.map(q => q.x), ys = p.polygon.map(q => q.y);
            return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
        };
        expect(size('drawer-back-ear-left')[0]).toBeCloseTo(83, 2);
        // Ear bounds run to the strip/tip fold: hinge 27.5 mm (DXF), not 25.5.
        expect(size('drawer-back-ear-left')[1]).toBeCloseTo(27.5, 2);
        expect(size('drawer-front-ear-right')[0]).toBeCloseTo(83, 2);
        expect(panels.filter(p => p.id.startsWith('drawer-corner-'))).toHaveLength(8);
        expect(size('drawer-back-strip')[0]).toBeCloseTo(200.6, 2);
        expect(size('drawer-back-tip')[1]).toBeCloseTo(12, 2);
        expect(size('drawer-left-strip')[1]).toBeCloseTo(126, 2);
        expect(size('drawer-left-tip')[0]).toBeCloseTo(12, 2);
        expect(size('drawer-base')[0]).toBeCloseTo(239, 2);
        expect(size('drawer-base')[1]).toBeCloseTo(166, 2);
    });

    // DXF sheet layout and line totals at the default size: 10 mm spacing,
    // tray centred 34.5 mm against the sleeve. Totals derived from the DXF
    // panel/hinge list, not read back from the output: crease = sleeve
    // 4 x 240.9 + long sides 2 x (239 + 239 + 200.6 + 200.6 + 2 x 27.5)
    // + short sides 2 x (166 + 166 + 126 + 126) + gusset hinges 4 x 60
    // + gusset diagonals 4 x 23.66 x sqrt(2) = 4373.841; cut = the unique
    // panel edges plus 4 x 3 mm ear slits, minus hinges/creases/bends
    // (DXF arcs sampled as 6 chords) = 3517.621. The floor's short edges
    // are bends, so no extra 2 x 166 mm of cut. Bleed stays the DXF's 3 mm.
    it('sheet layout, ear slot and cut/crease totals match the DXF', () => {
        const result = generateDieline({ ...params, thickness: 0.5 });
        expect(result.overallSize.width).toBeCloseTo(673.9, 2);
        expect(result.overallSize.height).toBeCloseTo(418, 2);
        expect(result.bleed).toBe(3);
        const partBox = (part: string) => {
            const pts = result.panels.filter(p => p.part === part).flatMap(p => p.polygon);
            return { minX: Math.min(...pts.map(q => q.x)), maxX: Math.max(...pts.map(q => q.x)), minY: Math.min(...pts.map(q => q.y)) };
        };
        expect(partBox('drawer').minX - partBox('sleeve').maxX).toBeCloseTo(10, 2);
        expect(partBox('drawer').minY).toBeCloseTo(34.5, 2);
        const pathLength = (path: string) => {
            const nums = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
            let total = 0;
            for (let i = 2; i + 1 < nums.length; i += 2) {
                // M starts a new subpath; its point follows the previous pair.
                total += Math.hypot(nums[i] - nums[i - 2], nums[i + 1] - nums[i - 1]);
            }
            return total;
        };
        const crease = result.creasePaths.reduce((sum, path) => sum + pathLength(path), 0);
        expect(crease).toBeCloseTo(4373.841, 3);
        const cutLength = result.cutPath.split('M').filter(Boolean).reduce((sum, sub) => {
            const nums = sub.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
            const closing = sub.includes('Z') ? Math.hypot(nums[0] - nums[nums.length - 2], nums[1] - nums[nums.length - 1]) : 0;
            return sum + pathLength(sub) + closing;
        }, 0);
        expect(cutLength).toBeCloseTo(3517.62, 2);
        const ear = result.panels.find(p => p.id === 'drawer-front-ear-left')!;
        expect(Math.hypot(ear.hinge!.b.x - ear.hinge!.a.x, ear.hinge!.b.y - ear.hinge!.a.y)).toBeCloseTo(27.5, 2);
        expect(ear.slits).toHaveLength(1);
        expect(Math.hypot(ear.slits![0].b.x - ear.slits![0].a.x, ear.slits![0].b.y - ear.slits![0].a.y)).toBeCloseTo(3, 2);
        // Front ear slot mouth is on the tip-side front edge, 15.5 mm deep:
        // the deepest slot point sits 15.5 mm inside the front edge.
        const ys = ear.polygon.map(q => q.y);
        const slotDepth = Math.max(...ys) - Math.min(...ear.polygon.filter(q => q.x > Math.min(...ear.polygon.map(r => r.x)) + 16 && q.x < Math.min(...ear.polygon.map(r => r.x)) + 22).map(q => q.y));
        expect(slotDepth).toBeCloseTo(15.5, 1);
        const base = result.panels.find(p => p.id === 'drawer-base')!;
        expect(base.bends).toHaveLength(2);
    });

    it('catalogue preset opens on white 350g at 240 x 166 x 30', () => {
        const preset = catalogueMeasurement(params, 'sliding-surprise-gift-box');
        expect(preset?.material).toBe('white-350g');
        expect(preset?.params).toMatchObject({ length: 240, width: 166, depth: 30, thickness: 0.5 });
    });

    // Back ears differ from front ears (DXF): the 2 mm slot mouth is on the
    // inner edge, 18 mm from the ear tip, 15.5 mm deep (14.5 straight + r1
    // cap). Sheet coordinates at the default size: tray floor corner
    // (342.9, 126), ear inner edge y = 74, tip-side edge y = 48.5.
    it('back ear slot endpoints are exact and on the inner edge', () => {
        const panels = generateDieline(slidingEditor).panels;
        const hasPoint = (id: string, x: number, y: number) =>
            panels.find(p => p.id === id)!.polygon.some(q => Math.abs(q.x - x) < 1e-6 && Math.abs(q.y - y) < 1e-6);
        // Left ear: tip x = 279.1, slot walls x = 297.1 / 299.1 (18 mm from
        // the tip, 2 mm wide), mouth y = 74, cap centre (298.1, 59.5),
        // deepest point y = 58.5, so depth = 74 - 58.5 = 15.5.
        for (const [x, y] of [[297.1, 74], [299.1, 74], [299.1, 59.5], [298.1, 58.5], [279.1, 74]]) {
            expect(hasPoint('drawer-back-ear-left', x, y), `back-left ${x},${y}`).toBe(true);
        }
        // Right ear mirrored: tip x = 645.7, slot walls x = 625.7 / 627.7.
        for (const [x, y] of [[625.7, 74], [627.7, 74], [625.7, 59.5], [626.7, 58.5], [645.7, 74]]) {
            expect(hasPoint('drawer-back-ear-right', x, y), `back-right ${x},${y}`).toBe(true);
        }
        // The mouth is not on the tip-side edge (that is the front ear).
        const backLeft = panels.find(p => p.id === 'drawer-back-ear-left')!;
        expect(Math.max(...backLeft.polygon.map(q => q.y))).toBeCloseTo(74, 6);
        expect(backLeft.polygon.some(q => q.y < 50 && q.x > 295 && q.x < 302)).toBe(false);
        // Front ear slot cap for contrast: mouth on the tip-side edge
        // y = 369.5, deepest point (298.1, 354), also 15.5 mm deep.
        expect(hasPoint('drawer-front-ear-left', 298.1, 354)).toBe(true);
        // Ear slits run 3 mm past the hinge end along the hinge line.
        expect(backLeft.slits).toEqual([{ a: { x: 362.1, y: 46.5 }, b: { x: 362.1, y: 43.5 } }]);
        const frontLeft = panels.find(p => p.id === 'drawer-front-ear-left')!;
        expect(frontLeft.slits).toEqual([{ a: { x: 362.1, y: 371.5 }, b: { x: 362.1, y: 374.5 } }]);
    });

    // Corner gussets (DXF): D x D square at each floor corner, diagonal
    // crease from the floor corner C to Q, 6.34 mm in from the square's
    // outer corner on both axes, so Q is 23.66 mm from C on both axes.
    it('gusset Q endpoints and diagonal creases are exact', () => {
        const panels = generateDieline(slidingEditor).panels;
        const corners: [string, string, [number, number], [number, number]][] = [
            ['drawer-corner-back-left', 'drawer-corner-left-back', [342.9, 126], [319.24, 102.34]],
            ['drawer-corner-back-right', 'drawer-corner-right-back', [581.9, 126], [605.56, 102.34]],
            ['drawer-corner-front-left', 'drawer-corner-left-front', [342.9, 292], [319.24, 315.66]],
            ['drawer-corner-front-right', 'drawer-corner-right-front', [581.9, 292], [605.56, 315.66]],
        ];
        for (const [longId, shortId, c, q] of corners) {
            for (const id of [longId, shortId]) {
                const panel = panels.find(p => p.id === id)!;
                expect(panel.polygon, id).toContainEqual({ x: c[0], y: c[1] });
                expect(panel.polygon, id).toContainEqual({ x: q[0], y: q[1] });
                expect(panel.creases, id).toEqual([{ a: { x: c[0], y: c[1] }, b: { x: q[0], y: q[1] } }]);
            }
            // Diagonal crease length and the cut edge Q to the wall top:
            // sqrt(23.66^2 + 23.66^2) and sqrt(23.66^2 + 6.34^2).
            const diagonal = Math.hypot(q[0] - c[0], q[1] - c[1]);
            expect(diagonal).toBeCloseTo(33.4603, 4);
            expect(Math.hypot(23.66, 6.34)).toBeCloseTo(24.4947, 4);
        }
    });

    // Bleed: geometry outline is the DXF's 3 mm, the Flap Details label
    // reads Pacdora's 5 mm. Deliberate: the label must not move the
    // outline, and the outline must not be distorted to 5 mm.
    it('bleed outline is 3 mm geometry with a 5 mm details label', () => {
        const result = generateDieline(slidingEditor);
        expect(result.bleed).toBe(3);
        const nums = result.bleedPath.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
        const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
        // Printable outline (glue flap excluded) is 0..673.9 x 0..402, so
        // the 3 mm bleed bounds are -3..676.9 x -3..405, not 5 mm bounds.
        expect(Math.min(...xs)).toBeCloseTo(-3, 2);
        expect(Math.max(...xs)).toBeCloseTo(676.9, 2);
        expect(Math.min(...ys)).toBeCloseTo(-3, 2);
        expect(Math.max(...ys)).toBeCloseTo(405, 2);
        const bleedDetail = drawerDetails(slidingEditor).find(d => d.key === 'drawerBleed')!;
        expect(bleedDetail.value).toBe(5);
    });

    // Pacdora material sweep, 2026-12-24, 240 x 166 x 30 mm manufacture dimensions.
    // [thickness, sleeve W, sleeve H, tray W, tray H]
    it.each([
        [0.2, 240.4, 417.7, 423.6, 349.6],
        [0.26, 240.48, 417.76, 423.48, 349.48],
        [0.27, 240.51, 417.77, 423.46, 349.46],
        [0.32, 240.56, 417.82, 423.36, 349.36],
        [0.33, 240.59, 417.83, 423.34, 349.34],
        [0.35, 240.65, 417.85, 423.3, 349.3],
        [0.42, 240.76, 417.92, 423.16, 349.16],
        [0.46, 240.78, 417.96, 423.08, 349.08],
        [0.5, 240.9, 418, 423, 349],
        [0.55, 240.95, 418.05, 422.9, 348.9],
        [1, 242, 418, 422, 348],
        [1.2, 242.6, 420.2, 421.6, 347.6],
        [1.5, 242.5, 423.5, 421, 347],
    ])('matches Pacdora piece sizes at %s mm board', (t, sw, sh, tw, th) => {
        const [sleeveW, sleeveH] = pieceSize(t, 'sleeve');
        const [trayW, trayH] = pieceSize(t, 'drawer');
        expect(sleeveW).toBeCloseTo(sw, 2);
        expect(sleeveH).toBeCloseTo(sh, 2);
        expect(trayW).toBeCloseTo(tw, 2);
        expect(trayH).toBeCloseTo(th, 2);
    });

    // Pacdora stock list for 12802001, in sequence: white to 400g with
    // custom white greyed, kraft 120g greyed, art on, N/F/E flutes on and
    // B/C/BE/A plus BB/BC/AB greyed but visible. Greyed = shown, not
    // selectable, and not checked in the sweep above.
    it('greyed subcategories match Pacdora and stay visible in the picker', () => {
        const on = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g',
            'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom',
            'art-200g', 'art-350g', 'art-custom',
            'corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom'];
        const greyed = ['white-custom', 'kraft-120g',
            'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab'];
        for (const slug of on) expect(boxStock(slidingEditor, slug), slug).toBe('on');
        for (const slug of greyed) expect(boxStock(slidingEditor, slug), slug).toBe('greyed');
        for (const slug of ['corrugated-ac', 'corrugated-aa']) {
            expect(boxStock(slidingEditor, slug), slug).toBe('none');
        }
        const items = materialGroupsFor(slidingEditor).flatMap(g => g.items);
        const item = (slug: string) => items.find(i => i.value === slug);
        for (const slug of ['white-custom', 'kraft-120g', 'corrugated-b', 'corrugated-c',
            'corrugated-be', 'corrugated-a', 'corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(item(slug), slug).toBeDefined();
            expect(item(slug)!.disabled, slug).toBe(true);
        }
        for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-custom']) {
            expect(item(slug)!.disabled, slug).toBe(false);
        }
        expect(item('corrugated-ac')).toBeUndefined();
    });

    // Custom defaults/ranges as read on Pacdora. Custom corrugated keeps
    // its 0.8-2 mm range; geometry at t = 2 extrapolates past the measured
    // E-flute anchor (1.5 mm) and is not checked, so no size is asserted
    // there and the range is not clamped to 1.5.
    it('custom defaults and ranges match Pacdora', () => {
        expect(catalogueCaliper(slidingEditor, 'kraft-custom', null)).toBe(0.5);
        expect(catalogueCaliper(slidingEditor, 'art-custom', null)).toBe(0.2);
        expect(catalogueCaliper(slidingEditor, 'corrugated-custom', null)).toBe(1.5);
        // Picking a custom board from a thick flute starts at the default,
        // it does not clamp the previous 1.5 mm board into the range.
        const thick = { ...slidingEditor, thickness: 1.5 };
        expect(withMaterialBoard(thick, 'kraft-custom').thickness).toBe(0.5);
        expect(withMaterialBoard(thick, 'art-custom').thickness).toBe(0.2);
        expect(withMaterialBoard(slidingEditor, 'corrugated-custom').thickness).toBe(1.5);
        expect(thicknessRange(slidingEditor, 'kraft-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
        expect(thicknessRange(slidingEditor, 'art-custom')).toEqual({ min: 0.2, max: 0.5, fixed: false });
        expect(thicknessRange(slidingEditor, 'corrugated-custom')).toEqual({ min: 0.8, max: 2, fixed: false });
        // Custom white is greyed (above), so it has no Pacdora default here.
        expect(catalogueCaliper(slidingEditor, 'white-custom', null)).toBeNull();
    });

    // Neighbour regression: the generic drawer (128030) at the same size
    // keeps its own net, stock list, bleed and custom behaviour; none of
    // the sliding allowances may leak into it without the flag.
    it('generic drawer neighbour is unchanged without the flag', () => {
        const plain: BoxParams = { ...slidingEditor, options: undefined };
        const result = generateDieline(plain);
        const size = (part: string) => {
            const pts = result.panels.filter(p => p.part === part).flatMap(p => p.polygon);
            return [Math.max(...pts.map(q => q.x)) - Math.min(...pts.map(q => q.x)),
                Math.max(...pts.map(q => q.y)) - Math.min(...pts.map(q => q.y))];
        };
        expect(size('sleeve')[0]).toBeCloseTo(242, 2);
        expect(size('sleeve')[1]).toBeCloseTo(412.5, 2);
        expect(size('drawer')[0]).toBeCloseTo(387, 2);
        expect(size('drawer')[1]).toBeCloseTo(313, 2);
        expect(result.bleed).toBe(5);
        expect(result.panels.some(p => p.id === 'drawer-back-lock')).toBe(true);
        expect(result.panels.some(p => p.id === 'drawer-back-ear-left')).toBe(false);
        expect(result.panels.some(p => p.id === 'drawer-back-strip')).toBe(false);
        expect(boxStock(plain, 'white-400g')).toBe('greyed');
        expect(boxStock(plain, 'white-custom')).toBe('on');
        expect(boxStock(plain, 'corrugated-n')).toBe('greyed');
        expect(boxStock(plain, 'corrugated-bb')).toBe('none');
        expect(catalogueCaliper(plain, 'kraft-custom', null)).toBeNull();
        expect(catalogueCaliper(plain, 'art-custom', null)).toBeNull();
        const thick = { ...plain, thickness: 1.5 };
        expect(withMaterialBoard(thick, 'kraft-custom').thickness).toBe(0.8);
        expect(withMaterialBoard(thick, 'art-custom').thickness).toBe(0.5);
    });
});
