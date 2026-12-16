import { area, bounds, convertFlaps, flapFields, flapGroups, generateDieline, signedArea, union } from '@/lib/dieline';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { flapMarks } from './flapAnnotations';

const box = (style: BoxParams['style'], length: number, width: number, depth: number, options?: BoxParams['options']): BoxParams => ({
    style,
    length,
    width,
    depth,
    unit: 'mm',
    thickness: 0.4,
    construction: 'folding',
    options,
});
const envelope = box('envelope', 180.2, 110.2, 20);
const insert = box('insert', 300, 200, 60);
const bag = box('shopping-bag', 220, 80, 280);
const folder = box('folder', 229, 305, 20);
const hex = box('polygon', 120.6, 120.6, 161.6, { sides: 6 });
const oct = box('polygon', 120.6, 120.6, 161.6, { sides: 8 });
const cases = [envelope, insert, bag, folder, hex, oct];

it('places envelope locking measurements on the curved slit', () => {
    const sheet = generateDieline(envelope);
    const slit = sheet.panels.find((p) => p.id === 'bottom')!.slits!;
    const marks = flapMarks(sheet, envelope, 'outside', 'slot');
    const depth = marks.find((m) => m.key === 'slotDepth')!.line!;
    const corner = marks.find((m) => m.key === 'sealCornerRadius')!.to!;
    const start = slit[0].a;
    const middle = slit[Math.floor(slit.length / 2)].a;
    expect(depth.a.x).toBeCloseTo(middle.x);
    expect(depth.b.y).toBeCloseTo(middle.y);
    expect(depth.a.y).toBeCloseTo(start.y);
    const seal = sheet.panels.find((p) => p.id === 'seal')!;
    expect(corner.x).toBeCloseTo(seal.polygon[7].x);
    expect(corner.y).toBeCloseTo(seal.polygon[7].y);
});

it('measures the hexagon tuck features at their generated cut and crease coordinates', () => {
    const sheet = generateDieline(hex);
    const tuck = sheet.panels.find((p) => p.id === 'top-tuck')!;
    const lid = sheet.panels.find((p) => p.id === 'top-lid')!;
    const fields = flapFields(hex);
    const marks = flapMarks(sheet, hex, 'outside', 'tuck');
    const line = (key: string) => marks.find((m) => m.key === key)!.line!;
    for (const key of ['tuck', 'lock', 'tuckGap', 'lockOffset', 'lockNotch', 'lockRadius'] as const) {
        const { a, b } = line(key);
        expect(Math.hypot(b.x - a.x, b.y - a.y), key).toBeCloseTo(fields[key].value, 5);
    }
    expect(line('tuckGap').a.x).toBeCloseTo(tuck.hinge!.a.x + tuck.hinge!.b.x - tuck.polygon[3].x);
    expect(line('lockOffset').a.x).toBeCloseTo(tuck.hinge!.b.x);
    const slit = lid.slits!.find((s) => s.a.x === tuck.hinge!.b.x && s.a.y === tuck.hinge!.b.y)!;
    expect(line('lockNotch').a.y).toBeCloseTo(Math.min(slit.a.y, slit.b.y));
    expect(line('lockRadius').a.x).toBeCloseTo(Math.min(tuck.polygon[1].x, tuck.polygon[2].x));
});

describe.each(cases)('Flap details $style $options.sides', (p) => {
    it('locates every visible setting on both sheet sides without overlapping labels', () => {
        const sheet = generateDieline(p);
        const groups = flapGroups(p);
        expect(groups.length).toBeGreaterThan(1);
        for (const focus of [null, ...groups.map((g) => g.key)]) {
            const marks = flapMarks(sheet, p, 'outside', focus);
            const mirror = flapMarks(sheet, p, 'inside', focus);
            const keys = groups.flatMap((g) => (!focus ? [g.size] : focus === g.key ? [g.size, ...g.more.map((f) => f.key)] : []))
                .filter((key) => p.style !== 'insert' || (key !== 'cols' && key !== 'rows'));
            expect(marks.map((m) => m.key)).toEqual(keys);
            marks.forEach((m, i) => {
                expect(m.line ?? m.to).toBeDefined();
                expect(m.at.x + mirror[i].at.x).toBeCloseTo(sheet.overallSize.width, 3);
                expect(m.at.y).toBe(mirror[i].at.y);
                for (const other of p.style === 'insert' ? [] : marks.slice(0, i)) {
                    const dx = Math.abs(m.at.x - other.at.x),
                        dy = Math.abs(m.at.y - other.at.y);
                    const font = m.font!;
                    expect(dx > font * ((m.text.length + other.text.length) * 0.3 + 1) || dy > font * 1.5, m.key + '/' + other.key).toBe(true);
                }
            });
        }
    });
    it('applies the chosen bleed and resets the sheet', () => {
        const store = () => useEditorStore.getState();
        store().loadDesign({ source: { kind: 'parametric', params: p }, outside: [], inside: [], faceColors: {}, material: 'white' } as Design);
        const sheet = () => generateDieline((store().design.source as { params: BoxParams }).params);
        const initial = sheet();
        store().setFlapSize('bleed', 4);
        expect(sheet().bleed).toBe(4);
        expect(sheet().bleedPath).not.toEqual(initial.bleedPath);
        expect(sheet().cutPath).toEqual(initial.cutPath);
        store().resetFlapSizes();
        expect(sheet()).toEqual(initial);
    });
    // The largest insert generates 144 holes, each with 48 cut segments.
    it('keeps the sheet valid at both ends of the displayed ranges', { timeout: 45000 }, () => {
        for (const end of ['min', 'max'] as const) {
            const store = () => useEditorStore.getState();
            store().loadDesign({ source: { kind: 'parametric', params: p }, outside: [], inside: [], faceColors: {}, material: 'white' } as Design);
            const current = () => (store().design.source as { params: BoxParams }).params;
            for (const group of flapGroups(p)) {
                for (const key of [group.size, ...group.more.map((f) => f.key)]) store().setFlapSize(key, flapFields(current())[key][end]);
            }
            const result = generateDieline(current());
            expect(result.cutPath).not.toMatch(/NaN|Infinity/);
            const polys = result.panels.map((panel) => panel.polygon);
            const sum = polys.reduce((n, poly) => n + area(poly), 0);
            const merged = Math.abs(union(polys).reduce((n, poly) => n + signedArea(poly), 0));
            expect(sum).toBeCloseTo(merged, 0);
        }
    });
});

it('keeps both bag handle punches aligned and measures the actual vertical taper', () => {
    const p = { ...bag, bagDetails: { handleOffset: 15, holeRadius: 3, glueTaper: 4 } };
    const result = generateDieline(p);
    const panel = (id: string) => result.panels.find((q) => q.id === id)!;
    const [a, b] = panel('hem-glue').polygon;
    const taper = flapMarks(result, p, 'outside', 'glue').find((m) => m.key === 'dustRadius')!;
    expect(taper.line).toEqual({ a: { x: b.x, y: a.y }, b });
    expect(b.y - a.y).toBe(4);
    const center = (id: string) => {
        const h = bounds([panel(id).holes![0]]);
        return h.minY + h.height / 2;
    };
    expect(center('front') + center('hem-front')).toBeCloseTo(80);
});

it('keeps artwork registered to the bag body when changing the hem and resetting', () => {
    const store = () => useEditorStore.getState();
    const text = { id: 'text', type: 'text', props: { left: 50, top: 80 } };
    store().loadDesign({
        source: { kind: 'parametric', params: bag },
        outside: [text],
        inside: [text],
        faceColors: {},
        material: 'white',
    } as unknown as Design);
    store().setFlapSize('tuckGap', 50);
    for (const side of ['outside', 'inside'] as const) expect(store().design[side][0].props.top).toBe(90);
    store().resetFlapSizes();
    expect(store().design.outside[0].props.top).toBe(80);
});

it('shares the insert grid with Box Details and resets counts without changing the hole shape', () => {
    const store = () => useEditorStore.getState();
    const params = { ...insert, options: { holes: { cols: 3, rows: 2, shape: 'square' as const } } };
    store().loadDesign({ source: { kind: 'parametric', params }, outside: [], inside: [], faceColors: {}, material: 'white' } as Design);
    const holes = () => (store().design.source as { params: BoxParams }).params.options?.holes;
    store().setFlapSize('cols', 4);
    expect(holes()?.cols).toBe(4);
    store().resetFlapSizes();
    expect(holes()).toEqual(params.options.holes);
});

it('uses actual slit spans and back-panel depth', () => {
    const p = { ...envelope, flapSizes: { slotWidth: 16, slotDepth: 5, backDepth: 100, backInset: 1, backTransition: 5, sealDepth: 55 } };
    const sheet = generateDieline(p);
    const back = sheet.panels.find((q) => q.id === 'bottom')!;
    const slot = bounds([back.slits!.flatMap((s) => [s.a, s.b])]);
    expect(slot.width).toBeCloseTo(16);
    expect(slot.height).toBeCloseTo(5);
    expect(bounds([back.polygon]).height).toBeCloseTo(100);
    expect(bounds([sheet.panels.find((q) => q.id === 'seal')!.polygon]).height).toBeCloseTo(55);
});

it('matches the reference grid and respects custom square hole size and margins', () => {
    const f = flapFields(insert);
    expect([f.cols.value, f.rows.value, f.holeRadius.value, f.marginX.value, f.marginY.value]).toEqual([3, 2, 30, 30, 25]);
    const p = {
        ...insert,
        options: { holes: { shape: 'square' as const, rows: 2, cols: 4 } },
        flapSizes: { holeSize: 32, marginX: 16, marginY: 24 },
    };
    const base = generateDieline(p).panels[0];
    expect(base.holes).toHaveLength(8);
    const first = bounds([base.holes![0]]);
    expect([first.width, first.minX, first.minY]).toEqual([32, 76, 84]);
    expect(flapGroups(p).flatMap((g) => g.more.map((x) => x.key))).not.toContain('holeRadius');
});

it('applies pocket depth to both glue hinges and both pockets, preserving angles across units', () => {
    const flapSizes = { pocketDepth: 76.2, pocketAngle: 18, glue: 25.4 };
    expect(convertFlaps(flapSizes, 'mm', 'in')).toEqual({ pocketDepth: 3, pocketAngle: 18, glue: 1 });
    const sheet = generateDieline({ ...folder, flapSizes });
    for (const q of sheet.panels.filter((q) => q.parentId && q.id !== 'back-cover')) expect(bounds([q.polygon]).height).toBeCloseTo(76.2);
});

it.each([hex, oct])('applies tuck depth to every lid tongue while retaining distinct dust shapes', (p) => {
    const sheet = generateDieline({ ...p, flapSizes: { tuck: 19, dust: 35 } });
    const tabs = sheet.panels.filter((q) => q.id.includes('-tuck'));
    expect(tabs.length).toBe(p === oct ? 6 : 2);
    for (const q of tabs) {
        const b = bounds([q.polygon]);
        expect(Math.min(b.height, b.width)).toBeCloseTo(19);
    }
    const dust = sheet.panels.find((q) => q.id.startsWith('top-dust'))!;
    expect(bounds([dust.polygon]).height).toBeCloseTo(35);
    expect(dust.polygon.length).toBe(p === oct ? 3 : 4);
});
