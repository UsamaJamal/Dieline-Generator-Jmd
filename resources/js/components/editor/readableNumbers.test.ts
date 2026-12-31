import { generateDieline } from '@/lib/dieline';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams } from '@/types/design';
import { Line } from 'fabric';
import { describe, expect, it, vi } from 'vitest';
import { createDimensionFabricObjects, pickBasicDimensions } from './dielineAnnotations';

// Only the text needs a canvas to be measured.
vi.mock('fabric', async (original) => ({
    ...(await original<typeof import('fabric')>()),
    FabricText: class {
        width: number;
        height: number;
        left = 0;
        top = 0;
        constructor(readonly text: string, options: { fontSize: number; left: number; top: number }) {
            Object.assign(this, options);
            this.width = text.length * options.fontSize * 0.6;
            this.height = options.fontSize * 1.13;
        }
        set(values: object) {
            Object.assign(this, values);
        }
    },
}));

type Label = { text: string; left: number; top: number; width: number; fontSize: number };
type Stretch = { x1: number; y1: number; x2: number; y2: number };
const folding = (style: string, thickness: number, measuredEditorStock: string) => ({ style, construction: 'folding', unit: 'mm', thickness, measuredEditorStock }) as BoxParams;
const rigid = (style: string) => ({ style, construction: 'rigid', unit: 'mm', thickness: 2, rigid: { boardThickness: 2, turnIn: 20 } }) as BoxParams;
const SIX_GRID = folding('six-grid', 1.5, 'corrugated-e'), FLIP = folding('flip-top-fixed', 1.5, 'corrugated-e'), LOCK_END = folding('lock-end', 3, 'corrugated-b'), AMPOULE = folding('ampoule-lock-top', 0.5, 'white-350g'), SLEEVE = folding('gift-sleeve-128024', 0.5, 'white-350g'), BOOK = rigid('rigid-book-handle'), LOTION = rigid('rigid-lotion-flip-top'), DRAWER = rigid('rigid-square-drawer');

const sized = (box: BoxParams, [length, width, depth]: readonly number[], unit: 'mm' | 'in' = 'mm') => {
    const to = (mm: number) => (unit === 'in' ? mm / 25.4 : mm);
    return { ...box, unit, length: to(length), width: to(width), depth: to(depth), thickness: to(box.thickness), ...(box.rigid ? { rigid: { ...box.rigid, boardThickness: to(2), turnIn: to(20) } } : {}) } as BoxParams;
};
/** Whether a stretch of line goes through the figures of a number. */
const through = ({ x1, y1, x2, y2 }: Stretch, { left, top, width, fontSize }: Label) => {
    let [from, to] = [0, 1];
    for (const [at, by, low, high] of [[x1, x2 - x1, left - width / 2, left + width / 2], [y1, y2 - y1, top - fontSize * 0.36, top + fontSize * 0.36]]) {
        if (Math.abs(by) < 1e-9) {
            if (at <= low || at >= high) return false;
            continue;
        }
        const ends = [(low - at) / by, (high - at) / by].sort((a, b) => a - b);
        [from, to] = [Math.max(from, ends[0]), Math.min(to, ends[1])];
    }
    return from < to;
};

describe('the size numbers of a low or a large flat box can be read (our own rule; the arrows stay where Pacdora has them)', () => {
    it.each([
        ['204030', SIX_GRID, [304, 204, 22]], ['204030', SIX_GRID, [304, 204, 26]], ['204030', SIX_GRID, [1000, 600, 22]], ['204030', SIX_GRID, [1000, 600, 120]],
        ['203010', LOCK_END, [322, 204, 22]], ['203010', LOCK_END, [1000, 600, 22]], ['203010', LOCK_END, [1000, 600, 120]],
        ['10201801', AMPOULE, [1000, 600, 20.6]], ['10201801', AMPOULE, [1000, 600, 60]],
        ['361030', BOOK, [184, 104, 25]], ['361030', BOOK, [1000, 600, 120]], ['128024', SLEEVE, [1000, 600, 120]],
        // Readable before too, but a number stood on a cut or a crease in one view or both.
        ['204030', SIX_GRID, [304, 204, 130]], ['204030', SIX_GRID, [304, 204, 76]],
        ['36101108', LOTION, [184, 104, 33.575]], ['36101108', LOTION, [1000, 600, 25]], ['36101108', LOTION, [1000, 600, 60]], ['36101108', LOTION, [1000, 600, 120]],
        ['361030', BOOK, [184, 104, 42]], ['361030', BOOK, [184, 104, 33.5]], ['361030', BOOK, [1000, 600, 25]], ['361030', BOOK, [1000, 600, 60]],
        ['36201102', DRAWER, [100, 100, 25]], ['36201102', DRAWER, [100, 100, 20]], ['36201102', DRAWER, [100, 100, 22.5]], ['36201102', DRAWER, [1000, 600, 60]], ['36201102', DRAWER, [1000, 600, 120]],
        ['128024', SLEEVE, [200.6, 40.6, 35]], ['128024', SLEEVE, [700, 40.6, 20.6]], ['10201801', AMPOULE, [50, 20.6, 20.6]], ['10201801', AMPOULE, [40.6, 20.6, 20.6]],
        ['203010', LOCK_END, [44, 44, 35]], ['203010', LOCK_END, [322, 44, 102]], ['150440', FLIP, [700, 101, 150]], ['150440', FLIP, [333, 42, 60]],
    ] as const)('%s, row %#', (_name, box, size) => {
        for (const unit of ['mm', 'in'] as const) for (const side of ['outside', 'inside'] as const) {
            const params = sized(box, size, unit), result = generateDieline(params), { width, height } = result.overallSize, specs = pickBasicDimensions(result, side, params);
            const objects = createDimensionFabricObjects(specs, unit, result.overallSize), labels = objects.filter((o) => 'text' in o) as unknown as Label[];
            const arrows = objects.filter((o) => o instanceof Line) as unknown as Stretch[], x = (v: number) => (side === 'inside' ? width - v : v);
            const drawn = [result.cutPath, ...result.creasePaths].flatMap((d) => svgPathToPolylines(d)).flatMap(({ closed, pts }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((q, i) => ({ x1: x(pts[i].x), y1: pts[i].y, x2: x(q.x), y2: q.y })));
            expect(labels).toHaveLength(3);
            labels.forEach((label, i) => {
                const name = `${unit} ${side} ${label.text}`;
                // At least 10 pixels with the whole sheet 850 wide.
                expect(label.fontSize, name).toBeGreaterThan(Math.max(width, height * 1.5) * 0.0117);
                expect([drawn.some((s) => through(s, label)), arrows.some((s) => through(s, label))], name).toEqual([false, false]);
                labels.slice(i + 1).forEach((other) => expect(Math.abs(label.left - other.left) > (label.width + other.width) / 2 || Math.abs(label.top - other.top) > (label.fontSize + other.fontSize) * 0.36, `${name} on ${other.text}`).toBe(true));
            });
        }
    });

    it('leaves the arrows of 204030 where they were: the length at 0.75 of the first wall, the width at 0.24 of the second, the height a quarter across', () => {
        const params = sized(SIX_GRID, [304, 204, 22]), result = generateDieline(params), [length, width, height] = pickBasicDimensions(result, 'outside', params);
        expect((length.y1 - height.y1) / (height.y2 - height.y1)).toBeCloseTo(0.75, 6);
        expect((width.y1 - height.y1) / (height.y2 - height.y1)).toBeCloseTo(0.24, 6);
        expect((height.x1 - length.x1) / (length.x2 - length.x1)).toBeCloseTo(0.25, 6);
    });

    it('steps the width of 204030 off the tongue at the default in the size it has, and leaves the other two', () => {
        for (const side of ['outside', 'inside'] as const) {
            const params = sized(SIX_GRID, [304, 204, 130]), result = generateDieline(params), specs = pickBasicDimensions(result, side, params), [length, width, height] = specs;
            const labels = createDimensionFabricObjects(specs, 'mm', result.overallSize).filter((o) => 'text' in o) as unknown as Label[], fontOf = (text: string) => labels.find((label) => label.text === text)?.fontSize;
            expect(fontOf('204 mm')).toBeCloseTo(fontOf('304 mm') ?? 0, 6);
            expect([length.labelExact, height.labelExact, width.labelExact, width.labelBelowLine]).toEqual([undefined, undefined, true, true]);
            expect((width.y1 - height.y1) / (height.y2 - height.y1)).toBeCloseTo(0.24, 6);
        }
    });

    it.each([['204030', SIX_GRID, [304, 204, 600]], ['203010', LOCK_END, [322, 204, 102]], ['10201801', AMPOULE, [50, 50, 70]], ['10201801', AMPOULE, [50, 50, 20.6]], ['361030', BOOK, [184, 104, 42]]] as const)('moves nothing where all of them can be read: %s, row %#', (_name, box, size) => {
        const params = sized(box, size);
        for (const spec of pickBasicDimensions(generateDieline(params), 'outside', params)) expect([spec.labelAt, spec.labelExact, spec.labelBelowLine, spec.labelOffsetMm]).toEqual([undefined, undefined, undefined, undefined]);
    });
});
