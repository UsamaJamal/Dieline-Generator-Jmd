import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { flapMarks } from '@/components/editor/flapAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import type { BoxParams } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { flapFields } from './flaps';
import { generateDieline, panelLetters, validateParams } from './index';

/**
 * 110080 checklist audit 2026-12-28 (local, against the recorded Pacdora
 * sweep + the six DXF fixtures in resources/js/fixtures/dielines):
 * every category/grade/flute overall, custom thickness min/mid/max,
 * greyed stocks, bleed 3 paper / 5 corrugated position, placement,
 * labels, inside + overall dims, L/W/H range sweep, 3D open/mid/close.
 * Live Pacdora values between the measured points (custom-thickness
 * interpolation, parametric sizes) remain unverified — see the audit
 * note; these tests pin the local behaviour, not live parity there.
 */
const seed: BoxParams = {
    style: 'tuck-round-lock', length: 230, width: 10, depth: 310,
    thickness: 0.5, unit: 'mm', construction: 'folding',
};
const fresh = catalogueMeasurement(seed, 'tuck-round-lock')!.params;
const at = (stock: string, t: number) => drawingForMaterial({ ...fresh, thickness: t }, stock);
const pathBounds = (d: string) => {
    const nums = [...d.matchAll(/-?\d+\.\d+|-?\d+/g)].map((m) => parseFloat(m[0]));
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const finite = (r: ReturnType<typeof generateDieline>) =>
    [r.overallSize.width, r.overallSize.height].every(Number.isFinite)
    && !/NaN|Infinity/.test(r.cutPath + r.creasePaths.join('') + r.bleedPath)
    && r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)));

describe('110080 checklist 2026-12-28', () => {
    it('every grade and custom/flute min-mid-max overall + bleed position', { timeout: 300_000 }, () => {
        // [stock, thickness, overall width, overall height, bleed]
        const cases: [string, number, number, number, number][] = [
            ['white-210g', 0.27, 488, 469.37, 3], ['white-250g', 0.35, 488, 469.35, 3],
            ['white-300g', 0.42, 488, 469.27, 3], ['white-350g', 0.5, 488, 469.25, 3],
            ['white-400g', 0.55, 488, 469.5, 3],
            ['kraft-190g', 0.26, 488, 469.36, 3], ['kraft-250g', 0.33, 488, 469.33, 3],
            ['kraft-350g', 0.46, 488, 469.26, 3],
            ['art-200g', 0.2, 488, 469.4, 3], ['art-350g', 0.32, 488, 469.32, 3],
            ['white-custom', 0.2, 488, 469.4, 3], ['white-custom', 0.5, 488, 469.25, 3],
            ['white-custom', 0.8, 487, 469.5, 3],
            ['kraft-custom', 0.2, 488, 469.4, 3], ['kraft-custom', 0.5, 488, 469.25, 3],
            ['kraft-custom', 0.8, 487, 469.5, 3],
            ['art-custom', 0.2, 488, 469.4, 3], ['art-custom', 0.35, 488, 469.35, 3],
            ['art-custom', 0.5, 488, 469.25, 3],
            ['corrugated-n', 0.8, 487, 469.5, 5], ['corrugated-n', 0.9, 487, 469.5, 5],
            ['corrugated-n', 1, 487, 469.5, 5],
            ['corrugated-f', 1, 487, 469.5, 5], ['corrugated-f', 1.1, 487, 469.5, 5],
            ['corrugated-f', 1.2, 487, 469.5, 5],
            ['corrugated-e', 1.1, 487, 469.5, 5], ['corrugated-e', 1.55, 487, 469.5, 5],
            ['corrugated-e', 2, 487, 469.5, 5],
            ['corrugated-b', 2.5, 487, 469.5, 5], ['corrugated-b', 2.75, 487, 469.5, 5],
            ['corrugated-b', 3, 487, 469.5, 5],
            ['corrugated-custom', 0.8, 487, 469.5, 5], ['corrugated-custom', 1.9, 487, 469.5, 5],
            ['corrugated-custom', 3, 487, 469.5, 5],
        ];
        for (const [stock, t, width, height, bleed] of cases) {
            const params = at(stock, t);
            const r = generateDieline(params);
            const label = `${stock}@${t}`;
            expect(validateParams(params), label).toEqual([]);
            expect(r.overallSize.width, label).toBeCloseTo(width, 6);
            expect(r.overallSize.height, label).toBeCloseTo(height, 6);
            expect(flapFields(params).bleed.value, label).toBe(bleed);
            // Bleed wraps the printable blank (glue excluded): right/top/
            // bottom exactly `bleed` past the cut bounds.
            const [minX, minY, maxX, maxY] = pathBounds(r.bleedPath);
            expect(maxX, label).toBeCloseTo(width + bleed, 1);
            expect(minY, label).toBeCloseTo(-bleed, 1);
            expect(maxY, label).toBeCloseTo(height + bleed, 1);
            expect(minX, label).toBeGreaterThan(0);
            expect(minX, label).toBeLessThan(bleed + 6);
            expect(r.panels, label).toHaveLength(13);
            expect(r.creasePaths, label).toHaveLength(14);
            expect(finite(r), label).toBe(true);
        }
    });

    it('DXF sweep 2026-12-28: slot/lid/bottom/dust at every measured caliper', { timeout: 300_000 }, () => {
        // Read off the 29 Pacdora DXFs (fixtures t0.2/t0.27/t0.33/t0.35/
        // t0.8-bleed3/t1.55/t1.9/t2/t2.75 + earlier flute fixtures):
        // [stock, t, overallW, overallH, lidWall, slotW, slotH, bottom]
        const cases: [string, number, number, number, number, number, number, number][] = [
            ['art-200g', 0.2, 488, 469.4, 10.2, 10.8, 44, 19.7],
            ['white-210g', 0.27, 488, 469.37, 10.27, 11.08, 44.35, 19.6],
            ['art-350g', 0.32, 488, 469.32, 10.32, 11.28, 44.6, 19.5],
            ['kraft-250g', 0.33, 488, 469.33, 10.33, 11.32, 44.65, 19.5],
            ['white-250g', 0.35, 488, 469.35, 10.35, 11.4, 44.75, 19.5],
            ['white-350g', 0.5, 488, 469.25, 10.5, 12, 45.5, 19.25],
            ['white-custom', 0.8, 487, 469.5, 10.8, 13.2, 47, 19.2],
            ['corrugated-n', 1, 487, 469.5, 11, 14, 48, 19],
            ['corrugated-f', 1.2, 487, 469.5, 11.2, 14.8, 49, 18.8],
            ['corrugated-e', 1.55, 487, 469.5, 11.55, 16.2, 50.75, 18.45],
            ['corrugated-custom', 1.9, 487, 469.5, 11.9, 17.6, 52.5, 18.1],
            ['corrugated-e', 2, 487, 469.5, 12, 18, 53, 18],
            ['corrugated-b', 2.75, 487, 469.5, 12.75, 21, 56.75, 17.25],
            ['corrugated-b', 3, 487, 469.5, 13, 22, 58, 17],
        ];
        for (const [stock, t, w, h, lid, slotW, slotH, bottom] of cases) {
            const params = at(stock, t);
            const r = generateDieline(params);
            const label = `${stock}@${t}`;
            expect(r.overallSize.width, label).toBeCloseTo(w, 6);
            expect(r.overallSize.height, label).toBeCloseTo(h, 6);
            const fields = flapFields(params);
            expect(fields.roundLockLidWall.value, label).toBeCloseTo(lid, 0); // field display rounds to 0.1
            expect(fields.roundLockSlotWidth.value, label).toBeCloseTo(slotW, 0);
            expect(fields.roundLockSlotHeight.value, label).toBeCloseTo(slotH, 0);
            expect(fields.roundLockBottom.value, label).toBeCloseTo(bottom, 0);
            // Slot hole bbox in the arch flap, centre 65 - 4.5t.
            const hole = r.panels.find((q) => q.id === 'arch-flap')!.holes![0];
            const xs = hole.map((q) => q.x); const ys = hole.map((q) => q.y);
            expect(Math.max(...xs) - Math.min(...xs), label).toBeCloseTo(slotW, 0);
            expect(Math.max(...ys) - Math.min(...ys), label).toBeCloseTo(slotH, 0);
            expect((Math.min(...ys) + Math.max(...ys)) / 2, label).toBeCloseTo(65 - 4.5 * t, 1);
        }
        // Dust crease endpoints (DXF folds): paper t0.2 spine crease
        // 238.6..248.1 at y139.9; t0.8 crease 238.8..246.538 at y141.1.
        const creaseNear = (stock: string, t: number, y: number) =>
            generateDieline(at(stock, t)).creasePaths
                .map((d) => [...d.matchAll(/-?\d+\.?\d*/g)].map((m) => parseFloat(m[0])))
                .filter((n) => Math.abs(n[1] - y) < 0.01 && Math.abs(n[3] - y) < 0.01 && n[0] < 260);
        expect(creaseNear('art-200g', 0.2, 139.9)[0]).toEqual([238.6, 139.9, 248.1, 139.9]);
        const c08 = creaseNear('white-custom', 0.8, 141.1)[0];
        expect(c08[0]).toBeCloseTo(238.8, 3);
        expect(c08[2]).toBeCloseTo(246.538, 3);
    });

    it('greyed stocks stay disabled, enabled stocks selectable', () => {
        const items = new Map(pickerMaterialGroups(fresh).flatMap((g) => g.items).map((i) => [i.value, i]));
        for (const stock of ['kraft-120g', 'corrugated-c', 'corrugated-be', 'corrugated-a',
            'corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa',
            'corrugated-bcb', 'corrugated-bac', 'corrugated-baa', 'corrugated-aca', 'corrugated-aaa']) {
            expect(items.get(stock)?.disabled, stock).toBe(true);
        }
        for (const stock of ['white-210g', 'white-custom', 'kraft-190g', 'kraft-custom',
            'art-200g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-e',
            'corrugated-b', 'corrugated-custom']) {
            expect(items.get(stock), stock).toBeDefined();
            expect(items.get(stock)?.disabled, stock).not.toBe(true);
        }
    });

    it('placement: single sheet, panel letters, no orange turn-in, blue flap labels', () => {
        const r = generateDieline(fresh);
        expect(r.sheetLabels ?? []).toEqual([]);
        expect(r.panels.filter((p) => p.id.includes('turnin-'))).toEqual([]);
        const letters = panelLetters(r.panels);
        expect(letters.size).toBe(r.panels.length);
        expect(new Set(letters.values()).size).toBe(r.panels.length);
        const marks = flapMarks(r, fresh, 'outside', null);
        expect(marks).toHaveLength(11);
        expect(marks.every((m) => m.reference && m.text.includes('mm'))).toBe(true);
    });

    it('dims inside the panels plus large overall dims, paper and corrugated', () => {
        for (const [params, overall] of [[fresh, [488, 469.25]], [at('corrugated-b', 3), [487, 469.5]]] as const) {
            const r = generateDieline(params);
            expect(pickBasicDimensions(r, 'outside', params).map((s) => [s.orientation, s.valueMm, s.placement]))
                .toEqual([['horizontal', 230, 'inside'], ['horizontal', 10, 'inside'], ['vertical', 310, 'inside']]);
            expect(buildOverallDimensionSpecs(r, 'outside').map((s) => [s.orientation, s.valueMm, s.placement]))
                .toEqual([['horizontal', overall[0], 'outside'], ['vertical', overall[1], 'outside']]);
        }
    });

    it('fixture outline details: bottom ears, paper relief slit, dust tips', { timeout: 120_000 }, () => {
        const hasPoint = (r: ReturnType<typeof generateDieline>, ids: string[], x: number, y: number) =>
            r.panels.filter((p) => ids.some((id) => p.id === id || p.id.startsWith(`${id}-dust-`)))
                .some((p) => p.polygon.some((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.y - y) < 0.01));
        const paper = generateDieline(fresh);
        // Bottom wall ears run 0.75 past the tuck crease to the front edge.
        expect(hasPoint(paper, ['bottom-wall'], 478.5, 460)).toBe(true);
        expect(hasPoint(paper, ['bottom-wall'], 248.5, 460)).toBe(true);
        // Paper relief slit straddles the crease: 458.75..459.5.
        expect(paper.panels.find((p) => p.id === 'bottom-wall')!.slits).toEqual([
            { a: { x: 259.5, y: 458.75 }, b: { x: 259.5, y: 459.5 } },
            { a: { x: 467.5, y: 458.75 }, b: { x: 467.5, y: 459.5 } },
        ]);
        // Side dust tip mirrored in W: x = strip left + 2.5 (fixture 481).
        expect(hasPoint(paper, ['side-strip'], 481, 137.5)).toBe(true);
        expect(hasPoint(paper, ['side-strip'], 481, 452.5)).toBe(true);
        const b3 = generateDieline(at('corrugated-b', 3));
        expect(hasPoint(b3, ['bottom-wall'], 478, 462.5)).toBe(true);
        expect(hasPoint(b3, ['side-strip'], 481.5, 139)).toBe(true);
        // N-flute dust shoulder anchor (fixture spline end 6.18, -11.199).
        const n1 = generateDieline(at('corrugated-n', 1));
        expect(hasPoint(n1, ['spine'], 244.18, 129.301)).toBe(true);
        // No stray cut along the dust clip edge past the crease end, nor
        // along the paper wall/tuck shared edge below the crease.
        expect(b3.cutPath).not.toMatch(/(?:M|L)248 144\.25 L246\.25 144\.25|(?:M|L)246\.25 144\.25 L248 144\.25/);
        expect(paper.cutPath).not.toMatch(/(?:M|L)259\.5 459\.5 L467\.5 459\.5|(?:M|L)467\.5 459\.5 L259\.5 459\.5/);
    });

    it('L/W/H range sweep stays finite with stable counts; flap defaults never self-clamp', { timeout: 300_000 }, () => {
        const sizes: [number, number, number][] = [
            ...[60, 97, 150, 230, 317, 400].map((L) => [L, 10, 310] as [number, number, number]),
            ...[5, 7, 23, 40, 61].map((W) => [230, W, 310] as [number, number, number]),
            ...[60, 111, 200, 433, 600].map((D) => [230, 10, D] as [number, number, number]),
            [97, 7, 111], [317, 23, 433], [61, 61, 61], [400, 5, 60],
        ];
        for (const [L, W, D] of sizes) {
            const params = { ...fresh, length: L, width: W, depth: D };
            const r = generateDieline(params);
            const label = `${L}x${W}x${D}`;
            expect(validateParams(params), label).toEqual([]);
            expect(finite(r), label).toBe(true);
            expect(r.panels, label).toHaveLength(13);
            expect(r.creasePaths, label).toHaveLength(14);
            const fields = flapFields(params);
            for (const [key, f] of Object.entries(fields)) {
                expect(f.min, `${label} ${key}`).toBeLessThanOrEqual(f.value);
                expect(f.max, `${label} ${key}`).toBeGreaterThanOrEqual(f.value);
            }
        }
        // Pacdora's drawings of 2026-12-30: the arch goes by the height (a sixth straight, a quarter round), it does not stay
        // 52 + 77.5 on a shallow box as this test used to say.
        const shallow = { ...fresh, depth: 60 };
        expect(flapFields(shallow).roundLockArch.value).toBe(10);
        expect(flapFields(shallow).roundLockRise.value).toBe(15);
        expect(generateDieline(shallow).overallSize.height).toBeCloseTo(15 + 10 + 10.5 + 60 + 19.25, 6);
        // The slot goes by the neck, a tenth of the length up to 10 mm: 6 + 4 x the board. 60 mm of length
        // takes 1 mm at most, so 3 mm is drawn at that (drawnBoard.ts), and 3 mm itself at 161.
        const narrow = at('corrugated-b', 3);
        expect(flapFields({ ...narrow, length: 60 }).roundLockSlotWidth.value).toBe(10);
        expect(flapFields({ ...narrow, length: 161 }).roundLockSlotWidth.value).toBe(22);
    });

    it('3D open/mid/close finite, closed envelope exact, arch concealed', { timeout: 180_000 }, () => {
        for (const [params, t, depth] of [[fresh, 0.5, 10.5], [at('corrugated-b', 3), 3, 13],
            [at('corrugated-n', 0.8), 0.8, 10.8]] as const) {
            const r = generateDieline(params);
            for (const progress of [0, 0.5, 1]) {
                const piece = buildAssembly('tuck-round-lock', r, progress, t)[0];
                const box = foldedBounds(r.panels, progress, piece.orientation);
                expect([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
                    .every(Number.isFinite), `t=${t} p=${progress}`).toBe(true);
            }
            const piece = buildAssembly('tuck-round-lock', r, 1, t)[0];
            const box = foldedBounds(r.panels, 1, piece.orientation);
            const size = box.max.clone().sub(box.min);
            expect(size.x, `t=${t}`).toBeCloseTo(230, 0);
            expect(size.y, `t=${t}`).toBeCloseTo(310, 0);
            expect(size.z, `t=${t}`).toBeCloseTo(depth, 0);
            // Live 2026-12-25: plain front to camera, arch concealed behind.
            const tree = buildFoldTree(r.panels);
            const mats = panelMatrices(tree, 1);
            const centreZ = (id: string) => {
                const panel = r.panels.find((p) => p.id === id)!;
                const cx = panel.polygon.reduce((s, q) => s + q.x, 0) / panel.polygon.length;
                const cy = panel.polygon.reduce((s, q) => s + q.y, 0) / panel.polygon.length;
                return toWorld({ x: cx, y: cy }).applyMatrix4(mats.get(id)!)
                    .applyQuaternion(piece.orientation).z;
            };
            expect(centreZ('front')).toBeGreaterThan(centreZ('back'));
            expect(centreZ('back')).toBeGreaterThan(centreZ('arch-flap'));
        }
    });
});
