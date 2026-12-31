import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapGroups, generateDieline, resolveFlaps } from './index';
import { flapFields } from './flaps';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { MATERIAL_COLORS, materialFor, registerMaterials, thicknessRange, withMaterialBoard } from '../three/materials';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { parseDxfDieline } from './upload';
import { foldedBounds } from '../three/foldShape';
import { styleOrientation } from '../three/foldTree';
import reference from './reference/divider-folds-311030.json';

/**
 * Pacdora 311030 Inserts/Dividers Folds, from its downloaded DXF
 * (202 × 154 × 52 mm, B-flute, 3 mm; see reference/divider-folds-311030.json).
 * Sheet 516 × 258, twelve folds, bleed 5 mm to 526 × 268.
 */
const params: BoxParams = {
    style: 'divider-folds', unit: 'mm', construction: 'folding',
    length: 202, width: 154, depth: 52, thickness: 3,
};
const slug = 'custom-dimensions-inserts-dividers-folds';

const pathBounds = (path: string) => {
    const nums = [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

describe('Inserts/Dividers Folds 311030 (DXF exact)', () => {
    it('opens at 202 × 154 × 52 on B-flute from the catalogue', () => {
        const preset = catalogueMeasurement(params, slug);
        expect(preset?.material).toBe(reference.material);
        expect(preset?.params).toMatchObject({
            length: reference.lengthMm, width: reference.widthMm,
            depth: reference.depthMm, thickness: reference.thicknessMm,
        });
        expect(materialFor(params, 'white-350g')).toBe('corrugated-b');
    });

    it('matches the DXF sheet, panels and twelve fold lines exactly', () => {
        const d = generateDieline(params);
        expect(d.overallSize).toEqual({ width: 516, height: 258 });
        expect(d.panels).toHaveLength(19);
        expect([...d.creasePaths].sort()).toEqual([
            'M0 206 L202 206', 'M0 52 L202 52',
            'M202 52 L202 206', 'M204 0 L204 50.5', 'M204 207.5 L204 258',
            'M254 53.5 L254 204.5', 'M262 53.5 L262 204.5',
            'M312 0 L312 50.5', 'M312 207.5 L312 258', 'M314 52 L314 206',
            'M314 206 L516 206', 'M314 52 L516 52',
        ].sort());
        const box = (id: string) => {
            const p = d.panels.find((q) => q.id === id)!;
            const xs = p.polygon.map((q) => q.x);
            const ys = p.polygon.map((q) => q.y);
            return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        };
        expect(box('base-left')).toEqual([0, 52, 202, 206]);
        expect(box('wall-left')).toEqual([202, 53.5, 254, 204.5]);
        expect(box('band')).toEqual([254, 53.5, 262, 204.5]);
        expect(box('wall-right')).toEqual([262, 53.5, 314, 204.5]);
        expect(box('base-right')).toEqual([314, 52, 516, 206]);
        expect(box('strap-front')).toEqual([243, 50.5, 273, 53.5]);
        expect(box('strap-back')).toEqual([243, 204.5, 273, 207.5]);
        // Cut outline reaches the DXF notch and rounded strap tabs.
        expect(d.cutPath).toContain('243 50.5');
        expect(d.cutPath).toContain('273 207.5');
        expect(d.cutPath).not.toContain('273 204.5');
        expect(pathBounds(d.cutPath)).toEqual({ minX: 0, maxX: 516, minY: 0, maxY: 258 });
    });

    it('leaves the strap joined edge uncut, as in every Pacdora DXF', () => {
        // User zoom 2026-12-28: Pacdora's blue strap line has a gap across
        // the strap itself; ours drew it continuous. Per-flute DXFs
        // (sess-1385303146) and 0.6x/1.5x sizes all cut the outer strap
        // line only outside the strap, the inner line only between the
        // rounded tabs, and no line across the strap ends.
        const segments = (path: string) => path.split('M').filter(Boolean).flatMap((sub) => {
            const pts = [...sub.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => m.slice(1).map(Number));
            return pts.slice(1).map((b, i) => [...pts[i], ...b]);
        });
        for (const [stock, t, ixL, ixR, half] of [
            ['corrugated-n', 1, 241.5, 269.5, 1.5], ['corrugated-e', 1.5, 242, 270, 1.5],
            ['corrugated-b', 3, 243, 273, 1.5], ['corrugated-a', 5, 244, 278, 2.5],
            ['white-350g', 0.5, 241.5, 267.9, 1],
        ] as const) {
            const p = { ...drawingForMaterial({ ...params, thickness: t }, stock), thickness: t };
            const d = generateDieline(p);
            for (const [x1, y1, x2, y2] of segments(d.cutPath)) {
                const crossesStrap = Math.min(x1, x2) < ixR && Math.max(x1, x2) > ixL;
                if (y1 === y2 && (y1 === 52 - half || y1 === 206 + half)) {
                    expect(crossesStrap, `${stock} outer strap line ${x1},${y1}-${x2},${y2}`).toBe(false);
                }
                if (x1 === x2 && (x1 === ixL || x1 === ixR)) {
                    const inStrap = Math.min(y1, y2) < 52 + half && Math.max(y1, y2) > 52 - half
                        || Math.min(y1, y2) < 206 + half && Math.max(y1, y2) > 206 - half;
                    expect(inStrap, `${stock} strap end ${x1},${y1}-${x2},${y2}`).toBe(false);
                }
            }
            // Inner line runs tab to tab, stopping a tab radius short of
            // each base crease (202 + half to sheet - 202 - half).
            const inner = segments(d.cutPath).filter(([, y1, , y2]) => y1 === 52 + half && y2 === y1);
            expect(inner.length, `${stock} inner strap line`).toBeGreaterThan(0);
            expect(Math.min(...inner.flatMap(([x1, , x2]) => [x1, x2]))).toBeCloseTo(202 + half, 6);
        }
        // Thin-flute corner crease runs past the strap edge to the tab arc.
        const n = generateDieline({ ...drawingForMaterial({ ...params, thickness: 1 }, 'corrugated-n'), thickness: 1 });
        expect(n.creasePaths).toContain('M202.5 0 L202.5 50.882');
        expect(n.creasePaths).toContain('M308.5 207.118 L308.5 258');
    });

    it('matches the DXF bleed polygon, notch included', () => {
        const d = generateDieline(params);
        expect(d.bleedPath).toBe(
            'M-5 -5 L248 -5 L248 48.5 L268 48.5 L268 -5 L521 -5 L521 263 '
            + 'L268 263 L268 209.5 L248 209.5 L248 263 L-5 263 Z',
        );
        expect(resolveFlaps(params)).toMatchObject({ cornerFlap: 39, glue: 8, bleed: 5 });
        // Paper bleed is 5 too (white-350g DXF 2026-12-29: bleed
        // -5..514.4 x 0..268 around the 509.4 x 258 cut).
        const paper = drawingForMaterial({ ...params, thickness: 0.5 }, 'white-350g');
        expect(resolveFlaps(paper).bleed).toBe(5);
        expect(pathBounds(generateDieline(paper).bleedPath))
            .toEqual({ minX: -5, maxX: 514.4, minY: -5, maxY: 263 });
    });

    it('folds open-to-closed into two trays sharing the divider', () => {
        const { panels } = generateDieline(params);
        const flat = foldedBounds(panels, 0, styleOrientation(params.style));
        const flatSize = [flat.max.x - flat.min.x, flat.max.y - flat.min.y, flat.max.z - flat.min.z]
            .sort((a, b) => a - b);
        expect(flatSize[1]).toBeCloseTo(258, 0);
        expect(flatSize[2]).toBeCloseTo(516, 0);
        const closed = foldedBounds(panels, 1, styleOrientation(params.style));
        const size = [closed.max.x - closed.min.x, closed.max.y - closed.min.y, closed.max.z - closed.min.z]
            .sort((a, b) => a - b);
        // Height is the 52 mm wall plus the 1.5 mm strap tab below the crease;
        // footprint is W by 2L + band: the bases fold out either side of the
        // double divider wall (band-rooted fold tree, V trough at mid).
        expect(size[0]).toBeCloseTo(53.5, 0);
        expect(size[1]).toBeCloseTo(154, 0);
        expect(size[2]).toBeCloseTo(412, 0);
    });

    it('matches the parametric DXFs at 0.6x, 1x and 1.5x (sess-1338815756)', () => {
        // B-flute DXFs: corner flap floor(3D/4) = 23/39/58, band 8, overhang
        // 2, strap the remainder 20.4/30/44, bleed 5 with its notch.
        // The most the corner flap can be is Pacdora's (2026-12-30): half the width, or until the straps are gone.
        const sizes = [
            {
                length: 121.2, width: 92.4, depth: 31.2, sheet: [312.8, 154.8], corner: 23,
                strap: [146.2, 29.7, 166.6, 32.7], cornerMax: 33.2,
                bleed: 'M-5 -5 L151.2 -5 L151.2 27.7 L161.6 27.7 L161.6 -5 L317.8 -5 L317.8 159.8 '
                    + 'L161.6 159.8 L161.6 127.1 L151.2 127.1 L151.2 159.8 L-5 159.8 Z',
            },
            {
                length: 202, width: 154, depth: 52, sheet: [516, 258], corner: 39,
                strap: [243, 50.5, 273, 53.5], cornerMax: 54,
                bleed: 'M-5 -5 L248 -5 L248 48.5 L268 48.5 L268 -5 L521 -5 L521 263 '
                    + 'L268 263 L268 209.5 L248 209.5 L248 263 L-5 263 Z',
            },
            {
                length: 303, width: 231, depth: 78, sheet: [770, 387], corner: 58,
                strap: [363, 76.5, 407, 79.5], cornerMax: 80,
                bleed: 'M-5 -5 L368 -5 L368 74.5 L402 74.5 L402 -5 L775 -5 L775 392 '
                    + 'L402 392 L402 312.5 L368 312.5 L368 392 L-5 392 Z',
            },
        ];
        for (const size of sizes) {
            const q: BoxParams = { ...params, length: size.length, width: size.width, depth: size.depth };
            const d = generateDieline(q);
            expect(d.overallSize.width, `sheet ${size.depth}`).toBeCloseTo(size.sheet[0], 6);
            expect(d.overallSize.height, `sheet ${size.depth}`).toBeCloseTo(size.sheet[1], 6);
            expect(resolveFlaps(q), `flaps ${size.depth}`).toMatchObject({ cornerFlap: size.corner, glue: 8, bleed: 5 });
            const strap = d.panels.find((panel) => panel.id === 'strap-front')!;
            const xs = strap.polygon.map((pt) => pt.x);
            const ys = strap.polygon.map((pt) => pt.y);
            expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
                .map((v) => Math.round(v * 10) / 10), `strap ${size.depth}`).toEqual(size.strap);
            expect(d.bleedPath, `bleed ${size.depth}`).toBe(size.bleed);
            expect(d.creasePaths, `creases ${size.depth}`).toHaveLength(12);
            // Corner min 5; max D + band/2 - over, or half the width.
            expect(flapFields(q).cornerFlap, `corner bounds ${size.depth}`)
                .toMatchObject({ value: size.corner, min: 5, max: size.cornerMax });
            expect(flapFields(q).glue, `band bounds ${size.depth}`).toMatchObject({ value: 8, min: 0.5 });
            expect(flapFields(q).bleed, `bleed bounds ${size.depth}`).toMatchObject({ value: 5, min: 0, max: 15 });
        }
        // An edited corner past the max clamps to it, where the two flaps meet and leave no strap (Pacdora's max);
        // a bleed at least half the strap closes the bleed notch.
        const clamped = { ...params, flapSizes: { cornerFlap: 999 } };
        expect(resolveFlaps(clamped).cornerFlap).toBe(54);
        const strap = generateDieline(clamped).panels.find((panel) => panel.id === 'strap-front')!;
        const xs = strap.polygon.map((pt) => pt.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBe(0);
        expect(generateDieline({ ...params, flapSizes: { bleed: 15 } }).bleedPath)
            .toBe('M-15 -15 L531 -15 L531 273 L-15 273 Z');
    });

    it('stays parametric at custom sizes, edited thickness and flap details', () => {
        const custom: BoxParams = { ...params, length: 160, width: 120, depth: 40 };
        expect(generateDieline(custom).overallSize).toEqual({ width: 408, height: 200 });
        expect(resolveFlaps(custom).cornerFlap).toBe(30);
        // E-flute DXF: strap stays 3 mm tall (capped), corner crease 1 mm over.
        const thin = generateDieline({ ...params, thickness: 1.5 });
        const strap = thin.panels.find((p) => p.id === 'strap-front')!;
        const ys = strap.polygon.map((q) => q.y);
        expect(Math.max(...ys) - Math.min(...ys)).toBe(3);
        expect(thin.creasePaths).toContain('M203 0 L203 50.586'); // E-flute DXF crease meets the tab arc
        const edited = { ...params, flapSizes: { cornerFlap: 30, glue: 12, bleed: 0 } };
        const e = generateDieline(edited);
        expect(e.overallSize).toEqual({ width: 520, height: 258 });
        expect(e.bleedPath).toBe('');
        expect(flapGroups(params).map((g) => g.label)).toEqual(['Corner flaps', 'Bleed']);
    });

    it('enables flutes to A with multiwall greyed, thickness editable', () => {
        for (const stock of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
            'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom',
            'white-350g', 'kraft-250g', 'art-200g', 'white-custom']) {
            expect(boxStock(params, stock), stock).toBe('on');
        }
        for (const stock of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab']) {
            expect(boxStock(params, stock), stock).toBe('greyed');
        }
        expect(withMaterialBoard(params, 'corrugated-e').thickness).toBe(1.5);
        expect(withMaterialBoard(params, 'corrugated-b').thickness).toBe(3);
        expect(withMaterialBoard(params, 'corrugated-a').thickness).toBe(5);
        expect(thicknessRange(params, 'corrugated-b')).toEqual({ min: 2.5, max: 3, fixed: false });
        expect(thicknessRange(params, 'corrugated-custom')?.fixed).toBe(false);
    });

    it('paper overall follows Pacdora live/DXF band (2026-12-29)', () => {
        // Live overall + white-350g DXF (sess-2275129408): art-custom
        // t0.2 508.6, white-350g t0.5 509.4 x 258: centre band 0.6/1.4,
        // bleed 5 on paper too. At t0.6 the page had shown 510.2, which is
        // what 0.8 cuts; Pacdora's drawing for 0.6 is 509.7 (2026-12-30).
        for (const [stock, t, width, band] of [
            ['art-custom', 0.2, 508.6, 0.6],
            ['white-350g', 0.5, 509.4, 1.4],
            ['white-custom', 0.6, 509.7, 1.7],
            ['white-custom', 0.8, 510.2, 2.2],
        ] as const) {
            const paper = { ...drawingForMaterial({ ...params, thickness: t }, stock), thickness: t };
            const d = generateDieline(paper);
            expect(d.overallSize.width, stock).toBeCloseTo(width, 6);
            expect(d.overallSize.height, stock).toBeCloseTo(258, 6);
            expect(resolveFlaps(paper).glue, stock).toBeCloseTo(band, 6);
            expect(d.bleed, stock).toBe(5);
        }
        // White-350g DXF geometry: band folds x254/255.4, corner
        // creases x202.5/306.9, central walls inset 1 (y53..205).
        const paper = drawingForMaterial({ ...params, thickness: 0.5 }, 'white-350g');
        const d = generateDieline(paper);
        expect(d.creasePaths).toContain('M254 53 L254 205');
        expect(d.creasePaths).toContain('M255.4 53 L255.4 205');
        expect(d.creasePaths).toContain('M202.5 0 L202.5 51.134');
        for (const stock of ['white-custom', 'kraft-custom']) {
            const top = drawingForMaterial({ ...params, thickness: 0.8 }, stock);
            const sheet = generateDieline(top);
            expect(sheet.overallSize.height, stock).toBe(258);
            expect(sheet.bleed, stock).toBe(5);
        }
        // B-flute at both ends of its range (Pacdora's drawings, 2026-12-30).
        for (const [t, width] of [[2.5, 515], [3, 516]]) {
            const b = drawingForMaterial({ ...params, thickness: t }, 'corrugated-b');
            expect(generateDieline(b).overallSize).toEqual({ width, height: 258 });
        }
    });

    it('shows every Pacdora material category, even if the library omits grades', () => {
        // User 2026-12-29: overall not the same on art/kraft/white and
        // the corrugated materials must be added as on Pacdora. Every
        // category/grade/flute Pacdora lists must show (multiwall
        // greyed), including when the admin library lacks them.
        const check = () => {
            const groups = pickerMaterialGroups(params);
            const byGroup = Object.fromEntries(groups.map((g) => [g.group, g.items]));
            expect(byGroup['White Paperboard'].map((i) => i.value)).toEqual(expect.arrayContaining(
                ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom']));
            expect(byGroup['Kraft Paperboard'].map((i) => i.value)).toEqual(expect.arrayContaining(
                ['kraft-120g', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom']));
            expect(byGroup['Art Paper'].map((i) => i.value)).toEqual(expect.arrayContaining(
                ['art-200g', 'art-350g', 'art-custom']));
            const corr = byGroup['Corrugated Board'];
            expect(corr.map((i) => i.value)).toEqual(expect.arrayContaining(
                ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b',
                    'corrugated-c', 'corrugated-be', 'corrugated-a', 'corrugated-custom']));
            for (const mw of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac',
                'corrugated-aa', 'corrugated-bcb', 'corrugated-bac', 'corrugated-baa',
                'corrugated-aca', 'corrugated-aaa']) {
                expect(corr.find((i) => i.value === mw)?.disabled, mw).toBe(true);
            }
        };
        check();
        registerMaterials([{ slug: 'corrugated-b', ...MATERIAL_COLORS['corrugated-b'] }]);
        try { check(); } finally { registerMaterials([]); }
        // Paper grades open at the swept Pacdora calipers on every
        // design, and the overall label keeps Pacdora fractions.
        for (const [stock, t] of [
            ['white-210g', .27], ['white-250g', .35], ['white-300g', .42],
            ['white-350g', .5], ['white-400g', .55], ['kraft-190g', .26],
            ['kraft-250g', .33], ['kraft-350g', .46], ['art-200g', .2], ['art-350g', .32],
        ] as const) {
            expect(withMaterialBoard(params, stock).thickness, stock).toBe(t);
        }
        expect(formatSheetStatSize(slug, { width: 511.8, height: 258 })).toBe('511.8 × 258');
    });

    it('exports cut, crease and bleed layers at sheet size (DXF and SVG)', () => {
        const d = generateDieline(params);
        const dxf = dielineToDxf(d);
        expect(dxf).toContain('BLEED');
        const imported = parseDxfDieline(dxf, 'divider-folds.dxf');
        expect(imported.lines.filter((x) => x.tag === 'fold')).toHaveLength(12);
        expect(imported.lines.filter((x) => x.tag === 'cut').length).toBeGreaterThan(20);
        const svg = dielineToSvg(d, { params });
        expect(svg).toContain(d.cutPath);
        expect(svg).toContain(d.bleedPath);
    });

    it('matches Pacdora live B-flute edited thickness (2026-12-26)', () => {
        // B-flute range 2.5-3. The page had shown 516 at 2.5 too, but the
        // drawing Pacdora answers for 2.5 is 515 wide, band 7 (2026-12-30).
        const bFlute = (thickness: number) =>
            ({ ...drawingForMaterial(params, 'corrugated-b'), thickness });
        for (const [thickness, width, band] of [[2.5, 515, 7], [2.9, 516.6, 8.6], [3, 516, 8]] as const) {
            const sheet = generateDieline(bFlute(thickness));
            expect(sheet.overallSize.width, `t${thickness}`).toBeCloseTo(width, 6);
            expect(sheet.overallSize.height, `t${thickness}`).toBeCloseTo(258, 6);
            expect(sheet.bleed, `t${thickness}`).toBe(5);
            expect(resolveFlaps(bFlute(thickness)).glue, `t${thickness}`).toBeCloseTo(band, 6);
        }
        expect(generateDieline(bFlute(2.5)).cutPath).not.toBe(generateDieline(bFlute(3)).cutPath);
    });

    it('matches Pacdora overall on every flute (DXFs 2026-12-24)', () => {
        for (const [thickness, width] of [
            [1, 511], [1.2, 511.8], [1.5, 512], [3, 516], [4, 519], [4, 519], [5, 522],
        ] as const) {
            const sheet = generateDieline({ ...params, thickness });
            expect(sheet.overallSize.width, `t${thickness}`).toBeCloseTo(width, 6);
            expect(sheet.overallSize.height, `t${thickness}`).toBeCloseTo(258, 6);
            expect(sheet.bleed).toBe(5);
            expect(sheet.creasePaths).toHaveLength(12);
            for (const progress of [0, 0.5, 1]) {
                const b = foldedBounds(sheet.panels, progress, styleOrientation(params.style));
                expect([b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z].every(Number.isFinite)).toBe(true);
            }
        }
    });
});
