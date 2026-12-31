import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import point from '@/fixtures/dielines/gusseted-polygonal-tube-181230-default.json';
import held from '@/fixtures/dielines/gusseted-polygonal-tube-181230-held-details.json';
import printEdges from '@/fixtures/dielines/print-edges/gusseted-polygonal-tube-box-with-integrated-lid-181230.json';
import sweep from '@/fixtures/dielines/sweeps/gusseted-polygonal-tube-box-with-integrated-lid-181230.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, FlapKey, Pt } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { fitStockToSize, thicknessRange, withMaterialBoard } from '../three/materials';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { ourPiece } from './pacdoraReading';
import { generateGussetedPolygonTube, pleatFold } from './styles/gusseted-polygon-tube';
import { gussetedPolygonTubeDrawing, gussetedPolygonTubeRules, polygonTubeDustMax, triangleFloor, triangleFloorPointed } from './styles/gussetedPolygonTubeDrawing';
import { gussetedPolygonTubeBoard, gussetedPolygonTubeOwnFlaps } from './styles/gussetedPolygonTube181230Profile';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 181230, read on its editor page (docs/pacdora-reverse-engineering/gusseted-polygon-tube-181230.md). */
const box = ([length, width, depth, thickness]: number[], more: object = {}) =>
    ({ unit: 'mm', style: 'gusseted-polygon-tube', construction: 'folding', length, width, depth, thickness, ...more }) as unknown as BoxParams;
const total = (lines: Pt[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);

function edgeOf(d: string) {
    const rings = svgPathToPolylines(d, { precise: true }).map(({ pts }) => pts), all = rings.flat();
    let length = 0, area = 0;
    for (const points of rings) points.forEach((p, i) => {
        const q = points[(i + 1) % points.length];
        length += Math.hypot(q.x - p.x, q.y - p.y);
        area += (p.x * q.y - p.y * q.x) / 2;
    });
    const [x, y] = [all.map((p) => p.x), all.map((p) => p.y)];
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y), length, Math.abs(area)];
}
function sameEdge(d: string, theirs: number[]) {
    const ours = edgeOf(d);
    theirs.slice(0, 4).forEach((v, i) => expect(Math.abs(ours[i] - v), `side ${i}: ${ours[i]} for ${v}`).toBeLessThanOrEqual(0.02));
    expect(Math.abs(ours[4] - theirs[4]), `length ${ours[4]} for ${theirs[4]}`).toBeLessThanOrEqual(0.05);
    expect(Math.abs(ours[5] - theirs[5]), `area ${ours[5]} for ${theirs[5]}`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
}

describe('181230: its default, point by point', () => {
    const sheet = generateGussetedPolygonTube(box([60, 60, 200, 0.5], { measuredEditorStock: 'white-350g' }));
    const loops = (d: string) => svgPathToPolylines(d, { precise: true }).map(({ pts }) => pts);
    const away = (p: Pt, a: Pt, b: Pt) => {
        const dx = b.x - a.x, dy = b.y - a.y, u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
    };
    it.each([['cut', loops(sheet.cutPath), point.cut, 0.002, 0], ['print edge', loops(sheet.bleedPath), point.bleed, 0.01, 1]] as const)('the %s has the same corners', (_name, runs, read, within, unread) => {
        const ends = read.map(([x, y]) => ({ x, y })), off = ends.filter((p) => Math.min(...runs.flatMap((run) => run.map((a, i) => away(p, a, run[(i + 1) % run.length])))) > within);
        expect(off).toEqual([]);
        // And no corner of ours that theirs has not, but for the one the reading of the print edge left out (see the fixture).
        const more = runs.flat().filter((p) => Math.min(...ends.map((a, i) => away(p, a, ends[(i + 1) % ends.length]))) > within);
        expect(new Set(more.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)).size).toBe(unread);
    });
    it('has the same creases, each on a line of the other', () => {
        const ours = loops(sheet.creasePaths.join(' ')).map(([a, b]) => [a, b]), theirs = point.creases.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]);
        const off = (lines: Pt[][], on: Pt[][]) => lines.filter(([a, b]) => !on.some(([c, d]) => away(a, c, d) < 0.01 && away(b, c, d) < 0.01));
        expect(off(theirs, ours)).toEqual([]);
        expect(off(ours, theirs)).toEqual([]);
    });
});

describe('181230 at its own flap sizes', () => {
    const rows = sweep.sets.flatMap((set) => set.rows.map((row) => ({ stock: set.stock, row })));
    it.each(rows.map((r) => [`${r.row.input.join(' x ')} on ${r.stock}`, r] as const))('%s', (_name, { stock, row }) => {
        const ours = ourPiece(generateGussetedPolygonTube(box(row.input, { measuredEditorStock: stock })));
        const [w, h, , crease] = row.pieces[0];
        expect(Math.abs(ours.size[0] - w)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - h)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(2 * total(ours.cut) - row.pageCut)).toBeLessThanOrEqual(0.05);
        expect(Math.abs(total(ours.crease) - crease)).toBeLessThanOrEqual(0.05);
    });
    it.each(printEdges.sets.flatMap((set) => set.rows.map((row) => [`print edge ${row.input.join(' x ')} on ${set.stock}`, set.stock, row] as const)))('%s', (_name, stock, row) => {
        sameEdge(generateGussetedPolygonTube(box(row.input, { measuredEditorStock: stock })).bleedPath, row.bleed[0]!);
    });
});

/**
 * The three-sided floor ends in a corner of just 60 degrees, exactly where Pacdora changes from a pointed print edge to one cut
 * off square: the last digit of its own sums decides (1e-16; 60 long with a 16 mm glue flap is square, with 9.42 mm pointed).
 * `tip` marks the rows read with the point. Ours does the page's sums in the page's order.
 */
const pointed = (row: (typeof sweep.detailRows)[number]) => 'tip' in row;

describe('181230 with sizes typed in the Details tab', () => {
    const all = [...sweep.detailRows.map((row) => ({ stock: 'white-350g', ...row })), ...sweep.threeSides];
    it.each(all.map((row) => [`${row.input.join(' x ')} on ${row.stock} ${JSON.stringify(row.details)}`, row] as const))('%s', (_name, row) => {
        // The page shows 0.01 mm: a glue flap at its limit is a hair longer than its number says.
        const params = box(row.input, { flapSizes: row.details, measuredEditorStock: row.stock });
        const result = generateGussetedPolygonTube(params), ours = ourPiece(result);
        expect(Math.abs(ours.size[0] - row.size[0])).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - row.size[1])).toBeLessThanOrEqual(0.02);
        expect(Math.abs(total(ours.crease) - row.crease)).toBeLessThanOrEqual(0.05);
        const { run } = gussetedPolygonTubeDrawing(gussetedPolygonTubeOwnFlaps(params), gussetedPolygonTubeBoard(row.input[3], row.stock));
        // The page goes along an edge that two pieces share once for each, and twice round the whole; once where the glue flaps are one.
        const times = row.details.glueAngle === 0 && row.details.lidGlueAngle === 0 ? 1 : 2;
        expect(Math.abs(times * total(run.map((p, i) => [p, run[(i + 1) % run.length]])) - row.pageCut)).toBeLessThanOrEqual(0.06);
        sameEdge(result.bleedPath, row.bleed);
    });

    it('ends the print edge under a three-sided floor in a point where Pacdora does, and square where it does not', () => {
        const three = sweep.detailRows.filter((row) => row.details.polygonSides === 3), board = gussetedPolygonTubeBoard(0.5, 'white-350g');
        expect([three.length, three.filter(pointed).length]).toEqual([20, 16]);
        for (const row of three) expect(triangleFloorPointed(gussetedPolygonTubeOwnFlaps(box(row.input, { flapSizes: row.details })), board), JSON.stringify(row.input) + JSON.stringify(row.details)).toBe(pointed(row));
    });

    // None of these was used to find the page's sums (the last wall is 1 mm short from 0.6 mm and on flute).
    it('does so on thicker board, at other heights and at lengths with a decimal', () => {
        expect([sweep.threeSides.length, sweep.threeSides.filter((row) => 'tip' in row).length]).toEqual([20, 14]);
        for (const row of sweep.threeSides) {
            const flaps = gussetedPolygonTubeOwnFlaps(box(row.input, { flapSizes: row.details, measuredEditorStock: row.stock }));
            expect(triangleFloorPointed(flaps, gussetedPolygonTubeBoard(row.input[3], row.stock)), `${row.stock} ${row.input} ${row.details.glue}`).toBe('tip' in row);
        }
    });

    // Pacdora's own test of a corner, on its own points: with those it explains every tip read.
    it.each(sweep.tips.map((tip) => [tip.length, tip] as const))('length %s: the page’s own corner tells its tip', (_length, { corner: [[ax, ay], [bx, by], [cx, cy]], pointed: point }) => {
        const way = (dx: number, dy: number) => { const f = 1 / Math.sqrt(dx * dx + dy * dy); return [dx * f, dy * f]; };
        const [u, v] = [way(bx - ax, by - ay), way(cx - bx, cy - by)];
        expect(1 + (u[0] * v[0] + u[1] * v[1]) >= 0.5).toBe(point);
    });

    // Equal to the last digit, not nearly: the tip hangs on it.
    it.each(sweep.tips.map((tip) => [tip.length, tip.corner] as const))('length %s: the floor’s corners are the page’s own numbers', (length, corner) => {
        const { details } = sweep.detailRows.filter((row) => row.input[0] === length && row.details.polygonSides === 3 && row.details.glue === 9.42).at(-1)!;
        const flaps = gussetedPolygonTubeOwnFlaps(box([length, length, 200, 0.5], { flapSizes: details }));
        expect(triangleFloor(flaps, gussetedPolygonTubeBoard(0.5, 'white-350g')).map(({ x, y }) => [x, y])).toEqual(corner);
    });

    it('takes no more than Pacdora does', () => {
        for (const [sides, most] of [[3, 13], [4, 23], [5, 33], [6, 41], [7, 49], [8, 57], [9, 65]]) expect(polygonTubeDustMax(60, sides), `${sides} sides`).toBe(most);
        const typed = gussetedPolygonTubeOwnFlaps(box([60, 60, 200, 0.5], { flapSizes: { polygonSides: 12, dust: 1, glue: 999, glueAngle: 99, lidGlueAngle: 0.5, bleed: 99 } }));
        expect(typed).toMatchObject({ sides: 9, dust: 10, glueAngle: 45, lidGlueAngle: 0.5, bleed: 10 });
        expect(gussetedPolygonTubeOwnFlaps(box([60, 60, 200, 0.5], { flapSizes: { glue: 999 } })).glue).toBeCloseTo(85.69, 2);
    });
});

describe('181230 in the editor, step by step as on the page', () => {
    const store = useEditorStore.getState, now = () => (store().design.source as { params: BoxParams }).params;
    const BOARD: Record<string, number> = { 'white-350g': 0.5, 'corrugated-n': 1, 'corrugated-f': 1 };
    // Once a size other than the bleed is typed the others stay as they are shown then; a bleed typed alone holds nothing.
    it.each(held.sittings.map((steps, i) => [`sitting ${i + 1}`, steps] as const))('%s', (_name, steps) => {
        store().loadDesign({ ...store().design, material: 'white-350g', source: { kind: 'parametric', params: box([60, 60, 200, 0.5]) } });
        let stock = 'white-350g';
        for (const [i, step] of steps.entries()) {
            const [key, value] = Object.entries(step.do)[0] as [string, number | string], at = `step ${i + 1}, ${key} ${value}`;
            if (key === 'stock') store().setMaterial((stock = value as string) as Design['material'], BOARD[value]);
            else if (key === 'length') store().updateParams({ length: value as number, width: value as number });
            else if (key === 'depth') store().updateParams({ depth: value as number });
            else store().setFlapSize(key as FlapKey, value as number);
            stock = ('stock' in step && step.stock) || stock;
            expect(store().design.material, at).toBe(stock);
            const params = { ...now(), measuredEditorStock: stock }, result = generateGussetedPolygonTube(params), { size, crease } = ourPiece(result);
            const flaps = gussetedPolygonTubeOwnFlaps(params), { run } = gussetedPolygonTubeDrawing(flaps, gussetedPolygonTubeBoard(params.thickness, stock));
            if ('details' in step) expect([flaps.glue, flaps.dust, flaps.glueAngle, flaps.lidGlueAngle], at).toEqual(step.details);
            const ours = [...size, 2 * total(run.map((p, k) => [p, run[(k + 1) % run.length]])), total(crease)];
            step.sheet.forEach((v, k) => expect(Math.abs(ours[k] - v), `${at}: ${ours[k]} for ${v}`).toBeLessThanOrEqual([0.02, 0.02, 0.05, 0.05][k]));
            sameEdge(result.bleedPath, step.bleed);
        }
    });
});

describe('181230 folded', () => {
    const at = (result: ReturnType<typeof generateGussetedPolygonTube>, progress: number) => {
        const matrices = panelMatrices(buildFoldTree(result.panels), progress);
        return (id: string, p: Pt) => toWorld(p).applyMatrix4(matrices.get(id)!) as Vector3;
    };
    it.each([[60, 200, 5], [60, 200, 3], [60, 200, 6], [60, 200, 9], [200, 300, 5], [15, 25, 5]])('L %s H %s with %s sides: pleats stay whole, the lid closes on its middle', (L, H, sides) => {
        const result = generateGussetedPolygonTube(box([L, L, H, 0.5], { flapSizes: { polygonSides: sides } }));
        const { faces } = gussetedPolygonTubeDrawing({ ...gussetedPolygonTubeRules(L, H, gussetedPolygonTubeBoard(0.5), sides) }, gussetedPolygonTubeBoard(0.5));
        const near = L * 0.02;
        for (let i = 0; i <= 50; i++) {
            const place = at(result, i / 50);
            for (let k = 1; k < sides; k++) {
                const outer = faces.gussets[k][1];
                // Shut, the pleat's two layers are held a degree apart.
                expect(place(`lid-${k}-pleat`, outer).distanceTo(place(`gusset-${k + 1}`, outer)), `pleat ${k} at ${i / 50}`).toBeLessThan(near);
            }
        }
        const shut = at(result, 1), middle = shut('lid-1', faces.gussets[0][2]);
        for (let k = 2; k <= sides; k++) expect(shut(`lid-${k}`, faces.gussets[k - 1][2]).distanceTo(middle)).toBeLessThan(1);
    });

    it('stands its pleats straight up between the closed faces', () => {
        for (const sides of [3, 4, 5, 6, 9]) {
            const { upper, lower } = pleatFold(Math.PI / sides, 89.9999);
            expect(upper).toBeCloseTo(-90, 1);
            expect(lower).toBeCloseTo(-90, 1);
            expect(pleatFold(Math.PI / sides, 0).upper).toBeCloseTo(0, 3);
        }
    });

    it.each([['corrugated-n', 1], ['corrugated-f', 1], ['corrugated-custom', 1], ['white-custom', 0.5], ['kraft-custom', 0.5], ['art-custom', 0.2]])('opens %s at %s mm, whatever board it was on', (stock, mm) => {
        for (const from of [0.2, 0.5, 1]) for (const size of [15, 60, 2000]) {
            const picked = withMaterialBoard(box([size, size, 200, from]), stock), range = thicknessRange(picked, stock)!;
            expect(picked.thickness).toBe(mm);
            expect(mm >= range.min && mm <= range.max).toBe(true);
        }
    });

    // On the page: F-flute at 68, then 60 typed; custom white at 60, then 68 typed; N-flute and 350 g white stayed through every size.
    it.each([['corrugated-f', 1, 60, 'corrugated-n', 1], ['white-custom', 0.5, 68, 'art-200g', 0.2], ['corrugated-n', 1, 2000, 'corrugated-n', 1], ['white-350g', 0.5, 2000, 'white-350g', 0.5]] as const)('on %s a new length gives %4$s', (stock, mm, length, next, nextMm) => {
        const after = fitStockToSize(box([length, length, 200, mm]), stock);
        expect([after.material, after.params.thickness]).toEqual([next, nextMm]);
    });

    it.each([[60, 200, 5], [200, 300, 5], [60, 200, 6], [60, 200, 8], [60, 200, 3], [60, 200, 4], [60, 200, 9], [15, 25, 5]])('L %s H %s with %s sides: no part goes through another', (L, H, sides) => {
        const { panels } = generateGussetedPolygonTube(box([L, L, H, 0.5], { flapSizes: { polygonSides: sides } }));
        expect(summariseClashes(foldClashes(panels, 0.02))).toEqual([]);
    }, 60_000);
});
