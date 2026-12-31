import { describe, expect, it } from 'vitest';
import point from '@/fixtures/dielines/rotating-magnetic-gift-box-184130-default.json';
import thick from '@/fixtures/dielines/rotating-magnetic-gift-box-184130-thick-board-cut.json';
import thickPrint from '@/fixtures/dielines/rotating-magnetic-gift-box-184130-thick-board-print.json';
import large from '@/fixtures/dielines/rotating-magnetic-gift-box-184130-large-print-edges.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, Pt } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { pickedThickness, withMaterialBoard } from '../three/materials';
import { area, signedArea } from './geometry';
import { extractPart, generateDieline } from './index';
import { shownSize } from './sizeMode';
import { svgPathToPolylines } from './svgPath';

const box = (length = 100.6, width = 60.6, depth = 21.1, thickness = 0.5, over: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rotating-gift', length, width, depth, thickness, unit: 'mm', construction: 'folding', measuredEditorStock: 'white-350g', ...over,
});
const loops = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).map(({ pts }) => pts);
const away = (p: Pt, a: Pt, b: Pt) => {
    const dx = b.x - a.x, dy = b.y - a.y, u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};

describe('Pacdora 184130: its default, point by point', () => {
    const sheet = generateDieline(box());
    const cuts = loops(sheet.cutPath), creases = loops(sheet.creasePaths.join(' '));
    const off = ([x, y]: number[]) => Math.min(...cuts.flatMap((run) => run.map((a, i) => away({ x, y }, a, run[(i + 1) % run.length]))));

    it.each([['the outer box', point.case], ['the tray', point.tray], ['the windows', point.windows], ['the whole sheet', point.whole]])('%s: every end of a line lies on our cut', (_name, ends) => {
        for (const p of ends) expect(off(p), `${p}`).toBeLessThanOrEqual(0.002);
    });
    it('has the same creases, each with the same ends', () => {
        expect(creases).toHaveLength(point.creases.length);
        for (const [a, b, c, d] of point.creases) {
            const near = Math.min(...creases.map(([p, q]) => Math.min(Math.max(Math.hypot(p.x - a, p.y - b), Math.hypot(q.x - c, q.y - d)), Math.max(Math.hypot(q.x - a, q.y - b), Math.hypot(p.x - c, p.y - d)))));
            expect(near, `${[a, b, c, d]}`).toBeLessThanOrEqual(0.002);
        }
    });
});

describe('Pacdora 184130: the cut on 4 and 5 mm board, point by point', () => {
    it.each([['corrugated-c', 4], ['corrugated-a', 5]] as const)('%s, 400.6 x 300.6 x 40.1: every end read lies on our cut', (stock, t) => {
        const cuts = loops(generateDieline(box(400.6, 300.6, 40.1, t, { measuredEditorStock: stock })).cutPath);
        const far = thick[stock].filter(([x, y]) => Math.min(...cuts.flatMap((run) => run.map((a, i) => away({ x, y }, a, run[(i + 1) % run.length])))) > 0.002);
        expect(far).toEqual([]);
    });
});

describe('Pacdora 184130: the print edge and the windows on 4 and 5 mm board, point by point', () => {
    it.each(thickPrint.rows.map((row) => [row.stock, row] as const))('%s', (stock, { input: [l, w, h, t], print, windows }) => {
        const sheet = generateDieline(box(l, w, h, t, { measuredEditorStock: stock }));
        // The page's ends are kept to 0.001 and its own sums there are in single precision: the farthest corner is 0.003 off.
        const far = (points: number[][], runs: Pt[][]) => points.filter(([x, y]) => Math.min(...runs.flatMap((run) => run.map((a, i) => away({ x, y }, a, run[(i + 1) % run.length])))) > 0.004);
        const edge = loops(sheet.bleedPath);
        expect(edge).toHaveLength(print.length);
        expect(far(print.flat(), edge)).toEqual([]);
        expect(far(windows.flat(), loops(sheet.cutPath))).toEqual([]);
        // And no corner of ours the page has not: its ends, joined, pass every one of ours but those on a round.
        const rounds = (p: Pt, run: Pt[], i: number) => { const a = run.at(i - 1)!, b = run[(i + 1) % run.length]; return Math.min(Math.hypot(p.x - a.x, p.y - a.y), Math.hypot(p.x - b.x, p.y - b.y)) < 0.6; };
        const theirs = print.map((ring) => ring.map(([x, y]) => ({ x, y })));
        const more = edge.flatMap((run) => run.filter((p, i) => !rounds(p, run, i))).map(({ x, y }) => [x, y]);
        expect(far(more, theirs)).toEqual([]);
    });
});

describe('Pacdora 184130: the print edge at large sizes and at every size of 31 December 2026', () => {
    const row = (...input: number[]) => input.join(' x ');
    const SPARSE = [row(100.6, 1000, 30, 0.5), row(2000.6, 2000.6, 200, 3)];
    /** The area as it was read: summed over so many points spread evenly along the line. */
    const measured = (ring: Pt[]) => {
        const at = [0];
        ring.forEach((p, i) => at.push(at[i] + Math.hypot(ring[(i + 1) % ring.length].x - p.x, ring[(i + 1) % ring.length].y - p.y)));
        const out: Pt[] = [];
        for (let i = 0, k = 0; i < large.points; i++) {
            const s = at.at(-1)! * i / large.points;
            while (at[k + 1] < s) k++;
            const p = ring[k], q = ring[(k + 1) % ring.length], u = (s - at[k]) / (at[k + 1] - at[k] || 1);
            out.push({ x: p.x + u * (q.x - p.x), y: p.y + u * (q.y - p.y) });
        }
        return { length: at.at(-1)!, area: Math.abs(signedArea(out)) };
    };
    const rows = large.rows.map((row) => ({ stock: large.stock, sizeMode: undefined, ...row }) as typeof row & { stock: string; sizeMode?: BoxParams['sizeMode'] });
    it.each(rows.map((row) => [`${row.input.slice(0, 3).join(' x ')} on ${row.stock} ${row.input[3]} mm, bleed ${-row.bleed[0][0]}`, row] as const))('%s', (_size, { stock, sizeMode, input: [l, w, h, t], bleed: [read] }) => {
        // On white picked after a flute the page keeps the flute's 5 mm.
        const sheet = generateDieline(box(l, w, h, t, { measuredEditorStock: stock, sizeMode, flapSizes: { bleed: -read[0] } })), rings = loops(sheet.bleedPath).map((ring) => ({ ring, ...measured(ring) }));
        const points = loops(sheet.bleedPath).flat();
        expect(Math.min(...points.map((p) => p.x))).toBeCloseTo(read[0], 1);
        expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(read[1], 1);
        expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(read[2], 1);
        expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(read[3], 1);
        expect(Math.abs(rings.reduce((n, r) => n + r.length, 0) - read[4])).toBeLessThanOrEqual(0.15);
        // From 2.2 mm of board the page draws the second line the other way round and its area counts against the first.
        const summed = (first: number) => Math.abs(rings.reduce((n, r, i) => n + (i ? (t >= 2.2 ? -r.area : r.area) : first), 0));
        const areas = [summed(rings[0].area)];
        // On these two the points lie 6 and 15 mm apart and cut the corners by as much as they happen to: where the page's line starts
        // moves the sum by 21 and 73 mm2 (31 December 2026), so the area read has to be one of those our own line gives from another start.
        if (SPARSE.includes(row(l, w, h, t))) {
            const { ring } = rings[0], every = Math.ceil(ring.length / 60);
            for (let k = every; k < ring.length; k += every) areas.push(summed(measured([...ring.slice(k), ...ring.slice(0, k)]).area));
        }
        const area = areas.reduce((a, b) => (Math.abs(b - read[5]) < Math.abs(a - read[5]) ? b : a));
        expect(Math.abs(area - read[5]), `area ${area.toFixed(2)} for ${read[5]}`).toBeLessThanOrEqual(1 + 0.0005 * read[4]);
    });
});

describe('Pacdora 184130: picks and sizes in the editor, 31 December 2026', () => {
    const store = useEditorStore.getState;
    const now = () => (store().design.source as { params: BoxParams }).params;
    const drawn = () => generateDieline({ ...now(), measuredEditorStock: store().design.material });
    const start = (params: BoxParams, material: Design['material']) => store().loadDesign({ ...store().design, material, source: { kind: 'parametric', params } });
    const sheet = () => [drawn().overallSize.width, drawn().overallSize.height].map((v) => Number(v.toFixed(2)));

    it('keeps the bleed of 5 mm when a size moves the box from flute to white', () => {
        start(box(122, 72, 33.5, 1.5, { measuredEditorStock: undefined }), 'corrugated-e');
        store().updateParams({ length: 30.6, width: 30.6, depth: 16.1 });
        expect([store().design.material, now().thickness, drawn().bleed]).toEqual(['white-350g', 0.5, 5]);
    });
    it('keeps a length of 2004 when white is picked on B-flute', () => {
        start(box(2004, 2000.6, 200, 3, { measuredEditorStock: undefined }), 'corrugated-b');
        store().setMaterial('white-350g', 0.5);
        expect([now().length, ...sheet()]).toEqual([2004, expect.closeTo(11167.38, 1), expect.closeTo(4109, 1)]);
    });
    it('keeps a height of 20 when A-flute is picked, under the 21 it takes typed', () => {
        start(box(400.6, 300.6, 20, 0.5, { measuredEditorStock: undefined }), 'white-350g');
        store().setMaterial('corrugated-a', 5);
        expect([now().depth, ...sheet()]).toEqual([20, expect.closeTo(1785.6, 1), expect.closeTo(759.85, 1)]);
    });
    it('keeps numbers under the least of a size mode when the mode changes', () => {
        start(box(30.6, 30.6, 16.1, 0.5, { measuredEditorStock: undefined, sizeMode: 'inner' }), 'white-350g');
        store().updateParams({ sizeMode: 'outer' });
        expect(shownSize(now(), 'white-350g')).toEqual({ length: 30, width: 30, depth: 15 });
        expect(sheet()).toEqual([expect.closeTo(442.31, 1), expect.closeTo(136.18, 1)]);
    });
    it('takes custom boards at 0.5 and 1.5 mm, whatever was there before', () => {
        expect(withMaterialBoard(box(40.6, 30.6, 15.6, 0.5), 'corrugated-custom').thickness).toBe(1.5);
        expect(withMaterialBoard(box(120.6, 90.6, 31.1, 0.2), 'white-custom').thickness).toBe(0.5);
        expect(pickedThickness(box(40.6, 30.6, 15.6, 0.5), 'corrugated-custom')).toBe(1.5);
    });
});

describe('Pacdora 184130: the pieces and how they fold', () => {
    const SIZES = [[100.6, 60.6, 21.1, 0.5], [100.6, 60.6, 21.1, 0.2], [100.6, 60.6, 21.1, 3], [100.6, 30.6, 21.1, 0.5], [40, 60.6, 21.1, 0.5], [60, 120, 21.1, 0.5], [420, 320, 150, 0.5], [100.6, 60.6, 200, 0.5], [600, 400, 151, 0.5]] as const;
    it.each(SIZES)('%s x %s x %s mm on %s mm board has whole faces that together are the sheet', (l, w, h, t) => {
        const sheet = generateDieline(box(l, w, h, t));
        expect(sheet.panels).toHaveLength(53);
        for (const p of sheet.panels) {
            expect(area(p.polygon), p.id).toBeGreaterThan(1);
            expect(p.polygon.every((q) => Number.isFinite(q.x + q.y)), p.id).toBe(true);
        }
        for (const part of ['case', 'tray']) {
            const faces = sheet.panels.filter((p) => p.part === part).reduce((n, p) => n + area(p.polygon), 0);
            const cut = Math.max(...loops(extractPart(sheet, part).cutPath).map((ring) => area(ring)));
            expect(Math.abs(faces - cut), `${part}: faces ${faces}, cut ${cut}`).toBeLessThanOrEqual(0.0005 * cut);
        }
    });
    it.each(['case', 'tray'])('folds the %s without a piece through another', (part) => {
        for (const [l, w, h, t] of [...SIZES.slice(0, 7), [420, 320, 150, 5]] as const) expect(summariseClashes(foldClashes(generateDieline(box(l, w, h, t)).panels.filter((p) => p.part === part), 0.05)), `${l} x ${w} x ${h}`).toEqual([]);
    }, 240_000);
    it('knows its print by the stock: 3 mm on paper of any thickness, 5 on flute', () => {
        expect(generateDieline(box(100.6, 60.6, 21.1, 0.8, { measuredEditorStock: 'white-custom' })).bleed).toBe(3);
        expect(generateDieline(box(100.6, 60.6, 21.1, 0.8, { measuredEditorStock: 'corrugated-custom' })).bleed).toBe(5);
    });
    it('gives the Info panel of the default', () => {
        const { inner, knife, outer } = generateDieline(box()).sizes!;
        expect([inner, knife, outer]).toEqual([{ length: 100, width: 60, depth: 20 }, { length: 100.6, width: 60.6, depth: 21.1 }, { length: 101, width: 61, depth: 21.5 }]);
    });
});
