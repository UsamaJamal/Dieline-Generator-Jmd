import { describe, expect, it } from 'vitest';
import halves from '@/fixtures/dielines/folding-box-6-grid-204030-halves.json';
import low from '@/fixtures/dielines/folding-box-6-grid-204030-low.json';
import type { BoxParams } from '@/types/design';
import { clashesAt, foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, nodeFoldAngleDeg, panelMatrices, toWorld, type FoldNode } from '../three/foldTree';
import { generateDieline } from './index';
import { area } from './geometry';
import { furthestFrom, pathLines } from './pacdoraReading';
import { shownSize } from './sizeMode';
import { foldedThickness } from './styles/sixGrid204030Profile';

const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'six-grid', length: 304, width: 204, depth: 130, thickness: 1.5, unit: 'mm', construction: 'folding', measuredEditorStock: 'corrugated-e', ...over });

describe('Pacdora 204030: the pieces and how they fold', () => {
    it.each([[304, 204, 130], [150, 100, 60], [600, 400, 300], [80, 80, 80]])('%s x %s x %s has whole pieces', (length, width, depth) => {
        const sheet = generateDieline(box({ length, width, depth }));
        expect(sheet.panels).toHaveLength(27);
        for (const p of sheet.panels) {
            expect(area(p.polygon), p.id).toBeGreaterThan(1);
            expect(p.polygon.every((q) => Number.isFinite(q.x + q.y)), p.id).toBe(true);
        }
    });
    // What no timing takes away. A long divider higher than its floor is deep turns about a crease beside the middle, so it cannot be in the
    // end floors' slot and in the end dividers' at once; ours takes the floors' and cuts the end dividers a little inside the box. Coming from both sides
    // through that one slot the two long dividers cross each other, as the page's do. And the whole
    // part of a hook passes through the feet of the standing handles. Nothing else may cross, and the closed box is clear.
    const OWN: [RegExp, number, number][] = [[/^divider-1 × divider-3 /, .37, .485], [/^divider-[24] × divider-[13] /, .42, .47], [/^hook-top-[24] × handle-[13] /, .87, .95]];
    it('crosses only where the pieces cannot pass otherwise', () => {
        const other = foldClashes(generateDieline(box()).panels, 0.02)
            .filter((c) => !OWN.some(([pair, from, to]) => pair.test(`${c.a} × ${c.b} `) && c.progress >= from && c.progress <= to));
        expect(summariseClashes(other)).toEqual([]);
    }, 120_000);
    // The clash check cannot see two equal boards that cross edge on edge, so the long dividers are looked at from the end, as two lines.
    // On the page they pass through each other as they turn and still stand crossed at 40 %. Ours turn past each other clear and cross only
    // while they come up through the end floors' one slot from both sides, which nothing takes away but cutting the end floors instead.
    it.each([[304, 204, 130, 1.5, 'corrugated-e'], [120, 80, 40, .4, 'white-350g'], [900, 204, 130, 1.5, 'corrugated-e']])('%s x %s x %s on %s mm %s: the long dividers cross each other only in the end floors\' slot', (length, width, depth, thickness, measuredEditorStock) => {
        const panels = generateDieline(box({ length, width, depth, thickness, measuredEditorStock })).panels, roots = buildFoldTree(panels);
        const ends = ['divider-1', 'divider-3'].map((id) => {
            const panel = panels.find((p) => p.id === id)!, x = panel.hinge!.a.x, y = panel.hinge!.a.y;
            return { id, points: [{ x, y }, { x, y: Math.max(...panel.polygon.map((p) => p.y)) }] };
        });
        const crossed: number[] = [];
        for (let step = 0; step <= 1000; step++) {
            const matrices = panelMatrices(roots, step / 1000);
            const [[a, b], [c, d]] = ends.map(({ id, points }) => points.map((p) => toWorld(p).applyMatrix4(matrices.get(id)!)));
            // Seen along the box's length, which is the world's x.
            const side = (p: typeof a, q: typeof a, r: typeof a) => (q.y - p.y) * (r.z - p.z) - (q.z - p.z) * (r.y - p.y);
            if (side(a, b, c) * side(a, b, d) < -1e-6 && side(c, d, a) * side(c, d, b) < -1e-6) crossed.push(step / 1000);
        }
        expect(crossed.filter((at) => at < .37 || at > .485)).toEqual([]);
    });
    it.each([[304, 204, 130, 1.5, 'corrugated-e'], [150, 100, 60, 1, 'corrugated-n'], [600, 400, 300, 3, 'corrugated-b'], [80, 80, 80, 1.2, 'corrugated-f'], [304, 204, 130, .5, 'white-350g'],
        [304, 204, 130, 5, 'corrugated-a'], [1000, 400, 300, 15, 'corrugated-aaa']])('%s x %s x %s on %s mm %s closes clear', (length, width, depth, thickness, measuredEditorStock) => {
        expect(summariseClashes(clashesAt(generateDieline(box({ length, width, depth, thickness, measuredEditorStock })).panels, 1, { planeTol: Math.max(.5, thickness + .1) }))).toEqual([]);
    });
    it('folds in the order of the page: walls, end dividers, long dividers, end tops, lids, hooks', () => {
        const nodes = new Map<string, FoldNode>();
        const walk = (node: FoldNode) => { nodes.set(node.panel.id, node); node.children.forEach(walk); };
        buildFoldTree(generateDieline(box()).panels).forEach(walk);
        const angle = (id: string, at: number) => nodeFoldAngleDeg(nodes.get(id)!, at);
        const steps = ['wall-2', 'divider-2', 'divider-1', 'end-top-2', 'lid-1', 'hook-top-2'];
        const half = steps.map((id) => {
            for (let at = 0; at <= 1; at += 0.005) if (Math.abs(angle(id, at)) >= Math.abs(angle(id, 1)) / 2) return at;
            return 2;
        });
        expect(half).toEqual([...half].sort((a, b) => a - b));
        expect(new Set(half).size).toBe(steps.length);
        // The head of a hook is turned back while the hook comes down and lies straight at the end.
        expect(angle('hook-head-2', 0.9)).toBeLessThan(-80);
        expect(Math.abs(angle('hook-head-2', 1))).toBeLessThan(1e-6);
    });
});

describe('Pacdora 204030: half its cut at 61 sizes and boards, line on line', () => {
    // The page's points are rounded to 0.01 mm. On a round of 1 mm and nearly half a turn that moves its middle by up to 0.03.
    const WITHIN = 0.03;
    it.each(halves.rows.map((row) => [`${row.input.join(' x ')} on ${row.stock}`, row] as const))('%s', (_name, { input: [length, width, depth, thickness], stock, cut }) => {
        const sheet = generateDieline(box({ length, width, depth, thickness, measuredEditorStock: stock })), all = pathLines([sheet.cutPath]), theirs = pathLines([cut]);
        const far = furthestFrom(theirs, all, 1);
        expect(far.gap, `theirs at ${far.at?.x}, ${far.at?.y}`).toBeLessThan(WITHIN);
        // Our sheet's edge as far as the half goes: up to the second end wall.
        const end = Math.max(...sheet.panels.find((p) => p.id === 'wall-2')!.polygon.map((p) => p.x)) - 3 * thickness - 3;
        const edge = pathLines([sheet.cutPath.slice(0, sheet.cutPath.indexOf('M', 1))]).filter(([a, b]) => Math.max(a.x, b.x) < end), more = furthestFrom(edge, theirs, 1);
        expect(edge.length).toBeGreaterThan(50);
        expect(more.gap, `ours at ${more.at?.x}, ${more.at?.y}`).toBeLessThan(WITHIN);
    });
});

describe('Pacdora 204030: low boxes on thick flute, every cut and crease', () => {
    it.each(low.rows.map((row) => [`${row.input.join(' x ')} on ${row.stock}`, row] as const))('%s', (_name, { input: [length, width, depth, thickness], stock, cut, crease }) => {
        const sheet = generateDieline(box({ length, width, depth, thickness, measuredEditorStock: stock }));
        for (const [what, ours, theirs] of [['cut', [sheet.cutPath], cut], ['crease', sheet.creasePaths, crease]] as const) {
            const mine = pathLines([...ours]), page = pathLines([theirs]), one = furthestFrom(page, mine, 1), other = furthestFrom(mine, page, 1);
            expect(one.gap, `${what}: theirs at ${one.at?.x}, ${one.at?.y}`).toBeLessThan(0.03);
            expect(other.gap, `${what}: ours at ${other.at?.x}, ${other.at?.y}`).toBeLessThan(0.03);
        }
        // The pieces stay whole for the fold, though little or nothing is left of the end dividers' tabs.
        for (const p of sheet.panels) {
            expect(area(p.polygon), p.id).toBeGreaterThan(1);
            expect(p.polygon.every((q) => Number.isFinite(q.x + q.y)), p.id).toBe(true);
        }
        expect(sheet.panels.filter((p) => p.parentId && !sheet.panels.some((q) => q.id === p.parentId))).toEqual([]);
    });
});

describe('Pacdora 204030: the 3D folds the board the sheet is drawn with', () => {
    // BCB-flute at an Outer 205 x 130 x 100 has 10 mm in its field and is drawn 3 mm thick (read 31 December 2026). The size here is its Manufacture size.
    const outer = box({ length: 197, width: 122, depth: 92, thickness: 10, sizeMode: 'outer', measuredEditorStock: 'corrugated-bcb' });
    it('takes the drawn thickness, not the one in the field', () => {
        expect(shownSize(outer)).toEqual({ length: 205, width: 130, depth: 100 });
        expect([foldedThickness(outer), foldedThickness(box()), foldedThickness(box({ thickness: 10, measuredEditorStock: 'corrugated-bcb' }))]).toEqual([3, 1.5, 10]);
    });
    it('closes clear in that board', () => {
        expect(summariseClashes(clashesAt(generateDieline(outer).panels, 1))).toEqual([]);
    });
    it('and on the way has no crossing by more than that board but the long dividers\' in the end floors\' slots (plain B-flute has crossings there too)', () => {
        const slot = /^(divider-1 × divider-3|floor-[24] × divider-[13]) /;
        const other = foldClashes(generateDieline(outer).panels, 0.02, { planeTol: foldedThickness(outer) + .1 }).filter((c) => !(slot.test(`${c.a} × ${c.b} `) && c.progress >= .35 && c.progress <= .45));
        expect(summariseClashes(other)).toEqual([]);
    }, 120_000);
});
