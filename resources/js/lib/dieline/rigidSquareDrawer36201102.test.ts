import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import inches from '@/fixtures/dielines/square-drawer-gift-box-36201102-inches-and-labels.json';
import lines from '@/fixtures/dielines/square-drawer-gift-box-36201102-lines.json';
import edges from '@/fixtures/dielines/print-edges/square-drawer-gift-box-36201102.json';
import sweep from '@/fixtures/dielines/sweeps/square-drawer-gift-box-36201102.json';
import type { BoxParams, DesignPartKey, Pt } from '@/types/design';
import { bounds, measuredDimensionValue } from './geometry';
import { formDimensionMin, generateDieline, validateParams } from './index';
import { furthestFrom, pathLines, type Line } from './pacdoraReading';
import { generateRigidSquareDrawer36201102, SQUARE_DRAWER_36201102_PARTS, squareDrawer36201102Reliefs, squareDrawer36201102Sizes } from './styles/rigidSquareDrawer36201102';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 36201102, "Square drawer gift box dieline": Manufacture 100 x 100 x 25 mm in 2 mm board, five loose pieces.
 * The numbers of both fixtures were read on Pacdora's own drawing on 30 December 2026; none is ours.
 */
const box = ([length, width, depth, thickness]: number[]): BoxParams => ({ ...sweep.base, unit: 'mm', length, width, depth, thickness } as BoxParams);
const PARTS = [...SQUARE_DRAWER_36201102_PARTS] as DesignPartKey[];
const total = (lines: Line[]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const boxOf = (points: Pt[]) => bounds([points]);
const label = ([l, w, h, t]: number[]) => `${l} x ${w} x ${h} in ${t} mm`;

describe('square drawer gift box, Pacdora 36201102', () => {
    it('has its five pieces in the page\'s order', () => {
        expect(sweep.parts).toEqual(PARTS);
        expect(generateRigidSquareDrawer36201102(box([100, 100, 25, 2])).parts).toEqual(PARTS);
        expect(sweep.sets[0].rows.length).toBeGreaterThan(300);
    });

    it.each(sweep.sets[0].rows.map((row) => [label(row.input), row] as const))('cuts and creases %s as Pacdora', (_name, row) => {
        const result = generateRigidSquareDrawer36201102(box(row.input));
        PARTS.forEach((part, i) => {
            const own = result.partPaths![part]!, cut = pathLines([own.cutPath]), size = boxOf(cut.flat());
            const [w, h, cutLength, creaseLength] = row.pieces[i];
            expect(Math.abs(size.width - w), `${part} width`).toBeLessThanOrEqual(0.02);
            expect(Math.abs(size.height - h), `${part} height`).toBeLessThanOrEqual(0.02);
            expect(Math.abs(total(cut) - cutLength), `${part} cut`).toBeLessThanOrEqual(0.15);
            expect(Math.abs(total(pathLines(own.creasePaths)) - creaseLength), `${part} creases`).toBeLessThanOrEqual(0.1);
        });
    });

    it.each(lines.rows.map((row) => [`${PARTS[row.piece]} of ${label(row.input)}`, row] as const))('draws every line of the %s where Pacdora does', (_name, row) => {
        const own = generateRigidSquareDrawer36201102(box(row.input)).partPaths![PARTS[row.piece]]!;
        const from = (paths: string[], cut: string, by = 0) => {
            const { minX, minY } = boxOf(pathLines([cut]).flat());
            return pathLines(paths).map((line) => line.map((p) => ({ x: p.x - minX - by, y: p.y - minY - by })) as Line);
        };
        const same = (theirs: Line[], ours: Line[], layer: string) => {
            expect(ours.length > 0, layer).toBe(theirs.length > 0);
            expect(Math.max(furthestFrom(theirs, ours).gap, furthestFrom(ours, theirs).gap), layer).toBeLessThanOrEqual(0.02);
        };
        same(from([row.cut], row.cut), from([own.cutPath], own.cutPath), 'cut');
        if (row.creases) same(from(row.creases.map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`), row.cut), from(own.creasePaths, own.cutPath), 'creases');
        if (!row.printTie) same(from(row.bleed ? [row.bleed] : [], row.cut, 3), from([own.bleedPath], own.cutPath), 'print edge');
    });

    it.each(edges.sets[0].rows.map((row) => [label(row.input), row] as const))('prints past the cut of %s as Pacdora', (_name, row) => {
        const result = generateRigidSquareDrawer36201102(box(row.input));
        PARTS.forEach((part, i) => {
            const own = result.partPaths![part]!, theirs = row.bleed[i];
            if (!theirs) return expect(own.bleedPath, part).toBe('');
            const rings = svgPathToPolylines(own.bleedPath, { precise: true, arcSegments: 128 });
            expect(rings, part).toHaveLength(1);
            const ring = rings[0].pts, cut = boxOf(pathLines([own.cutPath]).flat()), at = boxOf(ring);
            const ours = [at.minX - cut.minX, at.minY - cut.minY, at.maxX - cut.minX, at.maxY - cut.minY];
            ours.forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} side ${k}`).toBeLessThanOrEqual(0.03));
            const next = (k: number) => ring[(k + 1) % ring.length];
            const around = ring.reduce((sum, p, k) => sum + Math.hypot(next(k).x - p.x, next(k).y - p.y), 0);
            const area = Math.abs(ring.reduce((sum, p, k) => sum + (p.x * next(k).y - p.y * next(k).x) / 2, 0));
            expect(Math.abs(around - theirs[4]), `${part} bleed length`).toBeLessThanOrEqual(0.15);
            expect(Math.abs(area - theirs[5]), `${part} bleed area`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
        });
    });

    it('steps the turn-ins where Pacdora does', () => {
        const paper = (l: number, w: number, h: number) => squareDrawer36201102Sizes(box([l, w, h, 2])).paper;
        expect([150, 151, 250, 251].map((l) => paper(l, 130, 60).mouth)).toEqual([15, 20, 20, 30]);
        expect([[200, 130], [201, 130], [130, 200], [130, 201]].map(([l, w]) => paper(l, w, 60).back)).toEqual([15, 20, 15, 20]);
        expect([30, 50, 60].map((w) => paper(130, w, 60).back)).toEqual([8, 13, 15]);
        expect([41, 42, 44, 46, 50, 55, 59].map((l) => paper(l, 130, 60).back)).toEqual([10, 11, 11, 12, 13, 14, 15]);
        expect([20, 24, 28, 31, 34, 38].map((h) => paper(130, 130, h).back)).toEqual([9, 10, 11, 12, 13, 15]);
        expect([20, 31, 34, 60, 100].map((h) => paper(130, 130, h).flap)).toEqual([13.15, 18.65, 20, 20, 25]);
    });

    it('sizes the tray\'s paper where Pacdora does', () => {
        const tray = (l: number, w: number, h: number) => squareDrawer36201102Sizes(box([l, w, h, 2])).tray;
        expect([20, 25, 60, 149.8, 150, 200, 201, 400].map((h) => tray(130, 130, h).ear)).toEqual([10, 12, 15, 15, 20, 20, 30, 30]);
        expect([[62, 30], [62, 35], [52, 39], [41, 130]].map(([l, w]) => tray(l, w, 250).ear)).toEqual([15, 17, 19, 30]);
        // Sides that end in a half tenth go up or down by the floating sum, and so does the wall.
        const sides = [97.35, 100, 109.05, 110.15, 130.17, 142.05, 143.15, 300.05, 412.35, 413.45];
        const faces = [98, 100.7, 109.7, 110.9, 130.9, 142.8, 143.8, 300.7, 413, 414.1];
        expect(sides.map((l) => tray(l, 130, 60).length)).toEqual(faces);
        expect(sides.map((w) => tray(130, w, 60).width)).toEqual(faces);
        expect([60, 60.1, 62.3, 63.4, 85.72, 130.17, 149.7, 149.8].map((h) => tray(130, 130, h).wall)).toEqual([60.3, 60.4, 62.5, 63.6, 86, 130.4, 150, 150.1]);
    });

    it('steps the small cuts with the board', () => {
        expect([1.4, 1.5, 3.4, 5, 6.5, 6.95, 7].map((t) => squareDrawer36201102Reliefs(t).edge)).toEqual([1.8, 2, 3.8, 5.5, 7, 7.4, 7.5]);
        expect([6.95, 7].map((t) => squareDrawer36201102Reliefs(t).nick)).toEqual([1.5, 2]);
        expect([[25, 2], [25, 4], [20, 7]].map(([h, t]) => squareDrawer36201102Sizes(box([301, 301, h, t])).foot)).toEqual([2.5, 4, 6.5]);
        expect([0.5, 0.6, 0.63, 0.72, 0.75, 1, 2.95, 3, 4.95, 5].map((t) => squareDrawer36201102Reliefs(t).nick)).toEqual([0.3, 0.3, 0.4, 0.4, 0.5, 0.5, 0.5, 1, 1, 1.5]);
        expect([0.98, 1, 2.95, 3].map((t) => squareDrawer36201102Reliefs(t).step)).toEqual([0, 0.5, 0.5, 1]);
    });

    it.each([[40, 130, 60, 1.5], [100, 30, 60, 2], [130, 130, 20, 0.5], [130, 130, 20, 4], [40, 30, 20, 0.5], [2000, 2000, 2000, 5]])('covers its sheet with panels at %s x %s x %s in %s mm', (...size) => {
        const result = generateRigidSquareDrawer36201102(box(size));
        const ids = new Set(result.panels.map(({ id }) => id));
        expect(ids.size).toBe(result.panels.length);
        for (const part of PARTS) {
            const own = result.partPaths![part]!, cut = boxOf(pathLines([own.cutPath]).flat());
            const at = bounds(result.panels.filter((panel) => panel.part === part).map((panel) => panel.polygon));
            expect(Math.abs(at.width - cut.width), part).toBeLessThan(0.01);
            expect(Math.abs(at.height - cut.height), part).toBeLessThan(0.01);
        }
        for (const panel of result.panels) {
            if (panel.parentId) expect(ids.has(panel.parentId), `${panel.id} on ${panel.parentId}`).toBe(true);
            for (const p of panel.polygon) expect(Number.isFinite(p.x + p.y), panel.id).toBe(true);
        }
    });

    it.each(inches.rows.map((row) => [row.typed.join(' x '), row] as const))('draws %s in as Pacdora', (_name, row) => {
        const [length, width, depth, thickness] = row.typed;
        const params = { ...box(row.typed), unit: 'in', length, width, depth, thickness } as BoxParams;
        const result = generateRigidSquareDrawer36201102(params);
        PARTS.forEach((part, i) => {
            const own = result.partPaths![part]!, cut = pathLines([own.cutPath]), size = boxOf(cut.flat()), theirs = row.bleed[i];
            const [w, h, cutLength, creaseLength] = row.pieces[i];
            expect(Math.abs(size.width - w), `${part} width`).toBeLessThanOrEqual(0.02);
            expect(Math.abs(size.height - h), `${part} height`).toBeLessThanOrEqual(0.02);
            expect(Math.abs(total(cut) - cutLength), `${part} cut`).toBeLessThanOrEqual(0.15);
            expect(Math.abs(total(pathLines(own.creasePaths)) - creaseLength), `${part} creases`).toBeLessThanOrEqual(0.1);
            if (!theirs) return expect(own.bleedPath, part).toBe('');
            const ring = svgPathToPolylines(own.bleedPath, { precise: true, arcSegments: 128 })[0].pts, at = boxOf(ring);
            [at.minX - size.minX, at.minY - size.minY, at.maxX - size.minX, at.maxY - size.minY].forEach((v, k) => expect(Math.abs(v - theirs[k]), `${part} side ${k}`).toBeLessThanOrEqual(0.03));
            const next = (k: number) => ring[(k + 1) % ring.length];
            expect(Math.abs(ring.reduce((sum, p, k) => sum + Math.hypot(next(k).x - p.x, next(k).y - p.y), 0) - theirs[4]), `${part} bleed length`).toBeLessThanOrEqual(0.15);
            expect(Math.abs(Math.abs(ring.reduce((sum, p, k) => sum + (p.x * next(k).y - p.y * next(k).x) / 2, 0)) - theirs[5]), `${part} bleed area`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
        });
        // The three numbers on the drawing, in inches: 5.125 typed is written 5.1248.
        const specs = pickBasicDimensions(result, 'outside', params);
        const [L, H, W] = specs.map(({ valueMm }) => measuredDimensionValue(valueMm, 'in'));
        expect([L, W, H]).toEqual(row.field);
    });

    it.each(inches.labels.map((row) => [label(row.input), row] as const))('writes the sizes of %s on Pacdora\'s arrows', (_name, row) => {
        const params = box(row.input), result = generateRigidSquareDrawer36201102(params);
        const at = bounds(result.panels.filter((panel) => panel.part === 'drawer-board').map((panel) => panel.polygon));
        const lines = pickBasicDimensions(result, 'outside', params).map(({ x1, y1, x2, y2 }) => [x1 - at.minX, y1 - at.minY, x2 - at.minX, y2 - at.minY]);
        [row.L.line, row.H.line, row.W.line].forEach((line, i) => line.forEach((v, k) => expect(Math.abs(lines[i][k] - v), `arrow ${i}`).toBeLessThanOrEqual(0.01)));
        expect(lines).toHaveLength(3);
    });

    it('takes the sizes Pacdora takes, on every board', () => {
        const errors = (...size: number[]) => validateParams(box(size));
        for (const [size, side, least] of [[[40, 100, 60, 0.5], 'length', 40], [[100, 30, 60, 4], 'width', 30], [[100, 100, 20, 4], 'depth', 20]] as const) {
            expect(errors(...size)).toEqual([]);
            // What the form brings a smaller typed size up to.
            expect(formDimensionMin(box([...size]), side)).toBe(least);
        }
        for (const t of [0.5, 4]) for (const i of [0, 1, 2]) {
            const size = [100, 100, 60, t]; size[i] = 2000;
            expect(errors(...size), size.join(' ')).toEqual([]);
            size[i] = 2001;
            expect(errors(...size), size.join(' ')).not.toEqual([]);
        }
    });

    it('is drawn on the 7 mm board its range offers over 300 long, and on nothing thicker', () => {
        const at = (board: number) => ({ ...box([400, 300, 200, board]), rigid: { ...sweep.base.rigid, boardThickness: board } }) as BoxParams;
        expect(validateParams(at(7))).toEqual([]);
        expect(generateDieline(at(7)).parts).toEqual(PARTS);
        expect(validateParams(at(7.1))).toContain('Chipboard must be thicker than 0 and at most 7 mm.');
        expect(validateParams({ ...at(7), style: 'rigid-drawer' })).toContain('Chipboard must be thicker than 0 and at most 6 mm.');
    });

    it('opens to the right as Pacdora\'s, and gives no inner or outer size, which Pacdora does not either', () => {
        const result = generateDieline(box([100, 100, 25, 2]));
        expect(result.drawerOpensRight).toBe(true);
        expect(result.sizes).toBeUndefined();
    });
});
