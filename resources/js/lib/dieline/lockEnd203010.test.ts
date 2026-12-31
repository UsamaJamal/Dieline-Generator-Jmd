import { describe, expect, it } from 'vitest';
import details from '@/fixtures/dielines/cartons-lock-end-203010-pacdora-details.json';
import low from '@/fixtures/dielines/cartons-lock-end-203010-low.json';
import large from '@/fixtures/dielines/cartons-lock-end-203010-over-2000.json';
import type { BoxParams, FlapKey } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { area } from './geometry';
import { resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { furthestFrom, pathLines } from './pacdoraReading';
import { shownSize } from './sizeMode';
import { lockEnd203010Details } from './styles/lockEnd203010Profile';
import { foldedThickness } from './styles/sixGrid204030Profile';
import { svgPathToPolylines } from './svgPath';

const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'lock-end', length: 322, width: 204, depth: 102, thickness: 3, unit: 'mm', construction: 'folding', measuredEditorStock: 'corrugated-b', ...over });

describe('Pacdora 203010: the pieces and how they fold', () => {
    it.each([[322, 204, 102, 3], [322, 204, 204, 3], [150, 100, 50, 1.5], [600, 400, 200, 1.5], [322, 204, 102, 0.8]])('%s x %s x %s mm in %s mm board has whole pieces', (length, width, depth, thickness) => {
        const sheet = generateDieline(box({ length, width, depth, thickness }));
        expect(sheet.panels).toHaveLength(thickness <= 0.8 ? 22 : 26);
        for (const p of sheet.panels) {
            expect(area(p.polygon), p.id).toBeGreaterThan(1);
            expect(p.polygon.every((q) => Number.isFinite(q.x + q.y)), p.id).toBe(true);
        }
    });
    it.each(['base', 'lid'])('folds the %s without a piece through another', (part) => {
        const panels = generateDieline(box()).panels.filter((p) => p.part === part);
        // The end of the lid's inner walls is drawn a millimetre wider than the lid on each side, on Pacdora's sheet too:
        // that is what holds them down between the side walls. Nothing else may touch.
        const held = (line: string) => /^lid-(left|right) × lid-inner-(back|front) \(pierce\)/.test(line);
        expect(summariseClashes(foldClashes(panels, 0.02)).filter((line) => !held(line))).toEqual([]);
    }, 120_000);
});

describe('Pacdora 203010: the Details panel', () => {
    const loops = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 });
    const length = (d: string) => loops(d).reduce((sum, { pts, closed }) => {
        const run = closed ? [...pts, pts[0]] : pts;
        return sum + run.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - run[i].x, q.y - run[i].y), 0);
    }, 0);
    const [l, w, d, t] = details.input;

    it.each(details.rows.map((row) => [row.typed, row] as const))('%s typed on the default box', (_typed, row) => {
        const params = box({ length: l, width: w, depth: d, thickness: t, flapSizes: row.set as BoxParams['flapSizes'] });
        const flaps = resolveFlaps(params), sheet = generateDieline(params);
        for (const [key, value] of Object.entries(row.shown)) expect(Math.abs(flaps[key as FlapKey]! - value), `${key} ${flaps[key as FlapKey]} for ${value}`).toBeLessThanOrEqual(0.011);
        const [width, height, cut, crease] = row.sheet, [bleed, printed] = row.bleed;
        expect(sheet.overallSize!.width).toBeCloseTo(width, 1);
        expect(sheet.overallSize!.height).toBeCloseTo(height, 1);
        expect(Math.abs(length(sheet.cutPath) - cut), `cut ${length(sheet.cutPath)} for ${cut}`).toBeLessThanOrEqual(0.15);
        expect(Math.abs(sheet.creasePaths.reduce((n, c) => n + length(c), 0) - crease)).toBeLessThanOrEqual(0.05);
        expect(Math.abs(length(sheet.bleedPath!) - bleed)).toBeLessThanOrEqual(0.15);
        const areas = loops(sheet.bleedPath!).reduce((n, { pts }) => n + area(pts), 0);
        expect(Math.abs(areas - printed), `print area ${areas} for ${printed}`).toBeLessThanOrEqual(3);
    });

    it.each(details.limits.map((row) => [row.board, row.stock, row.NX, row] as const))('NX, NY and R on %s mm board (%s), NX %s', (thickness, stock, NX, row) => {
        const typed = (flapSizes: BoxParams['flapSizes']) => resolveFlaps(box({ length: l, width: w, depth: d, thickness, measuredEditorStock: stock, flapSizes }));
        for (const key of ['notchWidth', 'notchDepth', 'dustRelief'] as const) row[key].forEach((read, i) => {
            if (read !== null) expect(typed({ notchWidth: NX, [key]: [0, 99][i] })[key], `${key}, ${['least', 'most'][i]}`).toBeCloseTo(read, 6);
        });
    });
});

describe('Pacdora 203010: NY and the bleed, read on the page 31 December 2026', () => {
    const typed = (thickness: number, measuredEditorStock: string, flapSizes?: BoxParams['flapSizes']) => resolveFlaps(box({ thickness, measuredEditorStock, flapSizes }));
    // Untouched NY, from the foot of the drawn ear (322 x 204 x 102 mm), and still 7 on 7 mm board with a part spacing of 25 typed.
    it.each([[1, 3, 'n'], [1.5, 3, 'e'], [3, 4, 'b'], [3.5, 4, 'b'], [4, 5, 'c'], [5, 6, 'a'], [6, 6, 'eb'], [6.5, 6.5, 'bc'], [7, 7, 'bc'], [8, 8, 'bc'], [10, 9, 'bcb']])('on %s mm board NY is %s', (t, ny, flute) => {
        expect(typed(t, `corrugated-${flute}`).notchDepth).toBeCloseTo(ny, 6);
    });
    it('keeps NY where another number is typed', () => expect(typed(7, 'corrugated-bc', { partGap: 25 }).notchDepth).toBeCloseTo(7, 6));
    it.each([['corrugated-e', 1.5, 2, 5], ['corrugated-e', 1.5, 3, 5], ['corrugated-e', 1.5, 6, 6], ['corrugated-e', 1.5, 40, 10], ['white-350g', 0.5, 1, 3], ['white-350g', 0.5, 3, 3], ['white-350g', 0.5, 10, 10]])('%s, %s mm: a bleed typed %s is drawn at %s', (stock, t, bleed, drawn) => {
        expect(typed(t, stock, { bleed }).bleed).toBe(drawn);
        expect(generateDieline(box({ thickness: t, measuredEditorStock: stock, flapSizes: { bleed } })).bleed).toBe(drawn);
    });
});

describe('Pacdora 203010: over 2000 mm, to the 5000 the page takes', () => {
    const round = (v: number) => Number(v.toFixed(2));
    it.each(large.rows.map((row) => [`${row.input.join(' x ')} on ${row.stock}`, row] as const))('%s', (_name, { input: [length, width, depth, thickness], stock, labels, lines, slots, baseBleed }) => {
        const sheet = generateDieline(box({ length, width, depth, thickness, measuredEditorStock: stock })), loops = svgPathToPolylines(sheet.cutPath, { precise: true, arcSegments: 128 });
        const bounds = loops.map(({ pts }) => {
            const x = pts.map((p) => p.x), y = pts.map((p) => p.y), left = Math.min(...x), top = Math.min(...y);
            return { left, top, width: Math.max(...x) - left, height: Math.max(...y) - top };
        }), corner = { x: Math.min(...bounds.map((b) => b.left)), y: Math.min(...bounds.map((b) => b.top)) };
        const [base, lid] = [...bounds].sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 2).sort((a, b) => a.left - b.left);
        const measured = [lid.height, base.height, lid.width, base.width];
        labels.forEach((read, i) => expect(Math.abs(measured[i] - read), `label ${i}: ${measured[i]} for ${read}`).toBeLessThanOrEqual(0.011));
        const run = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).reduce((sum, { pts, closed }) => sum + (closed ? [...pts, pts[0]] : pts).slice(1).reduce((n, q, i) => n + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0), 0);
        // Where the page gives the base no bleed, its line is set beside our lid's print line and our base's cut.
        const lengths = (d: string) => d.split(/(?=M)/).map(run), print = lengths(sheet.bleedPath!), baseCut = Math.max(...lengths(sheet.cutPath).slice(1));
        const ours = [run(sheet.cutPath), sheet.creasePaths.reduce((n, d) => n + run(d), 0), baseBleed === 0 ? print[0] + baseCut : run(sheet.bleedPath!)].map(round);
        // The page's browser measures the slots' round ends 1.5e-4 of their length too long, and they are three boards wide.
        const rounds = 1.5e-4 * 6 * Math.PI * 3 * thickness;
        expect(ours.every((v, i) => Math.abs(v - lines[i]) <= 0.15 + (i === 0 ? rounds : 0)), `${ours.join(' ')} for ${lines.join(' ')}`).toBe(true);
        if (!slots) return;
        const small = bounds.filter((b) => b.width < 100), at = (values: number[]) => [...new Set(values.map((v) => Math.round(v)))].sort((a, b) => a - b);
        expect(small.map((b) => [round(b.width), round(b.height)])).toEqual(Array(6).fill(slots.size));
        expect(at(small.map((b) => b.top - corner.y))).toEqual(slots.y);
        if (slots.x) expect(at(small.map((b) => b.left - corner.x))).toEqual(slots.x);
    });
});

describe('Pacdora 203010: low boxes on thick flute, every cut and crease', () => {
    it.each(low.rows.map((row) => [`${row.input.join(' x ')} on ${row.stock}`, row] as const))('%s', (_name, { input: [length, width, depth, thickness], stock, cut, crease }) => {
        const sheet = generateDieline(box({ length, width, depth, thickness, measuredEditorStock: stock }));
        for (const [what, ours, theirs] of [['cut', [sheet.cutPath], cut], ['crease', sheet.creasePaths, crease]] as const) {
            const mine = pathLines([...ours]), page = pathLines([theirs]), one = furthestFrom(page, mine, 1), other = furthestFrom(mine, page, 1);
            expect(page.length).toBeGreaterThan(20);
            expect(one.gap, `${what}: theirs at ${one.at?.x}, ${one.at?.y}`).toBeLessThan(0.03);
            expect(other.gap, `${what}: ours at ${other.at?.x}, ${other.at?.y}`).toBeLessThan(0.03);
        }
        for (const p of sheet.panels) {
            expect(area(p.polygon), p.id).toBeGreaterThan(1);
            expect(p.polygon.every((q) => Number.isFinite(q.x + q.y)), p.id).toBe(true);
        }
    });
});

/** Heights whose double is no whole number, 322 x 204 in Manufacture, read on 31 December 2026: [height, mm, the base's ear, sheet, cut, crease, print line of 5 mm]. */
describe('Pacdora 203010: the ear of a low base goes down to the whole millimetre', () => {
    const length = (paths: string[]) => pathLines(paths).reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
    it.each([
        ['white-350g', 30.4, .5, 60, [853.9, 333.9], [3999.724, 3250.81, 2942.554]],
        ['white-350g', 36.1, .5, 72, [888.1, 356.7], [4323.724, 3296.41, 3079.755]],
        ['corrugated-e', 33.4, 1.5, 66, [886.4, 364.1], [4439.589, 4379.21, 3080.881]],
        ['corrugated-e', 38.35, 1.5, 76, [916.1, 383.9], [4717.59, 4418.81, 3199.681]],
    ] as const)('%s, %s mm high', (measuredEditorStock, depth, thickness, ear, size, read) => {
        const params = box({ depth, thickness, measuredEditorStock, flapSizes: { bleed: 5 } }), sheet = generateDieline(params);
        expect(lockEnd203010Details(params).rules.baseEar).toBe(ear);
        [sheet.overallSize!.width, sheet.overallSize!.height].forEach((v, i) => expect(Math.abs(v - size[i])).toBeLessThan(0.011));
        [[sheet.cutPath], sheet.creasePaths, [sheet.bleedPath!]].forEach((paths, i) => expect(Math.abs(length(paths) - read[i]), ['cut', 'crease', 'print line'][i]).toBeLessThan(0.15));
    });
});

describe('Pacdora 203010: the 3D folds the board the sheet is drawn with', () => {
    // BCB-flute picked at an Inner 322 x 165 x 102 has 10 mm in its field, is drawn 9 mm thick and shows 328 (read 31 December 2026). The size here is its Manufacture size.
    const inner = box({ length: 396, width: 179, depth: 109, thickness: 10, sizeMode: 'inner', measuredEditorStock: 'corrugated-bcb' });
    it('takes the drawn thickness, not the one in the field', () => {
        expect(shownSize(inner)).toEqual({ length: 328, width: 165, depth: 102 });
        expect([foldedThickness(inner), foldedThickness(box()), foldedThickness(box({ thickness: 10, measuredEditorStock: 'corrugated-bcb' }))]).toEqual([9, 3, 10]);
    });
    it.each(['base', 'lid'])('folds the %s without a piece through another in that board', (part) => {
        const panels = generateDieline(inner).panels.filter((p) => p.part === part);
        // The lid's inner walls are held between its side walls, as above.
        const held = (line: string) => /^lid-(left|right) × lid-inner-(back|front) \(pierce\)/.test(line);
        expect(summariseClashes(foldClashes(panels, 0.02, { planeTol: foldedThickness(inner) + .1 })).filter((line) => !held(line))).toEqual([]);
    }, 120_000);
});
