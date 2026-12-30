import { writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import products from '@/fixtures/dielines/catalogue-added-20261221.json';
import type { BoxParams } from '@/types/design';
import { compareRigidSheets } from './rigidPresetOverlayChecks';
import { catalogueMeasurement } from './catalogueMeasurements';
import { flapGroups, generateDieline, magnetic361011SizeModes, magneticSizes, newBoxParams, validateParams, withBoard } from './index';
import measured from './reference/rigid-361011-editor.json';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { svgPathToPolylines } from './svgPath';

const slug = 'rigid-magnetic';
const seed = products[slug] as BoxParams;
const selected = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const cores: Record<string, unknown> = {};
const input = [224, 164, 72];

it('uses the 361011 measurements only for the captured Manufacture sizes', () => {
    expect(selected.rigidCoreProfile).toBe(361011);
    // Flip Top Magnetic Box (same Pacdora 361011) opens on the same profile.
    expect(catalogueMeasurement(seed, 'flip-top-magnetic-gift-box')!.params.rigidCoreProfile).toBe(361011);
    // Its catalogue default is the Pacdora default Manufacture 184 x 104 x 42.15 mm
    // at 2 mm board, stored as inside 180 x 100 x 40.15 (inner 180 x 100 x 40).
    const flipSeed: BoxParams = {
        style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
        unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18, magnet: true },
    };
    const flip = catalogueMeasurement(flipSeed, 'flip-top-magnetic-gift-box')!;
    expect(flip.params.rigidCoreProfile).toBe(361011);
    expect(flip.material).toBe('wrap-paper');
    const flipBase = magneticSizes(newBoxParams(flip.params)).base;
    expect([flipBase.length, flipBase.width, flipBase.height]).toEqual([184, 104, 42.15]);
    // Pacdora 361011 at Manufacture 184 x 104 x 42.15, custom thickness
    // 0.5-4 mm: recorded at 2 mm, inner 180 x 100 x 40 and outer
    // 190.3 x 109.3 x 47.6. The 0.5 / 4 mm rows below (inner
    // 183 x 103 x 41.5 / 176 x 96 x 38, outer 190.3 x 106.3 x 44.6 /
    // 192.3 x 113.3 x 51.6) are live Pacdora Info readings at the
    // default Manufacture size. The local cover die at these endpoints
    // remains unverified against an exported six-piece file.
    // Stored depth is Pacdora inner depth + 0.15 (manufacture = stored + board),
    // and the cover board is outer - 0.3 / + 0.2 / + 0.05 (length / top / back),
    // as in the 184 mm editor fixture; both offsets are constant in thickness.
    const flipParams = newBoxParams(flip.params);
    for (const [t, inner, cover] of [
        [0.5, [183, 103, 41.65], { length: 190, flap: 43.15, top: 106.5, back: 44.65 }],
        [2, [180, 100, 40.15], { length: 190, flap: 44.65, top: 109.5, back: 47.65 }],
        [4, [176, 96, 38.15], { length: 190, flap: 46.65, top: 113.5, back: 51.65 }],
    ] as const) {
        const atT = { ...flipParams, ...withBoard(flipParams, t, 'manufacture') };
        expect([atT.length, atT.width, atT.depth]).toEqual(inner);
        const sizes = magneticSizes(atT);
        expect([sizes.base.length, sizes.base.width, sizes.base.height]).toEqual([184, 104, 42.15]);
        expect(sizes.cover.length).toBeCloseTo(cover.length, 8);
        expect(sizes.cover.flap).toBeCloseTo(cover.flap, 8);
        expect(sizes.cover.top).toBeCloseTo(cover.top, 8);
        expect(sizes.cover.back).toBeCloseTo(cover.back, 8);
        expect(sizes.measured361011).toBeUndefined();
    }
    expect(generateDieline(seed).partPaths).toBeUndefined();
    // A size or thickness change keeps the 361011 profile die (no captured
    // partPaths, but not the legacy frozen-at-2 mm geometry either).
    for (const patch of [
        { length: selected.length + 1 }, { width: selected.width + 1 }, { depth: selected.depth + 1 },
        withBoard(selected, 3, 'inside'), withBoard(selected, 1.75, 'manufacture'),
    ]) {
        const params = { ...selected, ...patch };
        const result = generateDieline(params);
        expect(result.partPaths).toBeUndefined();
        expect(magneticSizes(params).profile361011).toBe(true);
        expect(result.cutPath).not.toBe(generateDieline({ ...params, rigidCoreProfile: undefined }).cutPath);
    }
    // Flap edits are not part of this box (no flap tab in the editor); a
    // params object carrying them falls back to the legacy geometry.
    const flapParams = { ...selected, flapSizes: { bleed: 4 } };
    expect(generateDieline(flapParams).partPaths).toBeUndefined();
    expect(magneticSizes(flapParams).profile361011).toBeUndefined();
    expect(generateDieline(flapParams).cutPath)
        .toBe(generateDieline({ ...flapParams, rigidCoreProfile: undefined }).cutPath);
});

it('361011 size modes: Pacdora inner/outer at 0.5, 2 and 4 mm, and there are no flap details', () => {
    const flipSeed: BoxParams = {
        style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
        unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18, magnet: true },
    };
    const flipParams = newBoxParams(catalogueMeasurement(flipSeed, 'flip-top-magnetic-gift-box')!.params);
    // Pacdora 361011 has no flap settings (the editor hides the Flap Details
    // tab for rigid-magnetic); the die's flap is fixed by the profile.
    expect(flapGroups(flipParams)).toEqual([]);
    for (const t of [3, 3.1, 3.5, 3.9]) {
        const modes = magnetic361011SizeModes({ ...flipParams, ...withBoard(flipParams, t, 'manufacture') });
        expect(modes.outer.length).toBeCloseTo(Math.max(190.3, 190.3 + 2 * (t - 3)), 6);
    }
    for (const [t, inner, outer] of [
        [0.5, [183, 103, 41.5], [190.3, 106.3, 44.6]],
        [2, [180, 100, 40], [190.3, 109.3, 47.6]],
        [4, [176, 96, 38], [192.3, 113.3, 51.6]],
    ] as const) {
        const atT = { ...flipParams, ...withBoard(flipParams, t, 'manufacture') };
        const modes = magnetic361011SizeModes(atT);
        const round2 = (v: number) => Math.round(v * 100) / 100;
        // Manufacture is held at the Pacdora default whatever the board.
        expect([modes.manufacture.length, modes.manufacture.width, modes.manufacture.depth].map(round2))
            .toEqual([184, 104, 42.15]);
        expect([modes.inner.length, modes.inner.width, modes.inner.depth].map(round2)).toEqual([...inner]);
        expect([modes.outer.length, modes.outer.width, modes.outer.depth].map(round2)).toEqual([...outer]);
    }
});

it('361011 custom size: thickness still changes the die, range is 0.5-4 mm', () => {
    const flipSeed: BoxParams = {
        style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
        unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18, magnet: true },
    };
    const flipParams = newBoxParams(catalogueMeasurement(flipSeed, 'flip-top-magnetic-gift-box')!.params);
    // Manufacture 200 x 120 x 50 mm at 2 mm board (stored inside 196 x 116 x 48).
    const custom = { ...flipParams, length: 196, width: 116, depth: 48 };
    const boundsOf = (result: ReturnType<typeof generateDieline>, part: string) => {
        const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    };
    const results = [0.5, 2, 4].map((t) => {
        const params = { ...custom, ...withBoard(custom, t, 'manufacture') };
        const sizes = magneticSizes(params);
        // Manufacture size is held; inner shrinks and the cover grows with board.
        expect([sizes.base.length, sizes.base.width, sizes.base.height]).toEqual([200, 120, 50]);
        expect(sizes.cover).toEqual({
            length: 206, flap: 50 + t + 0.5, top: 120 + 2 * t + 1.5, back: 50 + 2 * t + 1.5,
        });
        expect(validateParams(params)).toEqual([]);
        return generateDieline(params);
    });
    for (const result of results) {
        expect(result.parts).toEqual(['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']);
        expect(boundsOf(result, 'base-board')).toEqual([300, 220]);
    }
    expect(results.map((r) => boundsOf(r, 'liner'))).toEqual([[198, 118], [195, 115], [191, 111]]);
    expect(boundsOf(results[0], 'lid-board')[1]).toBeLessThan(boundsOf(results[1], 'lid-board')[1]);
    expect(boundsOf(results[1], 'lid-board')[1]).toBeLessThan(boundsOf(results[2], 'lid-board')[1]);
    expect(results[0].creasePaths.join()).not.toBe(results[2].creasePaths.join());
    expect(results[0].cutPath).not.toBe(results[2].cutPath);
    // Outside Pacdora's 0.5-4 mm custom thickness the box must error, and a
    // shallow depth must not fail on the internal 30 mm profile turn-in.
    for (const t of [0.4, 4.1]) {
        const params = { ...custom, ...withBoard(custom, t, 'manufacture') };
        expect(validateParams(params)).toContain('Chipboard must be between 0.5 and 4 mm for this box.');
    }
    expect(validateParams({ ...custom, depth: 23 })).toEqual([]);
});

it('361011 thickness changes the 184 mm dieline, six pieces throughout', () => {
    const flipSeed: BoxParams = {
        style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
        unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18, magnet: true },
    };
    const flipParams = newBoxParams(catalogueMeasurement(flipSeed, 'flip-top-magnetic-gift-box')!.params);
    const boundsOf = (result: ReturnType<typeof generateDieline>, part: string) => {
        const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    };
    const results = [0.5, 2, 4].map((t) => generateDieline({ ...flipParams, ...withBoard(flipParams, t, 'manufacture') }));
    for (const result of results) {
        expect(result.parts).toEqual(['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']);
        // Pacdora's six piece names as shown on the 361011 page
        // (live check 2026-12-25).
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of interior box', 'Outside - Wrapping paper of interior box', 'Inside - Wrapping paper of interior box',
            'Hard board paper of cover box', 'Outside - Wrapping paper of cover box', 'Inside - Wrapping paper of cover box',
        ]);
        // Tray board and base wrap outlines are fixed by the Manufacture size.
        expect(boundsOf(result, 'base-board')[0]).toBeCloseTo(268.3, 6);
        expect(boundsOf(result, 'base-board')[1]).toBeCloseTo(188.3, 6);
        // Recorded 361011 fixture tray wrap: 364.3 x 284.3 (wall H + 0.25).
        expect(boundsOf(result, 'base')[0]).toBeCloseTo(364.3, 6);
        expect(boundsOf(result, 'base')[1]).toBeCloseTo(284.3, 6);
        expect(result.chipboard).toHaveLength(2);
    }
    // Cover board, lid wrap, lid liner and liner all resize with thickness;
    // tray board and tray wrap outlines stay fixed by the Manufacture size
    // (their creases move, below). Exact bounds for all six pieces at
    // 0.5 / 2 / 4 mm board; the 2 mm row is the recorded 184 mm fixture
    // (268.3 x 188.3, 364.3 x 284.3, 179 x 99, 190 x 311.3, 254.6 x 375.9,
    // 174.6 x 176.45), the other rows follow the same recorded formulas as
    // the 224 mm cores (cover flap/top/back, wrap turn edge, liner inset).
    const round2 = (v: number) => Math.round(v * 100) / 100;
    expect(results.map((r) => r.parts!.map((part) => boundsOf(r, part).map(round2)))).toEqual([
        [[268.3, 188.3], [364.3, 284.3], [182, 102], [190, 300.8], [251.6, 362.4], [174.6, 171.95]],
        [[268.3, 188.3], [364.3, 284.3], [179, 99], [190, 311.3], [254.6, 375.9], [174.6, 176.45]],
        [[268.3, 188.3], [364.3, 284.3], [175, 95], [190, 325.3], [258.6, 393.9], [174.6, 182.45]],
    ]);
    expect(results.map((r) => r.chipboard!.map((c) => [c.width, c.height]))).toEqual([
        [[268.3, 188.3], [190, 300.8]],
        [[268.3, 188.3], [190, 311.3]],
        [[268.3, 188.3], [190, 325.3]],
    ]);
    // Tray-wrap corner geometry from the recorded sheets: corner-flap
    // diagonal offset max(2.5, board) (87.15,197 in the 184 mm fixture at
    // 2 mm, not 87.25,196.9 from the turn edge), wedge tip one board from
    // the corner, side turn-in inset notch + radius. Points are relative
    // to the tray wrap's own origin, as in the fixture.
    const rel = (result: ReturnType<typeof generateDieline>, id: string) => {
        const base = result.panels.filter((p) => p.part === 'base');
        const minX = Math.min(...base.flatMap((p) => p.polygon.map((q) => q.x)));
        const minY = Math.min(...base.flatMap((p) => p.polygon.map((q) => q.y)));
        const panel = result.panels.find((p) => p.id === id)!;
        return panel.polygon.map((q) => [round2(q.x - minX), round2(q.y - minY)]);
    };
    expect(rel(results[1], 'drawer-flap-top-left')).toEqual([
        [89.65, 194.5], [87.15, 197], [69.8, 197], [69.8, 236.9], [89.8, 236.9], [89.8, 194.5],
    ]);
    expect(rel(results[1], 'drawer-flap-top-left-wedge')).toEqual([
        [69.8, 236.9], [89.8, 236.9], [89.8, 237.4], [87.8, 238.9],
    ]);
    // Side turn-in crease inset: 0.5 / 2 / 5.5 mm at 0.5 / 2 / 4 mm board.
    expect(results.map((r) => {
        const base = r.panels.filter((p) => p.part === 'base');
        const minY = Math.min(...base.flatMap((p) => p.polygon.map((q) => q.y)));
        return round2(r.panels.find((p) => p.id === 'drawer-left-tab')!.hinge!.a.y - minY);
    })).toEqual([90.3, 91.8, 95.3]);
    // Creases move too (base wrap turn edge / turn-in), not just outlines.
    expect(results[0].creasePaths.join()).not.toBe(results[1].creasePaths.join());
    expect(results[1].creasePaths.join()).not.toBe(results[2].creasePaths.join());
    expect(results[0].cutPath).not.toBe(results[2].cutPath);
});

it('361011 sheet, cut/crease and export labels at 0.5, 2 and 4 mm', () => {
    const flipSeed: BoxParams = {
        style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
        unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 18, magnet: true },
    };
    const flipParams = newBoxParams(catalogueMeasurement(flipSeed, 'flip-top-magnetic-gift-box')!.params);
    const pathLength = (paths: string[]) => paths.flatMap((path) => svgPathToPolylines(path)).reduce((sum, line) => {
        let d = 0;
        const n = line.closed ? line.pts.length : line.pts.length - 1;
        for (let i = 0; i < n; i++) {
            const a = line.pts[i];
            const b = line.pts[(i + 1) % line.pts.length];
            d += Math.hypot(b.x - a.x, b.y - a.y);
        }
        return sum + d;
    }, 0);
    // Combined six-piece sheet (local layout, gaps 86 x 56 mm): the liner
    // column shrinks and the cover row grows as the board thickens, so the
    // sheet narrows and lengthens. Cut/crease totals follow the same die.
    for (const [t, sheet, cut, crease] of [
        [0.5, [986.6, 702.7], 6478.41, 6755.6],
        // 81 scores across the six original 184 × 104 × 42.15 part drawings.
        [2, [983.6, 716.2], 6523.11, 6791.59],
        [4, [979.6, 734.2], 6578.27, 6814.6],
    ] as const) {
        const params = { ...flipParams, ...withBoard(flipParams, t, 'manufacture') };
        const result = generateDieline(params);
        expect([result.overallSize.width, result.overallSize.height]).toEqual([...sheet]);
        expect(pathLength([result.cutPath])).toBeCloseTo(cut, 2);
        expect(pathLength(result.creasePaths)).toBeCloseTo(crease, 2);
        if (t === 2) {
            expect(result.creasePaths).toHaveLength(81);
            expect(result.partPaths?.['base-board'].creasePaths).toContain('M42.15 42.15 L226.15 42.15');
            expect(result.partPaths?.['lid-liner'].creasePaths).toContain('M0 148.85 L0.01 148.85');
            expect(result.partPaths?.base.creasePaths).toHaveLength(29);
            expect(result.partPaths?.lid.creasePaths).toHaveLength(39);
        }
        // The invented combined-sheet overall size is hidden in the SVG
        // even without overallDimensions:false, with or without params
        // (same guard as DXF/PDF); the Manufacture label stays. The DXF
        // keeps BLEED and the per-piece labels.
        const svg = dielineToSvg(result, { params });
        expect(svg).toContain(`Manufacture L 184 \u00d7 W 104 \u00d7 H 42.15 mm \u00b7 T ${t} mm`);
        expect(svg).not.toContain(`>${sheet[0]} mm<`);
        expect(svg).not.toContain(`>${sheet[1]} mm<`);
        const svgNoParams = dielineToSvg(result);
        expect(svgNoParams).not.toContain(`>${sheet[0]} mm<`);
        expect(svgNoParams).not.toContain(`>${sheet[1]} mm<`);
        const dxf = dielineToDxf(result, params);
        expect(dxf).toContain('\nBLEED\n');
        expect(dxf).not.toContain(`\n${sheet[0]} mm\n`);
        expect(dxf).not.toContain(`\n${sheet[1]} mm\n`);
    }
});

for (const [core, sheets] of Object.entries(measured)) {
    it('361011 per-piece overlays at ' + core + ' mm', { timeout: 60000 }, () => {
        const params = { ...selected, ...withBoard(selected, Number(core), 'manufacture') };
        const size = magneticSizes(params).base;
        expect([size.length, size.width, size.height]).toEqual(input);
        cores[core] = compareRigidSheets(params, sheets);
    });
}

afterAll(() => {
    if (!process.env.CORE_REPORT || Object.keys(cores).length !== 4) return;
    const report = {
        template: '361011', slug, mode: 'Manufacture', input, bleed: 3,
        source: 'editor-svg', test: 'rigidMagnetic361011.test.ts', cores,
    };
    writeFileSync(process.env.CORE_REPORT + '/core361011.json', JSON.stringify(report, null, 2) + '\n');
});
