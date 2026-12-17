import { describe, expect, it } from 'vitest';
import type { BoxParams, BoxStyle, FlapKey, FlapSizes } from '../../types/design';
import { clashesAt, rubbing, summariseClashes } from '../three/foldCollisions';
import { area, bounds, flapFields, flapGroups, flapLabel, generateDieline, resetFlaps, resolveFlaps, signedArea, union } from './index';

const box = (style: BoxStyle, length: number, width: number, depth: number, thickness: number, options?: BoxParams['options']): BoxParams => ({
    ...{ style, length, width, depth, thickness, unit: 'mm', construction: 'folding' },
    ...(options ? { options } : {}),
});

/** The boxes at the size Pacdora shows them in, with its numbers. Null: Pacdora has no flap details on it. */
const BOXES: Record<string, { params: BoxParams; overall: [number, number] | null; flaps: FlapSizes }> = {
    'full overlap (200030)': {
        params: box('full-overlap', 434, 214, 282, 3),
        overall: [1339, 702],
        flaps: { glue: 45, glueAngle: 15, flapMain: 212, flapSide: 214, flapSideBottom: 214, slot: 6, foldOffset: 2, bleed: 5 },
    },
    'half slotted (201010)': {
        params: box('half-slotted', 434, 214, 274, 3),
        overall: [1340, 382],
        flaps: { glue: 45, glueAngle: 15, flapMain: 108, flapSide: 110, foldOffset: 2, bleed: 5 },
    },
    'five panel folder (151011)': {
        params: box('five-panel-folder', 300, 200, 50, 1.5),
        overall: [400, 527.25],
        flaps: { lidDepth: 202.3, lidFlap: 25, cornerFlap: 51.5, slotRadius: 1.5, foldOffset: 1.5 },
    },
    'four corner tray (120100)': {
        params: box('four-corner-tray', 305, 202, 61, 1.5),
        overall: [427, 324],
        flaps: { tab: 62.5, tabAngle: 3, tabRadius: 5, thumbWidth: 15, thumbDepth: 7.5, foldOffset: 1.5, foldAngle: 45, slotRadius: 1.5 },
    },
    'seal end (116011)': {
        params: box('seal-end', 120.6, 60.6, 160.6, 0.5),
        overall: [377.9, 306.2],
        flaps: { roof: 42, ridge: 20, ridgeTab: 20, closureAngle: 3, closureRadius: 6, dustAngle: 8, dustRadius: 6, glue: 16, glueAngle: 15, roofGlue: 16, bleed: 5 },
    },
    'popcorn (112910)': {
        params: box('popcorn', 64, 64, 106, 0.5),
        overall: [319.495, 170.838],
        flaps: { glue: 16, glueAngle: 15, topFront: 77, topSide: 77, notchDepth: 16, sideTab: 16, sideTabReach: 6, sideTabRadius: 6, tongueRadius: 5 },
    },
    'flip top gift (15001103)': {
        params: box('flip-top-gift', 304, 304, 101, 1.5),
        overall: [911, 721],
        flaps: { cornerFlap: 122, gapWidth: 3, gapHeight: 3, gapRadius: 1.5, lockCount: 2, slot: 61, lockSpacing: 122, slotRadius: 2.5, innerWall: 102.5, innerBody: 98.75, innerSetback: 1.5, lidFlap: 99.5, dustAngle: 20, dustRadius: 15, backAngle: 19, rootRadius: 1.5, stepRadius: 1, wing: 87, wingRadius: 22, bleed: 5 },
    },
    'open square mailer (15001001)': {
        params: box('square-mailer', 150, 150, 50, 1.5),
        overall: [363, 450],
        flaps: { cornerFlap: 60, gapWidth: 3, gapHeight: 3, gapRadius: 1.5, lockCount: 2, slot: 30, lockSpacing: 60, slotRadius: 2.5, innerWall: 51.5, innerBody: 47.75, innerSetback: 1.5, lidFlap: 48.5, dustAngle: 20, dustRadius: 15, backAngle: 19, rootRadius: 1.5, stepRadius: 1, wing: 41, wingRadius: 11, bleed: 5 },
    },
    'flip top with insert (150170)': {
        params: box('flip-top-insert', 313, 202, 62, 1.5),
        overall: [574, 850],
        flaps: { cornerFlap: 81, gapWidth: 3, gapHeight: 3, gapRadius: 1.5, lockCount: 2, slot: 40, lockSpacing: 80, slotRadius: 2.5, innerWall: 63.5, innerBody: 59.75, lidFlap: 60.5, dustAngle: 20, dustRadius: 15, rootRadius: 1.5, stepRadius: 1, wing: 52, wingRadius: 13, bleed: 5, lockTab: 39, linerRadius: 12, linerStrip: 15, linerAngle: 15, linerEndAngle: 15, linerHeight: 120, linerLength: 236, linerWall: 58, linerStripLength: 177, linerThumb: 10, linerThumbDepth: 10 },
    },
    'board game (160160)': {
        params: box('roll-lid-base', 361, 261, 52, 1.5),
        overall: [1258, 532],
        flaps: { slot: 3, cornerFlap: 53, endFlap: 52, lidCornerFlap: 56, lidEndFlap: 52, shoulder: 5, tab: 15, lidTab: 15, lidDepth: 55, foldOffset: 1, partGap: 20, bleed: 5 },
    },
    'gift sleeve (128022)': {
        params: box('gift-sleeve', 200.6, 110.6, 51, 0.5),
        overall: [676.7, 418.7],
        flaps: { wing: 34, hookRadius: 3, hookHeight: 18, hookTopRadius: 4, hookLength: 15, slotRadius: 0.5, outerLength: 203.1, outerWidth: 112.6, outerHeight: 53, glue: 16, glueAngle: 15, tab: 15, tabAngle: 20, tabStep: 0.5, endFlap: 15, shoulder: 10, foldOffset: 0.5, bleed: 3 },
    },
    'box with lid (160024)': {
        params: box('lock-lid-base', 302, 302, 251, 1.5),
        overall: [1295, 804],
        flaps: { tab: 25, lockLength: 50, tabTopRadius: 6, tabRadius: 16, slitRadius: 9, lidTab: 26, lidTabWidth: 28, lidTabTopRadius: 6, lidSlitRadius: 9, lidTabRadius: 17, cornerFlap: 75.5, lidDepth: 84, lidCornerFlap: 77, foldOffset: 1.5, bleed: 5 },
    },
    'easy flip top (152210)': {
        params: box('flip-top-easy', 100.6, 150.6, 101.1, 0.5),
        overall: [527, 349.8],
        flaps: { wing: 18.8, tab: 12, tabStep: 0.5, tabRadius: 2, notchWidth: 2, tuckRadius: 12.5, baseRadius: 0.5, baseRaise: 0.3, dustGap: 3.5, dustRelief: 0.65, dustFoot: 3.5, wingNotch: 9.05, wingRadius: 3.2, cornerRadius: 25.2, foldOffset: 0.5, bleed: 3 },
    },
    'hexagon with lid (161080)': {
        params: box('hex-lid-base', 61.6, 61.6, 45.6, 0.5),
        overall: [294.15, 629.19],
        flaps: { tab: 12, tabAngle: 30, innerWall: 45.1, cornerFlap: 26, lidDepth: 40.6, lidInnerWall: 40.1, lidCornerFlap: 27, lidTab: 12, innerRelief: 2, foldOffset: 0.5, partGap: 20, bleed: 5 },
    },
    'cake paper bag (18022001)': {
        params: box('cake-bag', 160, 100.6, 100.6, 0.5),
        overall: [361.2, 407.55],
        flaps: { glue: 13, glueAngle: 15, handleWidth: 80, handleHeight: 20, handleRadius: 7, handleTop: 20, handleCorner: 6, bleed: 5 },
    },
    'cake box with window (11229001)': {
        params: box('cake-gable', 220, 110, 120, 0.5),
        overall: [684.5, 315.5],
        flaps: { glue: 25, glueAngle: 15, notchDepth: 22, shoulder: 55, sideTab: 22, lockOffset: 0, sideTabRadius: 6, tongueRadius: 6, baseRadius: 0.5, baseRaise: 0.3, ridge: 55, hookRadius: 11, handleWidth: 73, handleHeight: 28, tabAngle: 35, rootRadius: 0.25, handleRadius: 9, slitRadius: 0.5, handleTop: 20, tabTopRadius: 18, slot: 3, closureAngle: 30, bleed: 3 },
    },
    'cube folding box (101612)': {
        params: box('cube', 100.6, 100.6, 91.6, 0.5),
        overall: [417.9, 305.2],
        flaps: { flapMain: 96, innerGap: 1, innerFoot: 3, closureAngle: 3, innerRadius: 3, closure: 100, outerRadius: 3, flapSide: 33, dustFoot: 3.5, dustGap: 2, dustAngle: 0, dustRadius: 3, glue: 16, glueAngle: 15, wing: 91.1, innerChamfer: 20, tuck: 20, tuckRadius: 10, lidTab: 13, tongueRise: 1.5, lidTabWidth: 25, tongueShoulder: 27.5, tongueTip: 22, slotLength: 26.5, slitLength: 0.5, slotHeight: 1, lidTabRadius: 4, tongueRadius: 1, thumbRadius: 8, thumbDepth: 8, foldOffset: 0.5, secondOffset: 1, cornerRadius: 0.5, bleed: 3 },
    },
    'roofing cord (112047)': {
        params: box('cord-gable', 70, 50, 60, 0.5),
        overall: [252.5, 152.5],
        flaps: { glue: 13, glueAngle: 15, roof: 40, ridge: 13.5, gableHeight: 30, roofGlue: 15, cordSpacing: 28, cordRadius: 2, notchWidth: 24, notchDepth: 14, sideTab: 10, tabAngle: 15, sideTabRadius: 4, tongueRadius: 4, lockGap: 0.5, bleed: 5 },
    },
    'auto bottom (10501002)': {
        params: box('auto-bottom', 120.6, 60.6, 161.6, 0.5),
        overall: [377.9, 285.25],
        flaps: { glue: 16, glueAngle: 15, tuck: 15, dust: 38, autoHook: 18, autoAngle: 5, autoStep: 4, autoRadius: 4, autoTabGap: 2, autoSideAngle: 20 },
    },
    'bakery window': {
        params: box('hinged-lid-tray', 200, 150, 51, 0.5, { window: true }),
        overall: null,
        flaps: { lidTab: 25, lidTabWidth: 50, lidTabRadius: 8, wing: 30, platform: 26, legAngle: 15, bleed: 3 },
    },
    'hang tab window': {
        // With Pacdora's tuck and dust flaps, as a tuck box that is given a hang tab has.
        params: { ...box('reverse-tuck', 100, 40, 140, 0.4, { hangTab: true, window: true }), flapSizes: { standard: true } },
        overall: null,
        flaps: { hangTab: 42, hangHoleWidth: 32, hangHoleHeight: 8 },
    },
};

const keysOf = (p: BoxParams): FlapKey[] => flapGroups(p).flatMap((g) => [g.size, ...g.more.map((f) => f.key)]);
const set = (p: BoxParams, flapSizes: FlapSizes): BoxParams => ({ ...p, flapSizes: { ...(p.flapSizes?.standard ? { standard: true } : {}), ...flapSizes } });

/** No panel over another on the sheet, and every point a number. */
function expectSound(p: BoxParams, label: string) {
    const { panels, bleedPath } = generateDieline(p);
    for (const panel of panels) for (const q of panel.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y), `${label}: ${panel.id}`).toBe(true);
    expect(bleedPath, label).not.toContain('NaN');
    // A piece of a wall standing in a hole of it (a lock's corner) is counted with the wall.
    // So are the doors cut in an insert.
    const island = (q: (typeof panels)[number]) => /^(door|ledge)-(left|right)$|^strip-(left|right)-(top|foot)$/.test(q.id) || q.faceOf === q.parentId && !!q.faceOf && panels.some((w) => w.id === q.parentId && w.holes?.some((h) => area(h) === area(q.polygon)));
    const total = panels.reduce((s, q) => s + (island(q) ? 0 : area(q.polygon)), 0);
    const merged = Math.abs(union(panels.map((q) => q.polygon)).reduce((s, q) => s + signedArea(q), 0));
    expect(Math.abs(merged - total), `${label}: overlap`).toBeLessThan(1);
}
/** Other sizes of the box: the limits have to hold on each. */
const sizes = (p: BoxParams): [string, BoxParams][] => [
    ['reference', p],
    ['flat', { ...p, depth: Math.max(25, p.depth * 0.4) }],
    ['tall', { ...p, depth: p.depth * 2 }],
    ['small', { ...p, length: p.length * 0.5, width: p.width * 0.5, depth: p.depth * 0.5 }],
    ['large', { ...p, length: p.length * 1.8, width: p.width * 1.8, depth: p.depth * 1.5 }],
    ['narrow', { ...p, width: p.width * 0.6 }],
    ['short', { ...p, length: p.width * 1.05 }],
];

describe.each(Object.entries(BOXES))('flap sizes: %s', { timeout: 30_000 }, (_name, { params, overall, flaps }) => {
    it("has Pacdora's sheet size and flaps", () => {
        if (overall) {
            const { width, height } = generateDieline(params).overallSize;
            expect(width).toBeCloseTo(overall[0], 1);
            expect(height).toBeCloseTo(overall[1], 1);
        }
        const fields = flapFields(params);
        for (const [key, value] of Object.entries(flaps)) expect(fields[key as FlapKey].value, key).toBeCloseTo(value as number, 1);
        expect(keysOf(params)).toEqual(expect.arrayContaining(Object.keys(flaps)));
    });

    it('names every size and has limits around it', () => {
        const keys = keysOf(params);
        expect(new Set(keys).size).toBe(keys.length);
        for (const key of keys) {
            const f = flapFields(params)[key];
            expect(flapLabel(params, key), key).not.toBe('');
            expect(f.min, key).toBeLessThanOrEqual(f.value);
            expect(f.max, key).toBeGreaterThanOrEqual(f.value);
        }
    });

    it.each(sizes(params))('changes nothing but what is set: %s', (_size, p) => {
        const before = generateDieline(p).panels;
        const after = generateDieline(set(p, { bleed: 4 }));
        expect(after.bleed).toBe(4);
        after.panels.forEach((panel, i) => {
            const [a, b] = [bounds([before[i].polygon]), bounds([panel.polygon])];
            for (const edge of ['minX', 'maxX', 'minY', 'maxY'] as const) expect(Math.abs(a[edge] - b[edge]), `${panel.id} ${edge}`).toBeLessThan(0.05);
            // Rounds may be drawn with more points.
            expect(Math.abs(area(before[i].polygon) - area(panel.polygon)), panel.id).toBeLessThan(0.002 * area(panel.polygon) + 1);
        });
        expect(resetFlaps(set(p, { bleed: 4 }))).toEqual(p.flapSizes);
    });

    it.each(sizes(params).slice(0, 2))('draws every size, at its least and its most: %s', (_size, p) => {
        const drawn = (q: BoxParams) => JSON.stringify([generateDieline(q).cutPath, generateDieline(q).creasePaths, generateDieline(q).solidCreasePaths, generateDieline(q).bleedPath]);
        const own = drawn(p);
        for (const key of keysOf(p)) {
            const { min, max, value } = flapFields(p)[key];
            for (const v of [min, max]) {
                const q = set(p, { [key]: v });
                expect(resolveFlaps(q)[key], key).toBeCloseTo(v, 0);
                expectSound(q, `${key} = ${v}`);
                if (Math.abs(v - value) > 0.5) expect(drawn(q), `${key} = ${v} is not drawn`).not.toBe(own);
            }
        }
    }, 120_000);

    it.each(sizes(params))('stays sound and shuts with all sizes at their least or most: %s', (_size, p) => {
        const own = summariseClashes(clashesAt(generateDieline(p).panels, 1, rubbing(p))).map((c) => c.split(' (')[0]);
        for (const end of ['min', 'max'] as const) {
            let q = p;
            for (const key of keysOf(p)) q = set(q, { ...q.flapSizes, [key]: flapFields(q)[key][end] });
            expectSound(q, end);
            const clashes = summariseClashes(clashesAt(generateDieline(q).panels, 1, rubbing(q))).filter((c) => !own.includes(c.split(' (')[0]));
            expect(clashes, end).toEqual([]);
        }
    });

    it('reads the same in inches', () => {
        const inch = (v: number) => Math.round((v / 25.4) * 10000) / 10000;
        const p: BoxParams = { ...params, unit: 'in', length: inch(params.length), width: inch(params.width), depth: inch(params.depth), thickness: inch(params.thickness) };
        const [a, b] = [bounds(generateDieline(params).panels.map((q) => q.polygon)), bounds(generateDieline(p).panels.map((q) => q.polygon))];
        expect(b.width).toBeCloseTo(a.width, 1);
        expect(b.height).toBeCloseTo(a.height, 1);
    });
});

describe('flap sizes of the other boxes', () => {
    it('are not offered where the box has none', () => {
        for (const style of ['drawer', 'hinged-lid-tray', 'tuck-top-display', 'rigid-lid-base'] as const) expect(flapGroups(box(style, 200, 150, 50, 0.5))).toEqual([]);
    });

    it('leans the popcorn walls by the opening, with the foot level', () => {
        const p = set(box('popcorn', 64, 64, 106, 0.5), { topFront: 100, topSide: 64 });
        const front = generateDieline(p).panels.find((q) => q.id === 'front')!;
        expect(bounds([front.polygon]).width).toBeCloseTo(100, 2);
        // The side walls are straight, so the front stands upright.
        expect(front.lean).toBeCloseTo(0, 5);
    });
});

/** The boards Pacdora offers for these boxes, mm: N, F, E, B, C, BE and A flute (components/editor/MaterialPicker.tsx). */
const FLUTE_MM = [0.8, 0.9, 1.5, 3, 4, 4.5, 5];
describe.each([
    ['gift sleeve (128022)', 6],
    ['box with lid (160024)', 7],
    ['easy flip top (152210)', 4],
    ['cube folding box (101612)', 4],
    ['open square mailer (15001001)', 4],
    ['flip top with insert (150170)', 7],
    ['cake box with window (11229001)', 7],
] as const)('in flute: %s', (name, count) => {
    it.each(FLUTE_MM.slice(0, count))('is sound and shuts in %s mm', (thickness) => {
        const p = { ...BOXES[name].params, thickness };
        expectSound(p, `${thickness} mm`);
        expect(summariseClashes(clashesAt(generateDieline(p).panels, 1, rubbing(p)))).toEqual([]);
    });
});
