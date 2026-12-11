import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { generateDieline } from './index';

/** Box insert against Pacdora's insert with circular holes, 300 × 200 × 60 mm (11.811 × 7.874 × 2.3622 in), 2 × 3 holes. */
const PARAMS: BoxParams = {
    style: 'insert',
    length: 300,
    width: 200,
    depth: 60,
    thickness: 0.5,
    unit: 'mm',
    construction: 'folding',
    options: { holes: { rows: 2, cols: 3, shape: 'round' } },
};
const result = generateDieline(PARAMS);

/** Pacdora's lines from the .ai, in mm from the sheet's top left (y down). */
const PACDORA_CREASES = ['61,60 359,60', '360,61 360,259', '359,260 61,260', '60,259 60,61'];
const PACDORA_CUTS = [
    '60,61 60.88,60.47 61,60 61,0 359,0 359,60.1 359.71,60.96 360,61 420,61 420,259 359.9,259 359.04,259.71 359,260 359,320 61,320 61,259.9 60.29,259.04 60,259 0,259 0,61 60,61',
    '120,85 116.03,85.26 112.17,86.04 108.48,87.3 105,89.02 101.77,91.17 98.83,93.74 96.23,96.69 94.02,100 92.26,103.57 91,107.3 90.25,111.12 90,115 90.25,118.88 91,122.7 92.26,126.43 94.02,130 96.23,133.31 98.83,136.26 101.77,138.83 105,140.98 108.48,142.7 112.17,143.96 116.03,144.74 120,145 123.97,144.74 127.83,143.96 131.52,142.7 135,140.98 138.23,138.83 141.17,136.26 143.77,133.31 145.98,130 147.74,126.43 149,122.7 149.75,118.88 150,115 149.75,111.12 149,107.3 147.74,103.57 145.98,100 143.77,96.69 141.17,93.74 138.23,91.17 135,89.02 131.52,87.3 127.83,86.04 123.97,85.26 120,85',
    '210,85 206.03,85.26 202.17,86.04 198.48,87.3 195,89.02 191.77,91.17 188.83,93.74 186.23,96.69 184.02,100 182.26,103.57 181,107.3 180.25,111.12 180,115 180.25,118.88 181,122.7 182.26,126.43 184.02,130 186.23,133.31 188.83,136.26 191.77,138.83 195,140.98 198.48,142.7 202.17,143.96 206.03,144.74 210,145 213.97,144.74 217.83,143.96 221.52,142.7 225,140.98 228.23,138.83 231.17,136.26 233.77,133.31 235.98,130 237.74,126.43 239,122.7 239.75,118.88 240,115 239.75,111.12 239,107.3 237.74,103.57 235.98,100 233.77,96.69 231.17,93.74 228.23,91.17 225,89.02 221.52,87.3 217.83,86.04 213.97,85.26 210,85',
    '300,85 296.03,85.26 292.17,86.04 288.48,87.3 285,89.02 281.77,91.17 278.83,93.74 276.23,96.69 274.02,100 272.26,103.57 271,107.3 270.25,111.12 270,115 270.25,118.88 271,122.7 272.26,126.43 274.02,130 276.23,133.31 278.83,136.26 281.77,138.83 285,140.98 288.48,142.7 292.17,143.96 296.03,144.74 300,145 303.97,144.74 307.83,143.96 311.52,142.7 315,140.98 318.23,138.83 321.17,136.26 323.77,133.31 325.98,130 327.74,126.43 329,122.7 329.75,118.88 330,115 329.75,111.12 329,107.3 327.74,103.57 325.98,100 323.77,96.69 321.17,93.74 318.23,91.17 315,89.02 311.52,87.3 307.83,86.04 303.97,85.26 300,85',
    '120,175 116.03,175.26 112.17,176.04 108.48,177.3 105,179.02 101.77,181.17 98.83,183.74 96.23,186.69 94.02,190 92.26,193.57 91,197.3 90.25,201.12 90,205 90.25,208.88 91,212.7 92.26,216.43 94.02,220 96.23,223.31 98.83,226.26 101.77,228.83 105,230.98 108.48,232.7 112.17,233.96 116.03,234.74 120,235 123.97,234.74 127.83,233.96 131.52,232.7 135,230.98 138.23,228.83 141.17,226.26 143.77,223.31 145.98,220 147.74,216.43 149,212.7 149.75,208.88 150,205 149.75,201.12 149,197.3 147.74,193.57 145.98,190 143.77,186.69 141.17,183.74 138.23,181.17 135,179.02 131.52,177.3 127.83,176.04 123.97,175.26 120,175',
    '210,175 206.03,175.26 202.17,176.04 198.48,177.3 195,179.02 191.77,181.17 188.83,183.74 186.23,186.69 184.02,190 182.26,193.57 181,197.3 180.25,201.12 180,205 180.25,208.88 181,212.7 182.26,216.43 184.02,220 186.23,223.31 188.83,226.26 191.77,228.83 195,230.98 198.48,232.7 202.17,233.96 206.03,234.74 210,235 213.97,234.74 217.83,233.96 221.52,232.7 225,230.98 228.23,228.83 231.17,226.26 233.77,223.31 235.98,220 237.74,216.43 239,212.7 239.75,208.88 240,205 239.75,201.12 239,197.3 237.74,193.57 235.98,190 233.77,186.69 231.17,183.74 228.23,181.17 225,179.02 221.52,177.3 217.83,176.04 213.97,175.26 210,175',
    '300,175 296.03,175.26 292.17,176.04 288.48,177.3 285,179.02 281.77,181.17 278.83,183.74 276.23,186.69 274.02,190 272.26,193.57 271,197.3 270.25,201.12 270,205 270.25,208.88 271,212.7 272.26,216.43 274.02,220 276.23,223.31 278.83,226.26 281.77,228.83 285,230.98 288.48,232.7 292.17,233.96 296.03,234.74 300,235 303.97,234.74 307.83,233.96 311.52,232.7 315,230.98 318.23,228.83 321.17,226.26 323.77,223.31 325.98,220 327.74,216.43 329,212.7 329.75,208.88 330,205 329.75,201.12 329,197.3 327.74,193.57 325.98,190 323.77,186.69 321.17,183.74 318.23,181.17 315,179.02 311.52,177.3 307.83,176.04 303.97,175.26 300,175',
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

describe('box insert: dieline like Pacdora', () => {
    it('is 420 × 320 like the reference', () => {
        expect(result.overallSize.width).toBeCloseTo(420, 1);
        expect(result.overallSize.height).toBeCloseTo(320, 1);
    });

    it('has every crease Pacdora has, and no others', () => {
        both(result.creasePaths.flatMap(fromPath), PACDORA_CREASES.flatMap(polyline), 0.06);
    });

    it('cuts the same outline, corner reliefs and six 60 mm holes', () => {
        // Pacdora draws each 1 mm corner round with just two chords, 0.17 mm inside the true arc.
        both(fromPath(result.cutPath), PACDORA_CUTS.flatMap(polyline), 0.18);
    });
});

describe('box insert: folded', () => {
    const tree = buildFoldTree(result.panels);
    const m = panelMatrices(tree, 1);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const ys = (id: string) => panel(id).polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!).y);

    it('turns all four walls down the same way, 60 mm legs square to the top', () => {
        for (const id of ['back', 'front', 'left', 'right']) {
            const y = ys(id);
            expect(Math.max(...y) - Math.min(...y), id).toBeCloseTo(60, 1);
            expect(Math.min(...y), id).toBeCloseTo(0, 1);
        }
    });

    it('leaves the walls 1 mm apart at each corner: nothing to fold over another', () => {
        const x = (id: string) => panel(id).polygon.map((q) => toWorld(q).applyMatrix4(m.get(id)!).x);
        // The back wall stops 1 mm short of the side walls' planes.
        expect(Math.max(...x('left')) - Math.max(...x('back'))).toBeCloseTo(1, 1);
    });
});
