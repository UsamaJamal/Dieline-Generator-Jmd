import { convertFlaps, flapFields, flapGroups, generateDieline } from '@/lib/dieline';
import { pathLines } from '@/lib/dieline/pacdoraReading';
import type { BoxParams, BoxStyle } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { formatDimension, pickBasicDimensions, readableDimensionFont } from './dielineAnnotations';
import { flapMarks, type FlapMark } from './flapAnnotations';

const box = (style: BoxStyle, length: number, width: number, depth: number, thickness: number, options?: BoxParams['options']): BoxParams => ({
    ...{ style, length, width, depth, thickness, unit: 'mm', construction: 'folding', options },
});
const BOXES: [string, BoxParams][] = [
    ['full overlap', box('full-overlap', 434, 214, 282, 3)],
    ['half slotted', box('half-slotted', 434, 214, 274, 3)],
    ['shipping box', box('rsc', 300, 200, 150, 3)],
    ['five panel folder', box('five-panel-folder', 400, 120, 80, 3)],
    ['four corner tray', box('four-corner-tray', 180, 120, 50, 1.5)],
    ['seal end', box('seal-end', 120, 80, 150, 0.4)],
    ['popcorn', box('popcorn', 64, 64, 106, 0.5)],
    ['flip top gift', box('flip-top-gift', 304, 304, 101, 1.5)],
    ['folding display', box('folding-display', 300, 200, 60, 0.5)],
    ['folding display, B flute', box('folding-display', 300, 200, 60, 3)],
    ['square mailer', box('square-mailer', 150, 150, 50, 1.5)],
    ['cake box with window', box('cake-gable', 220, 110, 120, 0.5)],
    ['flip top with insert', box('flip-top-insert', 313, 202, 62, 1.5)],
    ['double door open luxury', { ...box('rigid-double-door-open', 120, 100, 40, 1.5), construction: 'rigid' }],
    ['hexagon with lid', box('hex-lid-base', 61.6, 61.6, 45.6, 0.5)],
    ['board game', box('roll-lid-base', 361, 261, 52, 1.5)],
    ['gift sleeve', box('gift-sleeve', 200.6, 110.6, 51, 0.5)],
    ['box with lid', box('lock-lid-base', 302, 302, 251, 1.5)],
    ['easy flip top', box('flip-top-easy', 100.6, 150.6, 101.1, 0.5)],
    ['cake bag', box('cake-bag', 160, 100.6, 100.6, 0.5)],
    ['cube', box('cube', 100.6, 100.6, 91.6, 0.5)],
    ['roofing cord', box('cord-gable', 70, 50, 60, 0.5)],
    ['tray box with ribbon holes', box('ribbon-tray', 121, 123, 83, 1)],
    ['square box', box('square-box', 60, 60, 60, 0.5)],
    ['lock-end, two tabs', box('lock-end', 322, 204, 102, 3)],
    ['lock-end, one tab', box('lock-end', 100, 97, 20.5, 1)],
    ['lock-end, low', box('lock-end', 322, 100, 22, 3)],
    ['lock-end, smallest', box('lock-end', 40.6, 40.6, 20.3, 0.5)],
    ['lock-end, thick board', box('lock-end', 800, 500, 300, 10)],
    ['lock-end, three tabs', box('lock-end', 600, 400, 200, 5)],
    ['flip top fixed', box('flip-top-fixed', 333, 101, 41, 1.5)],
    ['flip top fixed, small', box('flip-top-fixed', 100, 60, 25, 0.5)],
    ['flip top fixed, large', box('flip-top-fixed', 1000, 500, 250, 4)],
    ['gift sleeve 128024, default', box('gift-sleeve-128024', 200.6, 110.6, 50.6, 0.5)],
    ['gift sleeve 128024, smallest', box('gift-sleeve-128024', 60.6, 40.6, 20.6, 0.5)],
    ['gift sleeve 128024, low', box('gift-sleeve-128024', 2000, 2000, 20.6, 0.5)],
    ['gift sleeve 128024, long and narrow', box('gift-sleeve-128024', 2000, 40.6, 20.6, 0.5)],
    ['gift sleeve 128024, large', box('gift-sleeve-128024', 600, 400, 200, 0.5)],
    ['gift sleeve 128024, thick board', box('gift-sleeve-128024', 200.6, 110.6, 50.6, 1.5)],
    ['gift sleeve 128024, low in thick board', box('gift-sleeve-128024', 2000, 2000, 22, 1.5)],
    ['gift sleeve 128024, smallest in thick board', box('gift-sleeve-128024', 62, 42, 22, 1.5)],
    ['ampoule lock top', box('ampoule-lock-top', 50, 50, 70, 0.5)],
    ['ampoule lock top, smallest', box('ampoule-lock-top', 40.6, 20.6, 20.6, 0.5)],
    ['ampoule lock top, long and narrow', box('ampoule-lock-top', 300, 31, 100, 0.5)],
    ['auto bottom', box('auto-bottom', 100, 60, 140, 0.4)],
    ['bakery', box('hinged-lid-tray', 200, 150, 51, 0.5, { window: true })],
    ['hanging window', box('reverse-tuck', 100, 40, 140, 0.4, { hangTab: true, window: true })],
    ['heart lid 110090', box('tuck-lid-110090', 164, 164, 270, 0.5)],
    ['christmas heart 112060', box('christmas-heart-112060', 120, 120, 120, 0.5)],
    ['flower lid 163020', box('flower-lid-base', 100.6, 100.6, 100.6, 0.5)],
    ['heart lid 110090', box('tuck-lid-110090', 164, 164, 270, 0.5)],
    ['barbie favor 112100', box('barbie-favor-112100', 150, 93, 350, 0.5)],
    ['double ears lid 161013', box('double-ears-lid-base', 202.6, 201.6, 40.6, 0.5)],
];
const inches = (p: BoxParams): BoxParams => {
    const to = (v: number) => Math.round((v / 25.4) * 10000) / 10000;
    return { ...p, unit: 'in', length: to(p.length), width: to(p.width), depth: to(p.depth), thickness: to(p.thickness), ...(p.flapSizes ? { flapSizes: convertFlaps(p.flapSizes, 'mm', 'in') } : {}) };
};

/** Pairs of numbers that lie over each other. */
function overlaps(marks: FlapMark[], font: number, bare = false): string[] {
    // A box may draw a number smaller, in the wider letters small numbers are drawn in; 150440 bare, 1.4 times its font, without a label round it.
    const size = (m: FlapMark) => (bare
        ? { w: m.text.length * 0.58 * 1.4 * m.font!, h: 0.72 * 1.4 * m.font! }
        : m.thin && m.font
        ? { w: (m.text.length * 0.58 * 0.708 * m.font) / 0.6 + (0.54 * m.font) / 0.6, h: m.font * 1.45 }
        : { w: m.text.length * 0.58 * font + 0.9 * font, h: font * 1.45 });
    const out: string[] = [];
    marks.forEach((a, i) =>
        marks.slice(i + 1).forEach((b) => {
            const [p, q] = [size(a), size(b)];
            if (Math.abs(a.at.x - b.at.x) < (p.w + q.w) / 2 - 0.5 && Math.abs(a.at.y - b.at.y) < (p.h + q.h) / 2 - 0.5) out.push(`${a.key} × ${b.key}`);
        }),
    );
    return out;
}

describe.each(BOXES)('numbers on the dieline: %s', (_name, mm) => {
    it.each(['mm', 'in'] as const)('shows every size, none over another (%s)', { timeout: 120_000 }, (unit) => {
        const p = unit === 'mm' ? mm : inches(mm);
        const result = generateDieline(p);
        const { width, height } = result.overallSize;
        const font = Math.max(6, Math.max(width, height) * 0.029);
        for (const side of ['outside', 'inside'] as const) {
            for (const focus of [null, ...flapGroups(p).map((g) => g.key)]) {
                const marks = flapMarks(result, p, side, focus);
                const group = flapGroups(p).find((g) => g.key === focus);
                expect(marks.map((m) => m.key)).toEqual(group ? [group.size, ...group.more.map((f) => f.key)] : flapGroups(p).map((g) => g.size));
                for (const m of marks) {
                    for (const q of [m.at, m.to, m.line?.a, m.line?.b]) if (q) expect(Number.isFinite(q.x) && Number.isFinite(q.y), m.key).toBe(true);
                    // On the sheet, or just beside it.
                    expect(m.at.x, m.key).toBeGreaterThan(-font * 7);
                    expect(m.at.x, m.key).toBeLessThan(width + font * 7);
                    expect(m.at.y, m.key).toBeGreaterThan(-font * 3);
                    expect(m.at.y, m.key).toBeLessThan(height + font * 3);
                }
                expect(overlaps(marks, font, p.style === 'flip-top-fixed'), `${side} ${focus}`).toEqual([]);
            }
        }
    });

    it('mirrors the inside', () => {
        const result = generateDieline(mm);
        for (const g of flapGroups(mm).filter((v) => !['tuck', 'dust'].includes(v.key))) {
            const [out, inside] = (['outside', 'inside'] as const).map((side) => flapMarks(result, mm, side, g.key)[0]);
            expect(inside.at.x).toBeCloseTo(result.overallSize.width - out.at.x, 1);
        }
    });
});

describe('110090 Flap Details blue labels', () => {
    const p = box('tuck-lid-110090', 164, 164, 270, 0.5);
    const result = generateDieline(p);

    it('lists every flap field in Details, Pacdora order', () => {
        expect(flapGroups(p).map((g) => [g.label, g.size, ...g.more.map((f) => f.key)])).toEqual([
            ['Lid flap', 'lidFlap', 'lidTab'],
            ['Tuck flap', 'tuck'],
            ['Bottom flap', 'dust'],
            ['Centre slit width', 'slotWidth', 'slitLength'],
            ['Flap relief', 'relief'],
            ['Glue flap', 'glue', 'glueAngle'],
            ['Bleed', 'bleed'],
        ]);
    });

    it('shows plain blue numbers on their own flaps, angle with °', () => {
        const all = flapGroups(p).flatMap((g) => flapMarks(result, p, 'outside', g.key));
        expect(Object.fromEntries(all.map((m) => [m.key, m.text]))).toEqual({
            lidFlap: '82', lidTab: '62', tuck: '103', dust: '115', slotWidth: '3',
            slitLength: '40', relief: '0.5', glue: '25', glueAngle: '15°', bleed: '3',
        });
        // reference = plain blue text, no chip (flapMarkObjects), thin blue arrows.
        for (const m of all) expect([m.reference, m.thin], m.key).toEqual([true, true]);
        const at = Object.fromEntries(all.map((m) => [m.key, m.at]));
        expect(at.lidTab.y).toBeLessThan(62); // on the heart, above the lid
        expect(at.lidFlap.y).toBeGreaterThan(62); // on the lid flap below it
        expect(at.tuck.y).toBeLessThan(144); // top tuck row
        expect(at.dust.y).toBeGreaterThan(414); // bottom closure row
        expect(at.glue.x).toBeLessThan(25); // inside the glue flap
        expect(at.bleed.x).toBeGreaterThan(result.overallSize.width); // beside the sheet edge
    });
});
describe('112100 Flap Details blue labels', () => {
    it('shows plain blue G/W2/RW/K1/slot/bleed numbers on their own flaps', { timeout: 120_000 }, () => {
        const p = box('barbie-favor-112100', 150, 93, 350, 0.5);
        const result = generateDieline(p);
        const all = flapGroups(p).flatMap((g) => flapMarks(result, p, 'outside', g.key));
        expect(Object.fromEntries(all.map((m) => [m.key, m.text]))).toEqual({
            glue: '16', glueAngle: '15°', lidFlap: '46', handleRadius: '56',
            notchDepth: '22', slotWidth: '3', bleed: '3',
        });
        for (const m of all) expect([m.reference, m.thin], m.key).toEqual([true, true]);
        const at = Object.fromEntries(all.map((m) => [m.key, m.at]));
        expect(at.handleRadius.y).toBeLessThan(150); // on the handle ring, above the walls
        expect(at.lidFlap.y).toBeLessThan(150); // on the handle base flap
        expect(at.slotWidth.x).toBeLessThan(92.5); // on the tall side flap
        expect(at.notchDepth.y).toBeGreaterThan(500); // bottom closure row
        expect(at.glue.x).toBeGreaterThan(485.5); // inside the glue flap
    });
});
describe('flower lid 163020 flap details labels', () => {
    it('shows petal depth/radius, corner flap, gap and bleed with arrows spanning the set sizes', { timeout: 120_000 }, () => {
        const p = box('flower-lid-base', 100.6, 100.6, 100.6, 0.5);
        const marks = flapMarks(generateDieline(p), p, 'outside', null);
        expect(marks.map((m) => [m.key, m.text])).toEqual([
            ['petalDepth', '100.6 mm'], ['petalRadius', 'R 25.1 mm'], ['cornerFlap', '41.5 mm'],
            ['partGap', '20 mm'], ['bleed', '3 mm'],
        ]);
        const span = (key: string) => {
            const m = marks.find((q) => q.key === key)!;
            return Math.hypot(m.line!.b.x - m.line!.a.x, m.line!.b.y - m.line!.a.y);
        };
        expect(span('petalDepth')).toBeCloseTo(100.6, 4);
        expect(span('petalRadius')).toBeCloseTo(25.15, 4);
        expect(span('cornerFlap')).toBeCloseTo(41.5, 4);
        expect(span('partGap')).toBeCloseTo(20, 4);
        expect(span('bleed')).toBeCloseTo(3, 4);
        // Changing a flap size in Details moves its label arrow with the geometry.
        const changed = { ...p, flapSizes: { petalDepth: 80, partGap: 35 } };
        const moved = flapMarks(generateDieline(changed), changed, 'outside', null);
        const movedSpan = (key: string) => {
            const m = moved.find((q) => q.key === key)!;
            return Math.hypot(m.line!.b.x - m.line!.a.x, m.line!.b.y - m.line!.a.y);
        };
        expect(movedSpan('petalDepth')).toBeCloseTo(80, 4);
        expect(movedSpan('partGap')).toBeCloseTo(35, 4);
    });
});
describe('110090 Flap Details blue labels', () => {
    const p = box('tuck-lid-110090', 164, 164, 270, 0.5);
    const result = generateDieline(p);

    it('lists every flap field in Details, Pacdora order', () => {
        expect(flapGroups(p).map((g) => [g.label, g.size, ...g.more.map((f) => f.key)])).toEqual([
            ['Lid flap', 'lidFlap', 'lidTab'],
            ['Tuck flap', 'tuck'],
            ['Bottom flap', 'dust'],
            ['Centre slit width', 'slotWidth', 'slitLength'],
            ['Flap relief', 'relief'],
            ['Glue flap', 'glue', 'glueAngle'],
            ['Bleed', 'bleed'],
        ]);
    });

    it('shows plain blue numbers on their own flaps, angle with °', () => {
        const all = flapGroups(p).flatMap((g) => flapMarks(result, p, 'outside', g.key));
        expect(Object.fromEntries(all.map((m) => [m.key, m.text]))).toEqual({
            lidFlap: '82', lidTab: '62', tuck: '103', dust: '115', slotWidth: '3',
            slitLength: '40', relief: '0.5', glue: '25', glueAngle: '15°', bleed: '3',
        });
        // reference = plain blue text, no chip (flapMarkObjects), thin blue arrows.
        for (const m of all) expect([m.reference, m.thin], m.key).toEqual([true, true]);
        const at = Object.fromEntries(all.map((m) => [m.key, m.at]));
        expect(at.lidTab.y).toBeLessThan(62); // on the heart, above the lid
        expect(at.lidFlap.y).toBeGreaterThan(62); // on the lid flap below it
        expect(at.tuck.y).toBeLessThan(144); // top tuck row
        expect(at.dust.y).toBeGreaterThan(414); // bottom closure row
        expect(at.glue.x).toBeLessThan(25); // inside the glue flap
        expect(at.bleed.x).toBeGreaterThan(result.overallSize.width); // beside the sheet edge
    });
});

describe.each([[60, 200, 0.5], [15, 25, 0.5], [300, 200, 1], [1000, 300, 0.5]])('numbers on the gusseted polygon tube %s x %s on %s mm', (length, depth, thickness) => {
    it.each([3, 5, 9])('%s sides: every size but the count of its sides, none over another', (sides) => {
        const p: BoxParams = { ...box('gusseted-polygon-tube', length, length, depth, thickness), flapSizes: { polygonSides: sides } };
        const result = generateDieline(p), { width, height } = result.overallSize, font = Math.max(6, Math.max(width, height) * 0.029);
        for (const side of ['outside', 'inside'] as const) for (const focus of [null, 'glue'] as const) {
            const marks = flapMarks(result, p, side, focus);
            expect(marks.map((m) => m.key).sort()).toEqual(focus ? ['glue', 'glueAngle', 'lidGlueAngle'] : ['bleed', 'dust', 'glue']);
            expect(overlaps(marks, font), `${side} ${focus}`).toEqual([]);
        }
    });
});

describe.each([[15, 25], [60, 200], [300, 200], [500, 500], [2000, 2000], [2000, 25], [2000, 100], [15, 2000], [40, 2000], [100, 2000], [100, 25], [15, 500]])('gusseted polygon tube %s x %s: every number readable and clear of the lines', (length, depth) => {
    it.each([3, 4, 5, 6, 8, 9])('%s sides', (sides) => {
        for (const thickness of [0.5, 1]) for (const angles of [{}, { glueAngle: 26.57, lidGlueAngle: 26.57 }]) {
            const p = { ...box('gusseted-polygon-tube', length, length, depth, thickness), flapSizes: { polygonSides: sides, ...angles } } as BoxParams;
            const result = generateDieline(p), sheet = Math.max(result.overallSize.width, result.overallSize.height);
            const lines = pathLines([result.cutPath, ...result.creasePaths]);
            const crossed = (x: number, y: number, w: number, h: number) => lines.some(([a, b]) => Array.from({ length: 201 }, (_, i) => i / 200)
                .some((k) => Math.abs(a.x + (b.x - a.x) * k - x) < w && Math.abs(a.y + (b.y - a.y) * k - y) < h));
            for (const focus of [null, 'glue'] as const) for (const [i, m] of flapMarks(result, p, 'outside', focus).entries()) {
                const half = (q: typeof m) => (q.text.length * 0.342 * q.font!) / 2 + 0.45 * q.font!;
                for (const other of flapMarks(result, p, 'outside', focus).slice(0, i)) expect(Math.abs(other.at.x - m.at.x) >= half(m) + half(other) || Math.abs(other.at.y - m.at.y) >= 0.725 * (m.font! + other.font!), `${m.key} over ${other.key}`).toBe(true);
                // Beside the sheet, and no wider than the drawing area's own margin leaves it.
                if (m.key === 'bleed') { expect(m.font!).toBeLessThan(sheet * 0.0295); continue; }
                // On the glue flap also clear of the bleed line, one bleed from the wall.
                if (m.key === 'glue') { const x = result.panels.find((q) => q.id === 'wall-1')!.polygon.reduce((v, q) => Math.min(v, q.x), Infinity) - (result.bleed ?? 3);
                    expect(Math.abs(m.at.x - x), `${m.text} on the bleed line`).toBeGreaterThan(m.text.length * 0.342 * m.font! / 2 + 0.45 * m.font!); }
                // Half the label as flapMarkObjects draws a thin one.
                expect(crossed(m.at.x, m.at.y, m.text.length * 0.342 * m.font! / 2 + 0.45 * m.font! , 0.725 * m.font!), `${m.key} ${m.text}`).toBe(false);
                expect(m.font!, m.key).toBeGreaterThan(sheet * 0.012);
            }
            // The two sizes: about 1.6% of the sheet at the least, or the whole wall's width.
            // (`labelAt`: over a low wall, or beside its arrow off a thin tube.) The same in both views.
            for (const side of ['outside', 'inside'] as const) {
                const specs = pickBasicDimensions(result, side, p), free = specs.filter((d) => !d.labelAt).map((d) => Math.abs(d.y2 - d.y1) * 0.45);
                const boxes = specs.map((d) => {
                    const letters = formatDimension(d.valueMm, 'mm').length, size = Math.min(Math.max(d.fontSizeMm!, Math.min(readableDimensionFont(result.overallSize), ...free)), typeof d.withinRoom === 'number' ? d.withinRoom : Infinity);
                    const at = d.labelAt ?? { x: d.x1, y: (d.y1 + d.y2) / 2 }, x = side === 'inside' ? result.overallSize.width - at.x : at.x, half = (letters * 0.33 + 0.2) * size; // as wide as seen in the editor, where it also stands a little right of its arrow
                    expect(size, `${d.valueMm}`).toBeGreaterThan(sheet * 0.0155);
                    expect(crossed(x, at.y, half, size / 2), `${side} ${d.valueMm}`).toBe(false);
                    return { x, y: at.y, half, tall: size / 2 };
                });
                expect(Math.abs(boxes[0].x - boxes[1].x) >= boxes[0].half + boxes[1].half || Math.abs(boxes[0].y - boxes[1].y) >= boxes[0].tall + boxes[1].tall).toBe(true);
            }
        }
    });
});

// Read on Pacdora's page (30 December 2026): how far from the sheet's left edge the dust flap's number stands, and the lid angle at its flap's upper end.
it.each([[60, 200, 5, 16, 159.5], [60, 200, 3, 16, 134.5], [60, 200, 6, 9.42, 195], [60, 200, 9, 16, 181.3], [500, 500, 4, 9.42, 1600.4], [2000, 2000, 8, 9.42, 6109.1]])('gusseted polygon tube %s x %s with %s sides: the dust flap left of the floor carries its number', (length, depth, sides, glue, theirs) => {
    const p = { ...box('gusseted-polygon-tube', length, length, depth, 0.5), flapSizes: { polygonSides: sides, glue } } as BoxParams, result = generateDieline(p);
    const [flap, floor, lidGlue] = [`dust-${Math.floor(sides / 2)}`, 'floor', 'lid-glue'].map((id) => result.panels.find((q) => q.id === id)!.polygon);
    const marks = [null, 'glue' as const].flatMap((focus) => flapMarks(result, p, 'outside', focus)), xs = flap.map((q) => q.x);
    expect(Math.max(...xs)).toBeCloseTo(Math.min(...floor.filter((q) => Math.abs(q.y - length - depth) < 0.02).map((q) => q.x)), 1);
    for (const x of [theirs, marks.find((m) => m.key === 'dust')!.line!.a.x]) expect(x > Math.min(...xs) && x < Math.max(...xs), `${x}`).toBe(true);
    expect(marks.find((m) => m.key === 'lidGlueAngle')!.to!.y).toBeLessThan(Math.min(...lidGlue.map((q) => q.y)) + length / 2);
});

it('counts the sides of a gusseted polygon tube the same in millimetres and inches, without a unit', () => {
    for (const unit of ['mm', 'in'] as const) {
        const size = unit === 'mm' ? 60 : 2.3622, p = { ...box('gusseted-polygon-tube', size, size, unit === 'mm' ? 200 : 7.874, unit === 'mm' ? 0.5 : 0.0197), unit, flapSizes: { polygonSides: 7 } } as BoxParams;
        expect(flapFields(p).polygonSides).toMatchObject({ value: 7, min: 3, max: 9, unit: '' });
        expect(generateDieline(p).panels.filter(({ id }) => /^wall-\d$/.test(id))).toHaveLength(7);
    }
});
