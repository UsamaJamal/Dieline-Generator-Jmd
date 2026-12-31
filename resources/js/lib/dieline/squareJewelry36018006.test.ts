import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { greyboardsFor } from '../three/materials';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { catalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { boxKind } from './boxKind';
import { extractPart, generateDieline, rigidOuterDimensions, rigidThicknessRange } from './index';
import { generateRigidVslotFrame36018006, vslotFrame36018006Sizes } from './styles/rigid-vslot-frame-36018006';

/**
 * Pacdora 36018006 square jewelry box, edge-for-edge against the signed-in
 * DXF at 55 x 55 x 27 mm Manufacture (reference/square-jewelry-36018006-55x55x27-t1-reference.dxf).
 * The file was named for a 1 mm board, but Pacdora's knife data of 2026-12-30 gives this drawing at 1.5 mm, its opening
 * board, and another one at 1 mm: so these tests draw it at 1.5.
 * Eight DXF sheets: two identical tray wraps, left/right interior-frame
 * wraps, two identical tray boards, left/right interior-frame boards.
 * Other sizes and boards are held against Pacdora in knife-36018006.test.ts.
 */
const PARAMS: BoxParams = {
    style: 'rigid-vslot-frame', length: 55, width: 55, depth: 27, thickness: 1.5,
    unit: 'mm', construction: 'rigid',
    rigid: { boardThickness: 1.5, turnIn: 15 },
    flapSizes: { standard: true },
};
const result = generateRigidVslotFrame36018006(PARAMS);
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const partPanels = (part: string) => result.panels.filter((p) => p.part === part);
const boxOf = (ps: Panel[]) => {
    const pts = ps.flatMap((p) => p.polygon);
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    return {
        minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys),
        w: r3(Math.max(...xs) - Math.min(...xs)), h: r3(Math.max(...ys) - Math.min(...ys)),
    };
};

/* ---------------------------------------------------------- DXF fixture */

type Seg = { layer: string; a: Pt; b: Pt };
function dxfSegments(): Seg[] {
    const text = readFileSync(new URL('./reference/square-jewelry-36018006-55x55x27-t1-reference.dxf', import.meta.url), 'utf8');
    const lines = text.split(/\r?\n/);
    const pairs: [string, string][] = [];
    for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([lines[i].trim(), lines[i + 1].trim()]);
    const segs: Seg[] = [];
    let inEntities = false;
    let cur: { type: string; data: [string, string][] } | null = null;
    const flush = () => {
        if (!cur || (cur.type !== 'LINE' && cur.type !== 'ARC')) return;
        const get = (code: string) => cur!.data.filter(([c]) => c === code).map(([, v]) => v);
        const layer = get('8')[0] ?? '?';
        if (cur.type === 'LINE') {
            segs.push({
                layer,
                a: { x: Number(get('10')[0]), y: Number(get('20')[0]) },
                b: { x: Number(get('11')[0]), y: Number(get('21')[0]) },
            });
        } else {
            const cx = Number(get('10')[0]), cy = Number(get('20')[0]), r = Number(get('40')[0]);
            let a1 = Number(get('50')[0]), a2 = Number(get('51')[0]);
            while (a2 < a1) a2 += 360;
            const steps = 24;
            let prev: Pt | null = null;
            for (let i = 0; i <= steps; i++) {
                const a = ((a1 + ((a2 - a1) * i) / steps) * Math.PI) / 180;
                const q = { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
                if (prev) segs.push({ layer, a: prev, b: q });
                prev = q;
            }
        }
    };
    for (const [code, value] of pairs) {
        if (code === '2' && value === 'ENTITIES') { inEntities = true; continue; }
        if (!inEntities) continue;
        if (code === '0') { flush(); cur = { type: value, data: [] }; }
        else if (cur) cur.data.push([code, value]);
    }
    flush();
    return segs;
}

/** DXF sheets clustered by y (stacked with wide gaps), file order. */
function dxfSheets(): Seg[][] {
    const segs = dxfSegments().sort((a, b) => Math.min(a.a.y, a.b.y) - Math.min(b.a.y, b.b.y));
    const sheets: Seg[][] = [];
    let cur: Seg[] = [], maxY = -Infinity;
    for (const s of segs) {
        const lo = Math.min(s.a.y, s.b.y), hi = Math.max(s.a.y, s.b.y);
        if (cur.length && lo > maxY + 10) { sheets.push(cur); cur = []; maxY = -Infinity; }
        cur.push(s); maxY = Math.max(maxY, hi);
    }
    if (cur.length) sheets.push(cur);
    return sheets;
}

const distToSeg = (q: Pt, s: Seg) => {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
    const len2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((q.x - s.a.x) * dx + (q.y - s.a.y) * dy) / len2));
    return Math.hypot(q.x - (s.a.x + u * dx), q.y - (s.a.y + u * dy));
};
const sampleSeg = (s: Seg, step = 1): Pt[] => {
    const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    const n = Math.max(1, Math.ceil(len / step));
    return Array.from({ length: n + 1 }, (_, i) => ({
        x: s.a.x + ((s.b.x - s.a.x) * i) / n,
        y: s.a.y + ((s.b.y - s.a.y) * i) / n,
    }));
};
const worstGap = (from: Seg[], to: Seg[]) =>
    Math.max(0, ...from.flatMap((s) => sampleSeg(s)).map((q) => Math.min(...to.map((t) => distToSeg(q, t)))));

/** Subtract collinear overlapping stretches (hinges, bends) from an edge. */
function subtractSeg(edge: Seg, blockers: Seg[]): Seg[] {
    const dx = edge.b.x - edge.a.x, dy = edge.b.y - edge.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return [];
    const ux = dx / len, uy = dy / len;
    const cuts: [number, number][] = [];
    for (const b of blockers) {
        // Collinear with the edge and on its line?
        const cross = (q: Pt) => (q.x - edge.a.x) * uy - (q.y - edge.a.y) * ux;
        if (Math.abs(cross(b.a)) > 0.001 || Math.abs(cross(b.b)) > 0.001) continue;
        const t = (q: Pt) => (q.x - edge.a.x) * ux + (q.y - edge.a.y) * uy;
        const lo = Math.max(0, Math.min(t(b.a), t(b.b)));
        const hi = Math.min(len, Math.max(t(b.a), t(b.b)));
        if (hi > lo + 1e-9) cuts.push([lo, hi]);
    }
    cuts.sort((a, b) => a[0] - b[0]);
    const out: Seg[] = [];
    let at = 0;
    const atPt = (d: number): Pt => ({ x: edge.a.x + ux * d, y: edge.a.y + uy * d });
    for (const [lo, hi] of cuts) {
        if (lo > at + 1e-9) out.push({ layer: 'cuts', a: atPt(at), b: atPt(lo) });
        at = Math.max(at, hi);
    }
    if (at < len - 1e-9) out.push({ layer: 'cuts', a: atPt(at), b: atPt(len) });
    return out;
}

/**
 * Generated sheet edges in DXF orientation (y up, origin at cut min corner):
 * cuts are panel edges less hinges/bends, plus slits; folds are hinges and
 * drawn creases. The editor is y-down, so flip vertically back to the DXF.
 */
function generatedSheet(panels: Panel[]): { cuts: Seg[]; folds: Seg[] } {
    const b = boxOf(panels);
    const map = (q: Pt): Pt => ({ x: q.x - b.minX, y: b.h - (q.y - b.minY) });
    const segOf = (s: { a: Pt; b: Pt }, layer: string): Seg => ({ layer, a: map(s.a), b: map(s.b) });
    const folds: Seg[] = panels.flatMap((p) => [
        ...(p.hinge ? [segOf(p.hinge, 'folds')] : []),
        ...(p.creases ?? []).map((c) => segOf(c, 'folds')),
    ]);
    const blockers: Seg[] = [...folds, ...panels.flatMap((p) => (p.bends ?? []).map((c) => segOf(c, 'bends')))];
    const key = (s: Seg) => [s.a, s.b].map((q) => `${r3(q.x)},${r3(q.y)}`).sort().join('|');
    const seen = new Set<string>();
    const cuts: Seg[] = [];
    for (const p of panels) {
        p.polygon.forEach((q, i) => {
            const edge: Seg = { layer: 'cuts', a: map(q), b: map(p.polygon[(i + 1) % p.polygon.length]) };
            const k = key(edge);
            if (seen.has(k)) return;
            seen.add(k);
            cuts.push(...subtractSeg(edge, blockers));
        });
        for (const slit of p.slits ?? []) cuts.push(segOf(slit, 'cuts'));
    }
    return { cuts, folds };
}

function dxfSheet(sheet: Seg[], layer: string): Seg[] {
    const cuts = sheet.filter((s) => s.layer === 'cuts');
    const minX = Math.min(...cuts.flatMap((s) => [s.a.x, s.b.x]));
    const minY = Math.min(...cuts.flatMap((s) => [s.a.y, s.b.y]));
    return sheet.filter((s) => s.layer === layer).map((s) => ({
        layer,
        a: { x: s.a.x - minX, y: s.a.y - minY },
        b: { x: s.b.x - minX, y: s.b.y - minY },
    }));
}

describe('36018006 square jewelry: DXF edge-for-edge', () => {
    const sheets = dxfSheets();

    it('fixture has eight sheets with the measured cut sizes', () => {
        expect(sheets).toHaveLength(8);
        const sizes = sheets.map((sheet) => {
            const cuts = dxfSheet(sheet, 'cuts');
            const xs = cuts.flatMap((s) => [s.a.x, s.b.x]), ys = cuts.flatMap((s) => [s.a.y, s.b.y]);
            return [r3(Math.max(...xs)), r3(Math.max(...ys))];
        });
        expect(sizes).toEqual([
            [144.3, 144.3], [144.3, 144.3], [141.6, 73.3], [101.3, 73.3],
            [109, 109], [109, 109], [101.8, 51.3], [101.8, 51.3],
        ]);
    });

    it.each([
        ['bottom wrap', 0, 'base'],
        ['top wrap', 1, 'lid'],
        ['left frame wrap', 2, 'sleeve-a'],
        ['right frame wrap', 3, 'sleeve-b'],
        ['bottom board', 4, 'base-board'],
        ['top board', 5, 'lid-board'],
        ['left frame board', 6, 'sleeve-a-board'],
        ['right frame board', 7, 'sleeve-b-board'],
    ] as const)('%s cuts and folds match the DXF', (_name, index, part) => {
        const gen = generatedSheet(partPanels(part));
        const cuts = dxfSheet(sheets[index], 'cuts');
        const folds = dxfSheet(sheets[index], 'folds');
        // Arc sampling: generated arcs are polylines, DXF arcs sampled at 24 steps.
        expect(worstGap(cuts, gen.cuts), JSON.stringify(cuts.map((s) => [s, worstGap([s], gen.cuts)]).sort((a, b) => (b[1] as number) - (a[1] as number))[0])).toBeLessThan(0.05);
        expect(worstGap(gen.cuts, cuts), JSON.stringify(gen.cuts.map((s) => [s, worstGap([s], cuts)]).sort((a, b) => (b[1] as number) - (a[1] as number))[0])).toBeLessThan(0.05);
        expect(worstGap(folds, gen.folds)).toBeLessThan(0.01);
        expect(worstGap(gen.folds, folds)).toBeLessThan(0.01);
    });

    it('bleed is 3 mm on the four wraps, none on the boards', { timeout: 60000 }, () => {
        for (const [index, part] of [[0, 'base'], [1, 'lid'], [2, 'sleeve-a'], [3, 'sleeve-b']] as const) {
            const bleed = dxfSheet(sheets[index], 'bleeds');
            const xs = bleed.flatMap((s) => [s.a.x, s.b.x]), ys = bleed.flatMap((s) => [s.a.y, s.b.y]);
            const cut = boxOf(partPanels(part));
            expect(r3(Math.min(...xs))).toBe(-3);
            expect(r3(Math.min(...ys))).toBe(-3);
            expect(r3(Math.max(...xs) - Math.min(...xs))).toBe(r3(cut.w + 6));
            expect(r3(Math.max(...ys) - Math.min(...ys))).toBe(r3(cut.h + 6));
            const extracted = extractPart(result, part);
            expect(extracted.bleed).toBe(3);
            expect(extracted.bleedPath).toContain('M');
        }
        for (const part of ['base-board', 'lid-board', 'sleeve-a-board', 'sleeve-b-board']) {
            expect(extractPart(result, part).bleedPath).toBe('');
        }
        expect(result.dxfBleed).toBe(true);
        expect(result.bleed).toBe(3);
    });
});

describe('36018006 square jewelry: construction', () => {
    it('is wired into the catalogue generator with eight labelled sheets', { timeout: 60000 }, () => {
        const viaIndex = generateDieline(PARAMS);
        expect(viaIndex.parts).toEqual([
            'base-board', 'base', 'lid-board', 'lid',
            'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b',
        ]);
        expect(viaIndex.combinedSheet).toBe(true);
        expect(viaIndex.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of bottom box', 'Wrapping paper of bottom box',
            'Hard board paper of top box', 'Wrapping paper of top box',
            'Left - Hard board paper of interior frame', 'Left - wrapping paper of interior frame',
            'Right - Hard board paper of interior frame', 'Right - wrapping paper of interior frame',
        ]);
        // Grid: board column left of wrap column, four rows top to bottom.
        const labels = viaIndex.sheetLabels!;
        for (let row = 0; row < 4; row++) {
            expect(labels[row * 2].x).toBeLessThan(labels[row * 2 + 1].x);
            expect(labels[row * 2].y).toBe(labels[row * 2 + 1].y);
            if (row) expect(labels[row * 2].y).toBeGreaterThan(labels[(row - 1) * 2].y);
        }
        expect(boxOf(partPanels('base'))).toMatchObject({ w: 144.3, h: 144.3 });
        expect(boxOf(partPanels('base-board'))).toMatchObject({ w: 109, h: 109 });
        expect(boxOf(partPanels('sleeve-a'))).toMatchObject({ w: 141.6, h: 73.3 });
        expect(boxOf(partPanels('sleeve-b'))).toMatchObject({ w: 101.3, h: 73.3 });
        expect(boxOf(partPanels('sleeve-a-board'))).toMatchObject({ w: 101.8, h: 51.3 });
        expect(result.chipboard?.map((c) => [c.name, c.width, c.height])).toEqual([
            ['Base board (one piece, V-grooved)', 109, 109],
            ['Lid board (one piece, V-grooved)', 109, 109],
            ['Frame board left (L-shaped, notched ends)', 101.8, 51.3],
            ['Frame board right (L-shaped, tabbed ends)', 101.8, 51.3],
        ]);
        expect(result.sizes?.knife).toEqual({ length: 55, width: 55, depth: 27 });
        expect(result.sizes?.outer).toEqual({ length: 55.7, width: 55.7, depth: 54.6 });
        expect(boxKind(PARAMS)).toBe('rigid');
        expect(isManufactureTemplate(PARAMS)).toBe(true);
        const preset = catalogueMeasurement({ ...PARAMS, thickness: 1, rigid: { boardThickness: 1, turnIn: 15 } }, 'square-jewelry-box');
        expect(preset?.material).toBe('wrap-paper');
        expect(preset?.params).toMatchObject({ style: 'rigid-vslot-frame', length: 55, width: 55, depth: 27, thickness: 1.5 });
    });

    it('board thickness is editable across the Pacdora range and moves the dieline', { timeout: 60000 }, () => {
        expect(rigidThicknessRange(PARAMS)).toEqual({ min: 0.5, max: 1.5 });
        expect(greyboardsFor(PARAMS).map((g) => g.thicknessMm)).toEqual([0.5, 1, 1.5]);
        expect(rigidOuterDimensions(PARAMS)).toEqual({ length: 55.7, width: 55.7, depth: 54.6 });
        for (const t of [0.5, 0.75, 1]) {
            const other = generateRigidVslotFrame36018006({
                ...PARAMS, thickness: t, rigid: { boardThickness: t, turnIn: 15 },
            });
            const s = vslotFrame36018006Sizes({ ...PARAMS, thickness: t, rigid: { boardThickness: t, turnIn: 15 } });
            // Read on 2026-12-30: at 0.5 mm the wrap is 142.3 and the frame board 105.8 x 53.3, at 1 mm 143.3 and 103.8 x 52.3.
            expect(s.rim).toBeCloseTo(t === 1 ? 1.5 : t === 0.5 ? 1 : 1.2, 6);
            expect(s.frame.long).toBeCloseTo(55 - 2 * t - 1.1, 6);
            expect(s.frame.height).toBeCloseTo(54.3 - 2 * t, 6);
            // Tray wrap grows with the rim strip; frame board shrinks/grows with the panel inset.
            const wrap = other.panels.filter((p) => p.part === 'base');
            expect(boxOf(wrap).w).toBeCloseTo(140.3 + 2 * s.rim, 3);
            const frameBoard = other.panels.filter((p) => p.part === 'sleeve-a-board');
            expect(boxOf(frameBoard).w).toBeCloseTo(2 * (55 - 2 * t - 1.1), 3);
            expect(boxOf(frameBoard).h).toBeCloseTo(54.3 - 2 * t, 3);
            for (const p of other.panels) {
                for (const q of p.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y)).toBe(true);
            }
        }
    });

    it('dimension scenarios stay finite and follow the formulas', { timeout: 60000 }, () => {
        const scenarios: [number, number, number][] = [
            [30, 30, 15], [55, 55, 27], [80, 60, 35], [120, 90, 50], [47, 69.5, 31], [200, 150, 80],
        ];
        for (const [length, width, depth] of scenarios) {
            const other = generateRigidVslotFrame36018006({ ...PARAMS, length, width, depth });
            const board = other.panels.filter((p) => p.part === 'base-board');
            expect(boxOf(board).w).toBeCloseTo(length + 2 * depth, 3);
            expect(boxOf(board).h).toBeCloseTo(width + 2 * depth, 3);
            const wrap = other.panels.filter((p) => p.part === 'base');
            // Face + 0.7, two walls (depth + 0.3), two rim strips (2), two turn-ins (15, 20 from a length of 100, a board short of the wall at most).
            const turnIn = Math.min(length >= 100 ? 20 : 15, depth - 1.5);
            expect(boxOf(wrap).w).toBeCloseTo(length + 0.7 + 2 * (depth + 0.3 + 2 + turnIn), 3);
            expect(boxOf(wrap).h).toBeCloseTo(width + 0.7 + 2 * (depth + 0.3 + 2 + turnIn), 3);
            const ids = other.panels.map((p) => p.id);
            expect(new Set(ids).size).toBe(ids.length);
            for (const p of other.panels) {
                for (const q of p.polygon) expect(Number.isFinite(q.x) && Number.isFinite(q.y), p.id).toBe(true);
                if (!p.parentId) continue;
                const parent = other.panels.find((q) => q.id === p.parentId)!;
                expect(parent.part, p.id).toBe(p.part);
                expect(p.hinge, p.id).toBeDefined();
            }
        }
        expect(() => generateRigidVslotFrame36018006({ ...PARAMS, depth: 0 })).toThrow(RangeError);
        const inches = generateRigidVslotFrame36018006({
            ...PARAMS, length: 2.1654, width: 2.1654, depth: 1.063, thickness: 0.0394, unit: 'in',
            rigid: { boardThickness: 0.0394, turnIn: 0.5906 },
        });
        expect(inches.sizes?.knife.length).toBeCloseTo(55, 1);
    });

    it('flap sizes override turn-ins, ear, end flap and bleed, with blue labels', { timeout: 60000 }, () => {
        const custom = generateRigidVslotFrame36018006({
            ...PARAMS, flapSizes: { vslotTurnIn: 12, vslotEar: 16, vslotFrameTurnIn: 24, vslotEndFlap: 14, bleed: 4 },
        });
        const at = (id: string) => custom.panels.find((p) => p.id === id)!;
        // Turn-in panel depth is rim (2) + turn-in; ear width is the flap.
        expect(boxOf([at('base-turnin-front')]).h).toBeCloseTo(2 + 12, 3);
        expect(boxOf([at('base-ear-front-left')]).w).toBeCloseTo(16, 3);
        expect(boxOf([at('sleeve-a-turnin-long')]).h).toBeCloseTo(2 + 24, 3);
        expect(boxOf([at('sleeve-a-end-long')]).w).toBeCloseTo(14, 3);
        expect(custom.bleed).toBe(4);
        const marks = flapMarks(result, PARAMS, 'outside', null);
        expect(marks.map((m) => [m.key, m.text])).toEqual([
            ['vslotTurnIn', '15'], ['vslotFrameTurnIn', '20'], ['bleed', '3'],
        ]);
        const earMarks = flapMarks(result, PARAMS, 'outside', 'vslotTurnIn');
        expect(earMarks.map((m) => [m.key, m.text])).toEqual([['vslotTurnIn', '15'], ['vslotEar', '20']]);
    });

    it('marks 55/55/27 inside the bottom board panels', () => {
        for (const side of ['outside', 'inside'] as const) {
            const dims = pickBasicDimensions(result, side, PARAMS);
            expect(dims.map((d) => d.valueMm)).toEqual([55, 55, 27]);
            expect(dims.every((d) => d.arrowStyle === 'open' && d.placement === 'inside')).toBe(true);
        }
    });
});

describe('36018006 square jewelry: 3D open/close', () => {
    it('closed rim to rim with the frame concealed; open lifts the top clear', () => {
        const closed = buildAssembly('rigid-vslot-frame', result, 1, 1.5);
        expect(closed.map((p) => p.key)).toEqual(['base', 'sleeve-a', 'sleeve-b', 'lid']);
        const bounds = closed.map((p) => pieceWorldBounds(p));
        const size = (b: Box3) => b.getSize(new Vector3());
        const [base, frameA, , lid] = bounds;
        // Grounded base, footprint the wrap face, walls the wrap height.
        expect(base.min.y).toBeCloseTo(0, 1);
        expect(size(base).x).toBeCloseTo(55.7, 0);
        expect(size(base).z).toBeCloseTo(55.7, 0);
        expect(size(base).y).toBeCloseTo(27.3, 0);
        // Frame stands on the base floor, rises above the rim into the lid,
        // and stays below the closed lid top (concealed).
        expect(frameA.min.y).toBeGreaterThanOrEqual(0);
        expect(frameA.max.y).toBeGreaterThan(base.max.y);
        expect(frameA.max.y).toBeLessThan(lid.max.y);
        expect(size(frameA).x).toBeLessThan(size(base).x);
        // Lid seats rim to rim on the base: closed height two wrap walls.
        expect(lid.min.y).toBeCloseTo(base.max.y, 0);
        expect(lid.max.y).toBeCloseTo(54.6, 0);
        expect(size(lid).x).toBeCloseTo(55.7, 0);

        const open = buildAssembly('rigid-vslot-frame', result, 0, 1.5);
        const openLid = pieceWorldBounds(open[3]);
        const openBase = pieceWorldBounds(open[0]);
        expect(openBase.min.y).toBeCloseTo(0, 1);
        expect(openLid.min.y).toBeGreaterThan(frameA.max.y);
        const half = buildAssembly('rigid-vslot-frame', result, 0.5, 1.5);
        const halfLid = pieceWorldBounds(half[3]);
        expect(halfLid.min.y).toBeGreaterThan(lid.min.y);
        expect(halfLid.min.y).toBeLessThan(openLid.min.y);
    });
});
