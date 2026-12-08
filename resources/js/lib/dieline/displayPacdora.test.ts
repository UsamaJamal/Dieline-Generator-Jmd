import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Counter display tray against Pacdora's display_tray_box 312 × 202 × 101 mm (12.2835 × 7.9528 × 3.9764 in). */
const PARAMS: BoxParams = { style: 'display', length: 312, width: 202, depth: 101, thickness: 0.5, unit: 'mm', construction: 'folding' };
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = [
    '101,108.5 144.5,108.5',
    '179.5,108.5 224.5,108.5',
    '259.5,108.5 303,108.5',
    '303,108.5 303,420.5',
    '303,420.5 259.5,420.5',
    '224.5,420.5 179.5,420.5',
    '144.5,420.5 101,420.5',
    '101,420.5 101,108.5',
    '101,57.5 303,57.5',
    '303,521.5 101,521.5',
    '304.5,110 354,110',
    '404,419 304.5,419',
    '99.5,419 0,419',
    '50,110 99.5,110',
    '102.5,52.5 301.5,52.5',
    '301.5,526.5 102.5,526.5',
];
const PACDORA_CUTS = [
    '101,57.5 102.5,52.5 102.5,3.75 142.5,3.75 144,0 180,0 181.5,3.75 222.5,3.75 224,0 260,0 261.5,3.75 301.5,3.75 301.5,52.5 303,57.5 303,108.5 303.34,109.45 304.06,109.94 305.07,109.89 305.82,109.21 306,108.5 306,29 352.5,29 352.5,108.5 354,110 404,264 404,419 402.5,420.5 402.5,500 306,500 306,420.5 305.66,419.55 304.94,419.06 303.93,419.11 303.18,419.79 303,420.5 303,521.5 301.5,526.5 301.5,625.25 261.5,625.25 260,629 224,629 222.5,625.25 181.5,625.25 180,629 144,629 142.5,625.25 102.5,625.25 102.5,526.5 101,521.5 101,420.5 100.66,419.55 99.94,419.06 98.93,419.11 98.18,419.79 98,420.5 98,500 1.5,500 1.5,420.5 0,419 0,264 50,110 51.5,108.5 51.5,29 98,29 98,108.5 98.34,109.45 99.06,109.94 100.07,109.89 100.82,109.21 101,108.5 101,57.5',
    '144.5,108.5 179.5,108.5 180.46,108.69 181.27,109.23 181.81,110.04 182,111 181.81,111.96 181.27,112.77 180.46,113.31 179.5,113.5 144.5,113.5 143.54,113.31 142.73,112.77 142.19,111.96 142,111 142.19,110.04 142.73,109.23 143.54,108.69 144.5,108.5',
    '144.5,420.5 143.54,420.31 142.73,419.77 142.19,418.96 142,418 142.19,417.04 142.73,416.23 143.54,415.69 144.5,415.5 179.5,415.5 180.46,415.69 181.27,416.23 181.81,417.04 182,418 181.81,418.96 181.27,419.77 180.46,420.31 179.5,420.5 144.5,420.5',
    '224.5,108.5 259.5,108.5 260.46,108.69 261.27,109.23 261.81,110.04 262,111 261.81,111.96 261.27,112.77 260.46,113.31 259.5,113.5 224.5,113.5 223.54,113.31 222.73,112.77 222.19,111.96 222,111 222.19,110.04 222.73,109.23 223.54,108.69 224.5,108.5',
    '224.5,420.5 223.54,420.31 222.73,419.77 222.19,418.96 222,418 222.19,417.04 222.73,416.23 223.54,415.69 224.5,415.5 259.5,415.5 260.46,415.69 261.27,416.23 261.81,417.04 262,418 261.81,418.96 261.27,419.77 260.46,420.31 259.5,420.5 224.5,420.5',
];

type Seg = [Pt, Pt];
const polyline = (s: string): Seg[] => {
    const p = s.split(' ').map((q) => {
        const [x, y] = q.split(',').map(Number);
        return { x, y };
    });
    return p.slice(1).map((b, i) => [p[i], b] as Seg);
};
const fromPath = (d: string): Seg[] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .flatMap((sub) => {
            const n = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
            const p: Pt[] = [];
            for (let i = 0; i < n.length; i += 2) p.push({ x: n[i], y: n[i + 1] });
            if (sub.includes('Z')) p.push(p[0]);
            return p.slice(1).map((b, i) => [p[i], b] as Seg);
        });
const onAny = (p: Pt, segs: Seg[], tol: number) =>
    segs.some(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1e-9;
        const cross = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len;
        return cross < tol && along > -tol && along < len + tol;
    });
const samples = ([a, b]: Seg) => [0.02, 0.25, 0.5, 0.75, 0.98].map((k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }));
const both = (mine: Seg[], theirs: Seg[], tol: number) => {
    for (const s of theirs) for (const p of samples(s)) expect(onAny(p, mine, tol), `Pacdora ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
    for (const s of mine) for (const p of samples(s)) expect(onAny(p, theirs, tol), `ours ${s[0].x},${s[0].y} → ${s[1].x},${s[1].y}`).toBe(true);
};

describe('counter display tray: dieline like Pacdora', () => {
    it('is 404 × 629 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(404, 1);
        expect(result.overallSize.height).toBeCloseTo(629, 1);
    });

    it('has every crease Pacdora has, and no others', () => {
        both(result.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.06);
    });

    it('cuts the same outline, relief rounds and lock slots', () => {
        // Rounds are drawn with a few more or fewer points: allow a little off a chord.
        both(fromPath(result.cutPath), PACDORA_CUTS.flatMap(polyline), 0.15);
    });
});

describe('counter display tray: folded', () => {
    const tree = buildFoldTree(result.panels);
    const m = panelMatrices(tree, 1);
    const at = (id: string, q: Pt) => toWorld(q).applyMatrix4(m.get(id)!);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;

    it('stands the walls up: the back the full height, the front half, the sides sloping between', () => {
        const height = (id: string) =>
            Math.max(...panel(id).polygon.map((q) => at(id, q).y)) - Math.min(...panel(id).polygon.map((q) => at(id, q).y));
        expect(height('back')).toBeCloseTo(101, 1);
        expect(height('front')).toBeCloseTo(51, 1);
        expect(height('left')).toBeCloseTo(101, 1);
    });

    it('turns each inner wall down inside its outer wall, its tabs through the base slots', () => {
        for (const [id, wall] of [
            ['inner-front', 'front'],
            ['inner-back', 'back'],
        ]) {
            const ys = panel(id).polygon.map((q) => at(id, q).y);
            const wallTop = Math.max(...panel(wall).polygon.map((q) => at(wall, q).y));
            // Standing as high as its outer wall, the tab tips about 1.5 mm through the base.
            expect(Math.max(...ys), id).toBeCloseTo(wallTop, 1);
            expect(Math.min(...ys), id).toBeCloseTo(-1.5, 0);
            // Its top 5 mm in from the outer wall (the band); its tabs down the middle of the 5 mm slots.
            const off = (q: Pt) => Math.abs(at(id, q).applyMatrix4(m.get(wall)!.clone().invert()).y);
            const top = panel(id).polygon.filter((q) => at(id, q).y > wallTop - 0.1);
            for (const q of top) expect(off(q), id).toBeCloseTo(5, 1);
            const tips = panel(id).polygon.filter((q) => at(id, q).y < -1);
            expect(tips).toHaveLength(4);
            for (const q of tips) expect(off(q), id).toBeCloseTo(2.5, 0);
        }
    });
});
