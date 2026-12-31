import type { Path } from 'fabric';
import { describe, expect, it, vi } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import { manufactureSize } from '@/lib/dieline/sizeMode';
import type { BoxParams } from '@/types/design';
import { arrowsInMode, createDimensionFabricObjects, pickBasicDimensions } from './dielineAnnotations';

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
            this.height = options.fontSize;
        }
        set(values: object) {
            Object.assign(this, values);
        }
    },
}));

type Moving = Path & { pathAtZoom?: (zoom: number) => (string | number)[][] };
const FLIP_TOP: BoxParams = { style: 'flip-top-fixed', construction: 'folding', unit: 'mm', length: 310, width: 120, depth: 45, thickness: 1.5 };
const LOTION: BoxParams = { style: 'rigid-lotion-flip-top', construction: 'rigid', unit: 'mm', length: 200, width: 150, depth: 60, thickness: 2, rigid: { boardThickness: 2, turnIn: 20 } as BoxParams['rigid'] };
const folding = (style: BoxParams['style'], [length, width, depth, thickness]: number[], measuredEditorStock: string) =>
    ({ style, construction: 'folding', unit: 'mm', length, width, depth, thickness, measuredEditorStock }) as BoxParams;
const ROTATING = folding('rotating-gift', [100.6, 60.6, 21.1, 0.5], 'white-350g');
const BOOK: BoxParams = { ...LOTION, style: 'rigid-book-handle', length: 184, width: 104, depth: 42 };
const SIX_GRID = folding('six-grid', [304, 204, 130, 1.5], 'corrugated-e');
const LOCK_END = folding('lock-end', [322, 204, 102, 3], 'corrugated-b');

/** The arrows of L, W and H as drawn at this zoom, and those of the Manufacture size. */
function arrows(box: BoxParams, sizeMode: BoxParams['sizeMode'], zoom: number) {
    const params = { ...box, sizeMode }, result = generateDieline(params), specs = pickBasicDimensions(result, 'outside', params);
    const shown = arrowsInMode(specs, params);
    return shown.map((s, i) => {
        const flat = s.orientation === 'horizontal', objects = createDimensionFabricObjects([s], 'mm', result.overallSize, 1, false, [], 0.7) as Moving[];
        // The last two paths are the heads: a filled one starts at its tip, an open one has it second.
        const along = objects.filter((o) => o.pathAtZoom).slice(-2).map((o) => o.pathAtZoom!(zoom)).map((path) => Number(path[path.length === 4 ? 0 : 1][flat ? 1 : 2]));
        const [low, high] = (flat ? [specs[i].x1, specs[i].x2] : [specs[i].y1, specs[i].y2]).sort((a, b) => a - b);
        const label = objects.find((o) => 'text' in o) as unknown as { left: number; top: number };
        return { moving: along.length, before: low - Math.min(...along), after: Math.max(...along) - high, span: high - low, label: [label.left, label.top] };
    });
}

describe.each([
    ['150440', FLIP_TOP], ['36101108', LOTION], ['184130', ROTATING], ['361030', BOOK], ['204030', SIX_GRID], ['203010', LOCK_END],
    ['10201801', folding('ampoule-lock-top', [50, 50, 70, 0.5], 'white-350g')], ['128024', folding('gift-sleeve-128024', [200.6, 110.6, 50.6, 0.5], 'white-350g')],
] as const)('the size arrows of %s', (_name, box) => {
    it.each([0.3, 0.7, 3])('stand 5 pixels past the creases as Outer and 5 short of them as Inner, at zoom %s', (zoom) => {
        for (const [mode, px] of [['outer', 5], ['inner', -5]] as const)
            for (const { before, after, span } of arrows(box, mode, zoom)) {
                const out = Math.max(-span / 2, px / zoom);
                expect(before).toBeCloseTo(out, 6);
                expect(after).toBeCloseTo(out, 6);
            }
    });
    it('go from crease to crease in Manufacture dimensions, drawn as before, and no number moves', () => {
        const still = arrows(box, 'manufacture', 0.7);
        expect(still.map((a) => a.moving)).toEqual([0, 0, 0]);
        const params: BoxParams = { ...box, sizeMode: 'outer' }, result = generateDieline(params), specs = pickBasicDimensions(result, 'outside', params);
        const labels = (list: typeof specs) => createDimensionFabricObjects(list, 'mm', result.overallSize).filter((o) => 'text' in o).map((o) => [o.left, o.top]);
        expect(labels(arrowsInMode(specs, params))).toEqual(labels(specs));
    });
});

it('leaves a box without that rule alone', () => {
    const params: BoxParams = { style: 'mailer', construction: 'corrugated', unit: 'mm', length: 220, width: 160, depth: 70, thickness: 1.5, sizeMode: 'outer' };
    const specs = pickBasicDimensions(generateDieline(params), 'outside', params);
    expect(arrowsInMode(specs, params)).toBe(specs);
});

// Read on Pacdora on 31 December 2026: the pixels from end bar to end bar of the length's, the width's and the height's arrow, at the scale the page showed.
it.each([
    ['184130', ROTATING, 'manufacture', [100.6, 60.6, 21.1], [157.22, 94.71, 32.98]],
    ['184130', ROTATING, 'manufacture', [60, 90, 16], [80.92, 121.38, 21.58]],
    ['184130', ROTATING, 'inner', [400, 60.6, 100], [254.35, 30.38, 56.71]],
    ['184130', ROTATING, 'inner', [60, 60.6, 20], [84.33, 85.26, 22.84]],
    ['184130', ROTATING, 'outer', [400, 90, 16], [512.44, 122.66, 29.61]],
    ['184130', ROTATING, 'outer', [60, 90, 16], [91.54, 132.58, 31.34]],
    ['361030', BOOK, 'manufacture', [500, 400, 42], [132.68, 106.15, 11.15]],
    ['361030', BOOK, 'inner', [184, 104, 42], [86.86, 45.65, 12.67]],
    ['361030', BOOK, 'inner', [500, 400, 42], [122.13, 95.92, 1.54]],
    ['361030', BOOK, 'outer', [500, 400, 42], [143.32, 117.73, 19.72]],
    ['361030', BOOK, 'outer', [120, 80, 42], [75.75, 55.16, 31.81]],
    ['204030', SIX_GRID, 'manufacture', [900, 204, 130], [385.41, 87.36, 55.67]],
    ['204030', SIX_GRID, 'inner', [900, 204, 130], [374.91, 77.91, 47.61]],
    ['204030', SIX_GRID, 'inner', [200, 100, 130], [293, 143, 192.5]],
    ['204030', SIX_GRID, 'outer', [900, 204, 130], [395.66, 97.08, 65.34]],
    ['204030', SIX_GRID, 'outer', [200, 100, 130], [317.14, 162.8, 209.1]],
    ['203010', LOCK_END, 'manufacture', [1200, 204, 102], [365.12, 62.07, 31.04]],
    ['203010', LOCK_END, 'inner', [1200, 204, 102], [355.2, 52.16, 21.08]],
    ['203010', LOCK_END, 'inner', [150, 100, 100], [146.19, 84.44, 82.63]],
] as const)('%s, row %#: the arrows are as long as the page\'s', (_name, box, sizeMode, [length, width, depth], pixels) => {
    const start = { ...box, sizeMode }, sized = { ...start, ...manufactureSize(start, { length, width, depth }, box.measuredEditorStock) };
    const out = { manufacture: 0, inner: -5, outer: 5 }[sizeMode], order = (list: readonly number[]) => [...list].sort((a, b) => b - a);
    // The two lists by length, as ours has the width first on some boxes; the scale is that of the longest arrow.
    const page = order(pixels), scale = (page[0] - 2 * out) / Math.max(...arrows(sized, sizeMode, 1).map((a) => a.span));
    const ours = order(arrows(sized, sizeMode, scale).map(({ span, before, after, moving }) => (span + (moving ? before + after : 0)) * scale));
    ours.forEach((v, i) => expect(Math.abs(v - page[i]), `${v} for ${page[i]} pixels`).toBeLessThan(0.1));
});
