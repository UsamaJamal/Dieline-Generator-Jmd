import readings from '@/fixtures/dielines/flutes-by-size.json';
import { catalogueMeasurement } from '@/lib/dieline/catalogueMeasurements';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, BoxStyle } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { boxStock, flutesFollowSize, LISTED_STYLES } from './boxStock';
import { fitStockToSize, thicknessRange } from './materials';

type Row = [length: number, width: number, depth: number, top: string];
const FLUTES = ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'bb', 'bc', 'ab'];
const LAST: Record<string, string> = { none: '', F: 'f', E: 'e', B: 'b', BE: 'be', A: 'a' };
const upTo = (top: string) => FLUTES.slice(0, FLUTES.indexOf(LAST[top]) + 1);
const box = (style: string, [length, width, depth]: number[], more: object = {}) =>
    ({ style: style as BoxStyle, construction: 'folding', unit: 'mm', length, width, depth, thickness: 0.5, ...more }) as BoxParams;
const on = (params: BoxParams) => FLUTES.filter((f) => boxStock(params, `corrugated-${f}`) === 'on');
const inches = (params: BoxParams): BoxParams => ({ ...params, unit: 'in', length: params.length / 25.4, width: params.width / 25.4, depth: params.depth / 25.4 });

describe.each(Object.entries(readings.boxes))('Pacdora %s: its flutes come and go with the size', (id, { style, rows, ...rest }) => {
    const more = { ...('options' in rest ? { options: rest.options } : {}), ...('preset' in rest ? { measuredPaperPreset: true } : {}) };
    it.each(rows as Row[])('%d x %d x %d mm offers up to %s', (length, width, depth, top) => {
        const params = box(style, [length, width, depth], more);
        expect(on(params)).toEqual(upTo(top));
        expect(on(inches(params))).toEqual(upTo(top));
        expect(boxStock(params, 'corrugated-custom')).toBe(top === 'none' ? 'greyed' : 'on');
        // Its paperboard is greyed at every size on 160161.
        expect(boxStock(params, 'white-400g')).toBe(top === 'none' || id === '160161' ? 'greyed' : 'on');
    });
});

describe.each(Object.entries(readings.same))('Pacdora %s: the same flutes at every size', (_id, [style, top, lengths]) => {
    it('keeps its list', () => {
        for (const length of lengths as number[]) expect(on(box(style as string, [length, 90, 60]))).toEqual(upTo(top as string));
    });
});

it('102010 takes E-flute from 31 mm, 1.5 mm at most, and B from 61', () => {
    const at = (length: number) => box('reverse-tuck', [length, 90, 160], { options: { bottom: 'snap-lock' } });
    expect([30, 31, 60, 61, 165, 210, 211].map((l) => on(at(l)).pop() ?? '')).toEqual(['', 'e', 'e', 'b', 'be', 'be', 'a']);
    expect(thicknessRange(at(60), 'corrugated-custom')).toEqual({ min: 0.8, max: 1.5, fixed: false });
});

it('leaves the boxes of the same styles that were not read alone', () => {
    for (const [style, options] of [
        ['reverse-tuck', undefined], ['reverse-tuck', { bottom: 'snap-lock', partyFavor: true }], ['reverse-tuck', { bottom: 'snap-lock', buttonholeFaceCream: true }],
        ['reverse-tuck', { bottom: 'tuck', bodyLotion: true }], ['reverse-tuck', { cosmeticsJar: true }], ['polygon', { sides: 6 }],
        ['flip-top', undefined], ['lid-base', undefined], ['hinged-lid-tray', undefined], ['folding-display', undefined], ['mailer', undefined], ['roll-lid-base', undefined],
    ] as const) {
        const small = box(style, [40, 40, 20], { options }), large = box(style, [400, 400, 200], { options });
        expect(flutesFollowSize(small), style).toBe(false);
        expect(on(small), style).toEqual(on(large));
    }
});

it('leaves 128091, drawn in the style of 128150, alone', () => {
    expect(flutesFollowSize(box('gift-drawer-insert', [300, 100, 160], { giftTrayDrawer128091: true }))).toBe(false);
    expect(flutesFollowSize(box('gift-drawer-insert', [120, 60, 160]))).toBe(false);
});

describe('a size edit in the editor', () => {
    const edit = (params: BoxParams, material: string, size: Partial<BoxParams>) => {
        const store = useEditorStore.getState();
        store.setSource({ kind: 'parametric', params });
        useEditorStore.setState(({ design }) => ({ design: { ...design, material, source: { kind: 'parametric', params } } }));
        useEditorStore.getState().updateParams(size);
        const { design } = useEditorStore.getState();
        return [design.material, design.source.kind === 'parametric' && design.source.params.thickness];
    };

    it('does not leave a greyed flute on the box', () => {
        const big = box('flip-top-easy', [250, 150, 100], { thickness: 5 });
        expect(edit(big, 'corrugated-a', { length: 200 })).toEqual(['corrugated-c', 4]);
        expect(edit(big, 'corrugated-a', { length: 100 })).toEqual(['corrugated-b', 3]);
        expect(edit(big, 'corrugated-a', { length: 50 })[0]).toBe('corrugated-n');
        expect(edit(big, 'corrugated-a', { length: 40 })).toEqual(['white-350g', 0.5]);
    });

    it('keeps a stock that still fits, and every paper', () => {
        const params = box('flip-top-easy', [250, 150, 100], { thickness: 3 });
        expect(edit(params, 'corrugated-b', { length: 100 })).toEqual(['corrugated-b', 3]);
        const paper = { ...params, thickness: 0.7 };
        expect(edit(paper, 'white-custom', { length: 50 })).toEqual(['white-custom', 0.7]);
    });

    it('does nothing on a box whose menu does not follow its size', () => {
        const params = box('hex-lid-base', [40, 40, 45], { thickness: 1 });
        expect(fitStockToSize(params, 'corrugated-n')).toEqual({ params, material: 'corrugated-n' });
    });
});

/**
 * The styles of 31 December 2026 read at their default size only, or whose sizes are handled elsewhere (MENU_RULES,
 * MENU_BY_SIZE, a limit of their own in boxStock.ts). Add a style only if one of these is true for it.
 */
const DEFAULT_SIZE_ONLY = [
    'ampoule-lock-top', 'flip-top-fixed', 'gift-sleeve-128024', 'rotating-gift', // by their own rules in boardRange.ts
    'gusseted-polygon-tube', // 181230: the same menu at all four sizes read
    'hanging-flip-top-window', 'fefco-0471', 'flip-top-folio', 'fefco-0429', 'roll-lid-base', // the last: 161012; 160160 is read
    'reverse-tuck', 'hanging-display', 'hook-window', 'fish-hang', 'straight-tuck', 'seal-end',
    'auto-bottom', 'polygon', 'burger', 'gable', 'fefco-0217', 'fefco-0300',
    'fefco-0331', 'tray-handles', 'house-gift', 'gift-box-with-window', 'sleeve', 'drawer',
    'lid-base', 'pillow', 'cube', 'macaron', 'hexagon-tuck-variation', 'tuck-lid',
    'tuck-lid-110090', 'christmas-heart-112060', 'barbie-favor-112100', 'tuck-roof-type', 'tuck-tongue-inserts', 'tuck-bottom-buckles',
    'tuck-auto-lock-bottom', 'cake-bag', 'cake-handle', 'tuck-end-handle', 'slide-square-gift', 'gift-sleeve',
    'sleeve-tuck-front', 'tuck-round-lock', 'tuck-snap-lock', 'back-open-auto-lock', 'shopping-bag', 'tray',
    'self-lock-tray', 'four-corner-tray', 'hinged-lid-tray', 'carry-handle', 'flip-top', 'flip-top-gift',
    'double-snap-lock', 'inserts-dividers', 'flip-top-insert', 'flip-top-renovate', 'flip-top-rectangle-150083', 'octagon-flip-top',
    'display', 'tuck-top-display', 'insert', 'insert-support', 'insert-tuck', 'insert-covered',
    'insert-divider', 'divider-folds', 'divider-monolithic', 'square-mailer', 'folding-display', 'ribbon-tray',
    'heart-lock', 'front-open', 'tree-holiday', 'flower-lid-base', 'four-sided-corner-flip-top', 'square-lid-base',
    'double-ears-lid-base', 'polygonal-lid-181220', 'flip-top-handle', 'buckle-lock-mailer', 'rhombus-lid-base-111100', 'magnet-flip-top-151040',
    'mailer', 'rsc', 'full-overlap', 'half-slotted', 'five-panel-folder', 'fefco-0409',
    'fefco-0421',
];

it('160160 keeps its rule when the customer edits its size in the editor', () => {
    const preset = catalogueMeasurement({ style: 'roll-lid-base', length: 361, width: 261, depth: 52, thickness: 1.5, unit: 'mm', construction: 'folding' } as BoxParams, 'board-game-box-with-lid')!;
    useEditorStore.getState().setSource({ kind: 'parametric', params: preset.params });
    useEditorStore.getState().updateParams({ length: 100 });
    const { source } = useEditorStore.getState().design;
    expect(source.kind === 'parametric' && on(source.params).pop()).toBe('e');
});

describe('a box added later', () => {
    it('without a list of its own follows its size like most boxes', () => {
        const next = (length: number) => box('not-made-yet', [length, 90, 60]);
        expect([40, 41, 61, 161, 211].map((l) => on(next(l)).pop() ?? '')).toEqual(['', 'f', 'b', 'be', 'a']);
        expect(fitStockToSize({ ...next(50), thickness: 3 }, 'corrugated-b').material).toBe('corrugated-n');
        expect(on(box('long-sleeve-drawer', [40, 90, 60]))).toEqual([]);
        expect(boxStock(box('long-sleeve-drawer', [40, 90, 60]), 'corrugated-b')).toBeNull();
    });

    it('with a list in STOCK is also read at other sizes', () => {
        const same = Object.values(readings.same).map(([style]) => style as string);
        const missing = LISTED_STYLES.filter((style) => !DEFAULT_SIZE_ONLY.includes(style) && !same.includes(style)
            && !flutesFollowSize(box(style, [120, 100, 100])));
        expect(missing, 'read its material menu on Pacdora at several sizes: add it to RULES in lib/dieline/boardRange.ts, to "same" in flutes-by-size.json, or to DEFAULT_SIZE_ONLY if another rule handles it').toEqual([]);
    });
});
